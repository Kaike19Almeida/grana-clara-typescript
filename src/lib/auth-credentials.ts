import { hashPassword, verifyPassword } from "./password-hash.mjs";

export { hashPassword, verifyPassword };

export class AuthConfigurationError extends Error {
  constructor() {
    super("Configure AUTH_SESSION_PASSWORD com pelo menos 32 caracteres.");
    this.name = "AuthConfigurationError";
  }
}

export interface AuthConfiguration {
  sessionPassword: string;
}

export function getAuthConfiguration(): AuthConfiguration {
  const sessionPassword = process.env.AUTH_SESSION_PASSWORD;
  if (!sessionPassword || sessionPassword.length < 32) {
    throw new AuthConfigurationError();
  }

  return { sessionPassword };
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

export function isValidUsername(username: string): boolean {
  return /^[a-z0-9][a-z0-9._-]{2,31}$/.test(normalizeUsername(username));
}

export function isValidPassword(password: string): boolean {
  return password.length >= 12 && password.length <= 128;
}
