import { getAuthSession, isAuthConfigurationError } from "@/lib/auth";
import {
  authenticateWithRateLimit,
  RateLimitConfigurationError,
} from "@/lib/auth-rate-limit";

export const runtime = "nodejs";

interface LoginPayload {
  username: string;
  password: string;
}

function isLoginPayload(value: unknown): value is LoginPayload {
  if (typeof value !== "object" || value === null) return false;

  const payload = value as Record<string, unknown>;
  return (
    typeof payload.username === "string" &&
    payload.username.length > 0 &&
    payload.username.length <= 32 &&
    typeof payload.password === "string" &&
    payload.password.length > 0 &&
    payload.password.length <= 128
  );
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json(
      { error: "O corpo da solicitação não contém JSON válido." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!isLoginPayload(payload)) {
    return Response.json(
      { error: "Informe usuário e senha válidos." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const attempt = await authenticateWithRateLimit(
      request,
      payload.username,
      payload.password,
    );
    if (attempt.status === "limited") {
      return Response.json(
        { error: "Muitas tentativas. Aguarde antes de tentar novamente." },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": String(attempt.retryAfterSeconds),
          },
        },
      );
    }
    if (attempt.status === "invalid") {
      return Response.json(
        { error: "Usuário ou senha incorretos." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    const session = await getAuthSession();
    session.userId = attempt.user.id;
    session.username = attempt.user.username;
    await session.save();

    return Response.json(
      { authenticated: true, username: attempt.user.username },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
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

    console.error("Não foi possível verificar as credenciais ou iniciar a sessão.", error);
    return Response.json(
      { error: "Serviço de autenticação temporariamente indisponível." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
