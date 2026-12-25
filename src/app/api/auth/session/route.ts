import { getAuthSession, isAuthConfigurationError } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  try {
    const session = await getAuthSession();
    const authenticated =
      typeof session.userId === "string" &&
      session.userId.length > 0 &&
      typeof session.username === "string" &&
      session.username.length > 0;

    return Response.json(
      {
        authenticated,
        ...(authenticated ? { username: session.username } : {}),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (isAuthConfigurationError(error)) {
      return Response.json(
        { error: error.message },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    console.error("Não foi possível carregar a sessão de autenticação.", error);
    return Response.json(
      { error: "Não foi possível verificar a sessão." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
