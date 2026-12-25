import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
  getConnection: vi.fn(),
  isDatabaseApiEnabled: vi.fn(),
  requireAuthenticatedUser: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  requireAuthenticatedUser: mocks.requireAuthenticatedUser,
}));

vi.mock("@/lib/db", () => ({
  getDatabasePool: () => ({
    execute: mocks.execute,
    getConnection: mocks.getConnection,
  }),
  isDatabaseApiEnabled: mocks.isDatabaseApiEnabled,
}));

import { DELETE } from "@/app/api/transactions/[id]/route";
import { POST as importTransactions } from "@/app/api/transactions/import/route";
import { GET, POST } from "@/app/api/transactions/route";

beforeEach(() => {
  mocks.isDatabaseApiEnabled.mockReturnValue(true);
  mocks.requireAuthenticatedUser.mockResolvedValue({
    id: "account-a",
    username: "alice",
  });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("transaction API account isolation", () => {
  it("only selects transactions owned by the authenticated account", async () => {
    mocks.execute.mockResolvedValue([
      [{
        id: "transaction-a",
        description: "Paycheck",
        amount: "100.00",
        type: "income",
        category: "salario",
        date: "2026-01-01",
      }],
      [],
    ]);

    const response = await GET();

    expect(response.status).toBe(200);
    expect(mocks.execute).toHaveBeenCalledWith(
      expect.stringContaining("WHERE user_id = ?"),
      ["account-a"],
    );
  });

  it("assigns new transactions to the authenticated account", async () => {
    mocks.execute.mockResolvedValue([{ affectedRows: 1 }, []]);
    const response = await POST(
      new Request("https://example.com/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: "Groceries",
          amount: 42.5,
          type: "expense",
          category: "alimentacao",
          date: "2026-01-02",
        }),
      }),
    );

    expect(response.status).toBe(201);
    expect(mocks.execute).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO transactions (id, user_id"),
      [
        expect.any(String),
        "account-a",
        "Groceries",
        42.5,
        "expense",
        "alimentacao",
        "2026-01-02",
      ],
    );
  });

  it("cannot delete another account's transaction by ID", async () => {
    mocks.execute.mockResolvedValue([{ affectedRows: 0 }, []]);
    const response = await DELETE(
      new Request("https://example.com/api/transactions/transaction-b", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "transaction-b" }) },
    );

    expect(response.status).toBe(404);
    expect(mocks.execute).toHaveBeenCalledWith(
      "DELETE FROM transactions WHERE id = ? AND user_id = ?",
      ["transaction-b", "account-a"],
    );
  });

  it("assigns imported transactions to the authenticated account", async () => {
    const connection = {
      beginTransaction: vi.fn().mockResolvedValue(undefined),
      execute: vi.fn().mockResolvedValue([{ affectedRows: 1 }, []]),
      commit: vi.fn().mockResolvedValue(undefined),
      rollback: vi.fn().mockResolvedValue(undefined),
      release: vi.fn(),
    };
    mocks.getConnection.mockResolvedValue(connection);

    const response = await importTransactions(
      new Request("https://example.com/api/transactions/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify([{
          id: "legacy-transaction",
          description: "Old item",
          amount: 15,
          type: "expense",
          category: "outros",
          date: "2026-01-03",
        }]),
      }),
    );

    expect(response.status).toBe(200);
    expect(connection.execute).toHaveBeenCalledWith(
      expect.stringContaining("INSERT IGNORE INTO transactions (id, user_id"),
      [
        "legacy-transaction",
        "account-a",
        "Old item",
        15,
        "expense",
        "outros",
        "2026-01-03",
      ],
    );
    expect(connection.commit).toHaveBeenCalledOnce();
  });
});
