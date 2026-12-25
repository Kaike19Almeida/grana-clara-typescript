import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AuthConfigurationError,
  getAuthConfiguration,
  isValidPassword,
  isValidUsername,
  normalizeUsername,
} from "@/lib/auth-credentials";
import { hashPassword, verifyPassword } from "@/lib/password-hash.mjs";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("authentication configuration", () => {
  it("requires a session secret with at least 32 characters", () => {
    vi.stubEnv("AUTH_SESSION_PASSWORD", "short");
    expect(() => getAuthConfiguration()).toThrow(AuthConfigurationError);

    vi.stubEnv("AUTH_SESSION_PASSWORD", "a".repeat(32));
    expect(getAuthConfiguration()).toEqual({
      sessionPassword: "a".repeat(32),
    });
  });
});

describe("public account credentials", () => {
  it("normalizes usernames and validates their allowed format", () => {
    expect(normalizeUsername("  Kaike.Silva  ")).toBe("kaike.silva");
    expect(isValidUsername("kaike_silva")).toBe(true);
    expect(isValidUsername("ab")).toBe(false);
    expect(isValidUsername("contains spaces")).toBe(false);
  });

  it("requires passwords between 12 and 128 characters", () => {
    expect(isValidPassword("a".repeat(11))).toBe(false);
    expect(isValidPassword("a".repeat(12))).toBe(true);
    expect(isValidPassword("a".repeat(129))).toBe(false);
  });

  it("hashes passwords with a unique salt and verifies them", async () => {
    const password = "a-safe-password-123";
    const firstHash = await hashPassword(password);
    const secondHash = await hashPassword(password);

    expect(firstHash).not.toBe(secondHash);
    expect(await verifyPassword(password, firstHash)).toBe(true);
    expect(await verifyPassword("wrong-password", firstHash)).toBe(false);
    expect(await verifyPassword(password, "invalid-hash")).toBe(false);
  });
});
