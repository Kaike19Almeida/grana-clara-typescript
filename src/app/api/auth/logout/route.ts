import { getAuthSession, isAuthConfigurationError } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST() {
  try {
    const session = await getAuthSession();
    session.destroy();
    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (isAuthConfigurationError(error)) {
      return Response.json(
        { error: error.message },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    console.error("Não foi possível encerrar a sessão.", error);
    return Response.json(
      { error: "Não foi possível encerrar a sessão." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
