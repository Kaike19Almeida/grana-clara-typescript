import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2";
import { requireAuthenticatedUser } from "@/lib/auth";
import { getDatabasePool, isDatabaseApiEnabled } from "@/lib/db";
import { isValidNewTransaction } from "@/lib/transaction-validation";
import type { Category, Transaction, TransactionType } from "@/lib/types";

interface TransactionRow extends RowDataPacket {
  id: string;
  description: string;
  amount: string;
  type: TransactionType;
  category: Category;
  date: string;
}

function unavailableResponse() {
  return Response.json(
    { error: "A API do banco está desabilitada neste ambiente." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET() {
  if (!isDatabaseApiEnabled()) return unavailableResponse();
  const user = await requireAuthenticatedUser();
  if (user instanceof Response) return user;

  try {
    const [rows] = await getDatabasePool().execute<TransactionRow[]>(
      `SELECT id, description, amount, type, category, \`date\`
       FROM transactions
       WHERE user_id = ?
       ORDER BY \`date\` DESC, created_at DESC`,
      [user.id],
    );
    const transactions: Transaction[] = rows.map((row) => ({
      id: row.id,
      description: row.description,
      amount: Number(row.amount),
      type: row.type,
      category: row.category,
      date: row.date,
    }));

    return Response.json(transactions, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("Não foi possível consultar as transações no banco de dados.", error);
    return Response.json(
      { error: "Não foi possível consultar o banco de dados. Confira a configuração da conexão." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}

export async function POST(request: Request) {
  if (!isDatabaseApiEnabled()) return unavailableResponse();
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

  if (!isValidNewTransaction(body)) {
    return Response.json(
      { error: "Os dados da transação são inválidos." },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const transaction: Transaction = { ...body, id: randomUUID() };

  try {
    await getDatabasePool().execute(
      `INSERT INTO transactions (id, user_id, description, amount, type, category, \`date\`)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        transaction.id,
        user.id,
        transaction.description,
        transaction.amount,
        transaction.type,
        transaction.category,
        transaction.date,
      ],
    );

    return Response.json(transaction, {
      status: 201,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("Não foi possível salvar a transação no banco de dados.", error);
    return Response.json(
      { error: "Não foi possível salvar a transação. Confira a configuração da conexão." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
