import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getDatabasePool: vi.fn(),
  hashPassword: vi.fn(),
  verifyPassword: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  getDatabasePool: mocks.getDatabasePool,
}));

vi.mock("@/lib/auth-credentials", () => ({
  hashPassword: mocks.hashPassword,
  normalizeUsername: (username: string) => username.trim().toLowerCase(),
  verifyPassword: mocks.verifyPassword,
}));

import {
  authenticateWithRateLimit,
  getClientAddressHash,
  getFailedAttemptResult,
  RateLimitConfigurationError,
} from "@/lib/auth-rate-limit";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("login rate limit", () => {
  it("hashes the trusted client address instead of exposing it", () => {
    vi.stubEnv("NODE_ENV", "production");
    const request = new Request("https://example.com/api/auth/login", {
      headers: { "x-real-ip": "203.0.113.15" },
    });

    const addressHash = getClientAddressHash(request);
    expect(addressHash).toMatch(/^[a-f0-9]{64}$/);
    expect(addressHash).not.toContain("203.0.113.15");
  });

  it("fails closed in production when the proxy does not provide an address", () => {
    vi.stubEnv("NODE_ENV", "production");
    const request = new Request("https://example.com/api/auth/login");

    expect(() => getClientAddressHash(request)).toThrow(RateLimitConfigurationError);
  });

  it("uses a local bucket during development when no proxy address exists", () => {
    vi.stubEnv("NODE_ENV", "development");
    const request = new Request("http://localhost/api/auth/login");

    expect(getClientAddressHash(request)).toMatch(/^[a-f0-9]{64}$/);
  });

  it("allows four failures and rate-limits the fifth", () => {
    expect(getFailedAttemptResult(4)).toEqual({ status: "invalid" });
    expect(getFailedAttemptResult(5)).toEqual({
      status: "limited",
      retryAfterSeconds: 900,
    });
  });

  it("records a wrong password and locks the fifth attempt", async () => {
    mocks.verifyPassword.mockResolvedValue(false);
    const connection = createMockConnection({
      failed_attempts: 4,
      window_expired: 0,
      is_blocked: 0,
      retry_after: 1,
    });
    mocks.getDatabasePool.mockReturnValue({
      getConnection: vi.fn().mockResolvedValue(connection),
    });

    const result = await authenticateWithRateLimit(
      requestWithIp(),
      "owner",
      "incorrect-password",
    );

    expect(result).toEqual({ status: "limited", retryAfterSeconds: 900 });
    expect(connection.execute).toHaveBeenCalledWith(
      expect.stringContaining("SET failed_attempts = ?"),
      [5, 1, expect.any(String)],
    );
    expect(connection.commit).toHaveBeenCalledOnce();
    expect(connection.release).toHaveBeenCalledOnce();
  });

  it("does not verify credentials while an address is blocked", async () => {
    const connection = createMockConnection({
      failed_attempts: 5,
      window_expired: 0,
      is_blocked: 1,
      retry_after: 300,
    });
    mocks.getDatabasePool.mockReturnValue({
      getConnection: vi.fn().mockResolvedValue(connection),
    });

    const result = await authenticateWithRateLimit(
      requestWithIp(),
      "owner",
      "incorrect-password",
    );

    expect(result).toEqual({ status: "limited", retryAfterSeconds: 300 });
    expect(mocks.verifyPassword).not.toHaveBeenCalled();
    expect(connection.commit).toHaveBeenCalledOnce();
  });

  it("returns the authenticated database user and clears its failure bucket", async () => {
    mocks.verifyPassword.mockResolvedValue(true);
    const connection = createMockConnection({
      failed_attempts: 2,
      window_expired: 0,
      is_blocked: 0,
      retry_after: 1,
    });
    mocks.getDatabasePool.mockReturnValue({
      getConnection: vi.fn().mockResolvedValue(connection),
    });

    const result = await authenticateWithRateLimit(
      requestWithIp(),
      "OWNER",
      "correct-password",
    );

    expect(result).toEqual({
      status: "authenticated",
      user: { id: "user-1", username: "owner" },
    });
    expect(connection.execute).toHaveBeenCalledWith(
      "DELETE FROM auth_login_attempts WHERE ip_hash = ?",
      [expect.any(String)],
    );
    expect(connection.execute).toHaveBeenCalledWith(
      "SELECT id, username, password_hash FROM users WHERE username = ? LIMIT 1",
      ["owner"],
    );
    expect(connection.commit).toHaveBeenCalledOnce();
  });

  it("still records attempts for usernames with an invalid format", async () => {
    mocks.hashPassword.mockResolvedValue("dummy-hash");
    const connection = createMockConnection({
      failed_attempts: 0,
      window_expired: 0,
      is_blocked: 0,
      retry_after: 1,
    }, []);
    mocks.getDatabasePool.mockReturnValue({
      getConnection: vi.fn().mockResolvedValue(connection),
    });

    const result = await authenticateWithRateLimit(
      requestWithIp(),
      "bad username",
      "short",
    );

    expect(result).toEqual({ status: "invalid" });
    expect(mocks.hashPassword).toHaveBeenCalledWith("short");
    expect(connection.execute).toHaveBeenCalledWith(
      expect.stringContaining("SET failed_attempts = ?"),
      [1, 0, expect.any(String)],
    );
  });
});

function requestWithIp() {
  return new Request("https://example.com/api/auth/login", {
    headers: { "x-real-ip": "203.0.113.15" },
  });
}

function createMockConnection(
  state: {
    failed_attempts: number;
    window_expired: number;
    is_blocked: number;
    retry_after: number;
  },
  users = [{ id: "user-1", username: "owner", password_hash: "stored-hash" }],
) {
  const connection = {
    beginTransaction: vi.fn().mockResolvedValue(undefined),
    execute: vi.fn(async (query: string) => {
      if (query.includes("SELECT failed_attempts")) return [[state], []];
      if (query.includes("SELECT id, username, password_hash")) return [users, []];
      return [{ affectedRows: 1 }, []];
    }),
    commit: vi.fn().mockResolvedValue(undefined),
    rollback: vi.fn().mockResolvedValue(undefined),
    release: vi.fn(),
  };

  return connection;
}
