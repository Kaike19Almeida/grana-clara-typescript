import { randomUUID } from "node:crypto";
import { getAuthSession, isAuthConfigurationError } from "@/lib/auth";
import {
  getAuthConfiguration,
  hashPassword,
  isValidPassword,
  isValidUsername,
  normalizeUsername,
} from "@/lib/auth-credentials";
import {
  consumeRegistrationAttempt,
  RateLimitConfigurationError,
} from "@/lib/auth-rate-limit";
import { getDatabasePool, isDatabaseApiEnabled } from "@/lib/db";

export const runtime = "nodejs";

interface RegistrationPayload {
  username: string;
  password: string;
}

function isRegistrationPayload(value: unknown): value is RegistrationPayload {
  if (typeof value !== "object" || value === null) return false;

  const payload = value as Record<string, unknown>;
  return (
    typeof payload.username === "string" &&
    payload.username.length <= 64 &&
    typeof payload.password === "string" &&
    payload.password.length <= 128
  );
}

function isDuplicateUsernameError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ER_DUP_ENTRY"
  );
}

export async function POST(request: Request) {
  if (!isDatabaseApiEnabled()) {
    return Response.json(
      { error: "O cadastro está temporariamente indisponível." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json(
      { error: "O corpo da solicitação não contém JSON válido." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!isRegistrationPayload(payload)) {
    return Response.json(
      { error: "Informe um usuário e uma senha válidos." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const username = normalizeUsername(payload.username);
  if (!isValidUsername(username) || !isValidPassword(payload.password)) {
    return Response.json(
      { error: "Use um usuário de 3 a 32 caracteres e uma senha de 12 a 128 caracteres." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    getAuthConfiguration();
    const rateLimit = await consumeRegistrationAttempt(request);
    if (rateLimit.status === "limited") {
      return Response.json(
        { error: "Muitos cadastros deste endereço. Tente novamente mais tarde." },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": String(rateLimit.retryAfterSeconds),
          },
        },
      );
    }

    const userId = randomUUID();
    const passwordHash = await hashPassword(payload.password);
    await getDatabasePool().execute(
      "INSERT INTO users (id, username, password_hash) VALUES (?, ?, ?)",
      [userId, username, passwordHash],
    );

    const session = await getAuthSession();
    session.userId = userId;
    session.username = username;
    await session.save();

    return Response.json(
      { authenticated: true, username },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (isDuplicateUsernameError(error)) {
      return Response.json(
        { error: "Esse usuário já está cadastrado." },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (isAuthConfigurationError(error)) {
      return Response.json(
        { error: error.message },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (error instanceof RateLimitConfigurationError) {
      return Response.json(
        { error: error.message },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    console.error("Não foi possível criar uma conta.", error);
    return Response.json(
      { error: "Não foi possível criar sua conta agora. Tente novamente." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
