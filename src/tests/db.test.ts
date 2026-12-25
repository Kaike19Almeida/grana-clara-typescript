import { afterEach, describe, expect, it, vi } from "vitest";
import { isDatabaseApiEnabled } from "@/lib/db";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("database API environment gate", () => {
  it("allows database access in local development", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("ENABLE_PRODUCTION_DATABASE_API", "false");

    expect(isDatabaseApiEnabled()).toBe(true);
  });

  it("keeps production data routes disabled unless explicitly enabled", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ENABLE_PRODUCTION_DATABASE_API", "false");
    expect(isDatabaseApiEnabled()).toBe(false);

    vi.stubEnv("ENABLE_PRODUCTION_DATABASE_API", "true");
    expect(isDatabaseApiEnabled()).toBe(true);
  });

  it("does not enable database routes in other environments", () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("ENABLE_PRODUCTION_DATABASE_API", "true");

    expect(isDatabaseApiEnabled()).toBe(false);
  });
});
