import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  consumeRegistrationAttempt: vi.fn(),
  execute: vi.fn(),
  getAuthConfiguration: vi.fn(),
  getAuthSession: vi.fn(),
  getDatabasePool: vi.fn(),
  hashPassword: vi.fn(),
  isAuthConfigurationError: vi.fn(),
  isDatabaseApiEnabled: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  getAuthSession: mocks.getAuthSession,
  isAuthConfigurationError: mocks.isAuthConfigurationError,
}));

vi.mock("@/lib/auth-credentials", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth-credentials")>();
  return {
    ...actual,
    getAuthConfiguration: mocks.getAuthConfiguration,
    hashPassword: mocks.hashPassword,
  };
});

vi.mock("@/lib/auth-rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth-rate-limit")>();
  return {
    ...actual,
    consumeRegistrationAttempt: mocks.consumeRegistrationAttempt,
  };
});

vi.mock("@/lib/db", () => ({
  getDatabasePool: mocks.getDatabasePool,
  isDatabaseApiEnabled: mocks.isDatabaseApiEnabled,
}));

import { POST } from "@/app/api/auth/register/route";

beforeEach(() => {
  mocks.consumeRegistrationAttempt.mockResolvedValue({ status: "allowed" });
  mocks.execute.mockResolvedValue([{ affectedRows: 1 }, []]);
  mocks.getAuthConfiguration.mockReturnValue({
    sessionPassword: "a-session-secret-with-at-least-32-chars",
  });
  mocks.getAuthSession.mockResolvedValue({
    save: vi.fn().mockResolvedValue(undefined),
  });
  mocks.getDatabasePool.mockReturnValue({ execute: mocks.execute });
  mocks.hashPassword.mockResolvedValue("scrypt$test$hash");
  mocks.isAuthConfigurationError.mockReturnValue(false);
  mocks.isDatabaseApiEnabled.mockReturnValue(true);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("public registration endpoint", () => {
  it("creates and authenticates a normalized account", async () => {
    const session = {
      save: vi.fn().mockResolvedValue(undefined),
    };
    mocks.getAuthSession.mockResolvedValue(session);

    const response = await POST(registrationRequest("  Kaike  "));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body).toEqual({ authenticated: true, username: "kaike" });
    expect(mocks.hashPassword).toHaveBeenCalledWith("a-long-password-123");
    expect(mocks.execute).toHaveBeenCalledWith(
      "INSERT INTO users (id, username, password_hash) VALUES (?, ?, ?)",
      [expect.any(String), "kaike", "scrypt$test$hash"],
    );
    expect(session).toMatchObject({
      userId: expect.any(String),
      username: "kaike",
    });
    expect(session.save).toHaveBeenCalledOnce();
  });

  it("rejects invalid credentials before consuming a registration attempt", async () => {
    const response = await POST(registrationRequest("ab", "short"));

    expect(response.status).toBe(400);
    expect(mocks.consumeRegistrationAttempt).not.toHaveBeenCalled();
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it("returns a conflict when the username is already registered", async () => {
    const duplicateError = Object.assign(new Error("duplicate"), {
      code: "ER_DUP_ENTRY",
    });
    mocks.execute.mockRejectedValue(duplicateError);

    const response = await POST(registrationRequest());
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error).toContain("já está cadastrado");
    expect(mocks.getAuthSession).not.toHaveBeenCalled();
  });

  it("honors the per-address registration limit", async () => {
    mocks.consumeRegistrationAttempt.mockResolvedValue({
      status: "limited",
      retryAfterSeconds: 600,
    });

    const response = await POST(registrationRequest());

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("600");
    expect(mocks.execute).not.toHaveBeenCalled();
  });
});

function registrationRequest(username = "new-user", password = "a-long-password-123") {
  return new Request("https://example.com/api/auth/register", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Real-IP": "203.0.113.15",
    },
    body: JSON.stringify({ username, password }),
  });
}
