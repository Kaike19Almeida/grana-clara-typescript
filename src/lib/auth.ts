import { getIronSession } from "iron-session";
import { cookies } from "next/headers";
import { AuthConfigurationError, getAuthConfiguration } from "@/lib/auth-credentials";

export interface AuthSession {
  userId?: string;
  username?: string;
}

export interface AuthenticatedUser {
  id: string;
  username: string;
}

const sessionTtlSeconds = 60 * 60 * 8;

export async function getAuthSession() {
  const { sessionPassword } = getAuthConfiguration();

  return getIronSession<AuthSession>(await cookies(), {
    cookieName: "grana-clara-session",
    password: sessionPassword,
    ttl: sessionTtlSeconds,
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    },
    onUnsealError: (reason) => {
      if (reason !== "expired") {
        console.warn("Uma sessão inválida foi rejeitada.", reason);
      }
    },
  });
}

export async function requireAuthenticatedUser(): Promise<AuthenticatedUser | Response> {
  try {
    const session = await getAuthSession();
    if (
      typeof session.userId === "string" &&
      session.userId.length > 0 &&
      typeof session.username === "string" &&
      session.username.length > 0
    ) {
      return { id: session.userId, username: session.username };
    }

    return Response.json(
      { error: "Faça login para acessar os dados." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return Response.json(
        { error: error.message },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    console.error("Não foi possível verificar a sessão de autenticação.", error);
    return Response.json(
      { error: "Não foi possível verificar a sessão." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export function isAuthConfigurationError(error: unknown): error is AuthConfigurationError {
  return error instanceof AuthConfigurationError;
}
