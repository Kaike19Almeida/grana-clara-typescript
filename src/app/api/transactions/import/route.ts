import { requireAuthenticatedUser } from "@/lib/auth";
import { getDatabasePool, isDatabaseApiEnabled } from "@/lib/db";
import { isValidTransaction } from "@/lib/transaction-validation";
import type { Transaction } from "@/lib/types";

export async function POST(request: Request) {
  if (!isDatabaseApiEnabled()) {
    return Response.json(
      { error: "A API do banco está desabilitada neste ambiente." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const user = await requireAuthenticatedUser();
  if (user instanceof Response) return user;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "O corpo da solicitação não contém JSON válido." },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  if (!Array.isArray(body) || !body.every(isValidTransaction)) {
    return Response.json(
      { error: "A lista de transações para importar é inválida." },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const transactions: Transaction[] = body;
  if (transactions.length === 0) {
    return Response.json(
      { imported: 0 },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }

  try {
    const connection = await getDatabasePool().getConnection();
    let transactionStarted = false;

    try {
      await connection.beginTransaction();
      transactionStarted = true;

      const placeholders = transactions.map(() => "(?, ?, ?, ?, ?, ?, ?)").join(", ");
      const values = transactions.flatMap((transaction) => [
        transaction.id,
        user.id,
        transaction.description,
        transaction.amount,
        transaction.type,
        transaction.category,
        transaction.date,
      ]);

      await connection.execute(
        `INSERT IGNORE INTO transactions (id, user_id, description, amount, type, category, \`date\`)
         VALUES ${placeholders}`,
        values,
      );
      await connection.commit();

      return Response.json(
        { imported: transactions.length },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    } catch (error) {
      if (transactionStarted) await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error("Não foi possível importar as transações para o banco de dados.", error);
    return Response.json(
      { error: "Não foi possível importar os lançamentos antigos. Confira a configuração da conexão." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
