import type { ResultSetHeader } from "mysql2";
import { requireAuthenticatedUser } from "@/lib/auth";
import { getDatabasePool, isDatabaseApiEnabled } from "@/lib/db";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isDatabaseApiEnabled()) {
    return Response.json(
      { error: "A API do banco está desabilitada neste ambiente." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const user = await requireAuthenticatedUser();
  if (user instanceof Response) return user;

  const { id } = await context.params;
  if (!id || id.length > 64) {
    return Response.json(
      { error: "O identificador da transação é inválido." },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  try {
    const [result] = await getDatabasePool().execute<ResultSetHeader>(
      "DELETE FROM transactions WHERE id = ? AND user_id = ?",
      [id, user.id],
    );
    if (result.affectedRows === 0) {
      return Response.json(
        { error: "Transação não encontrada." },
        { status: 404, headers: { "Cache-Control": "private, no-store" } },
      );
    }

    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("Não foi possível excluir a transação no banco de dados.", error);
    return Response.json(
      { error: "Não foi possível excluir a transação. Confira a configuração da conexão." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
