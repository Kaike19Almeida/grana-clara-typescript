import { describe, expect, it } from "vitest";
import { isValidNewTransaction, isValidTransaction } from "@/lib/transaction-validation";

const validTransaction = {
  id: "transaction-1",
  description: "Café",
  amount: 12.5,
  type: "expense",
  category: "alimentacao",
  date: "2026-12-05",
};

describe("transaction validation", () => {
  it("accepts valid transactions and new transaction payloads", () => {
    expect(isValidTransaction(validTransaction)).toBe(true);
    expect(
      isValidNewTransaction({
        description: validTransaction.description,
        amount: validTransaction.amount,
        type: validTransaction.type,
        category: validTransaction.category,
        date: validTransaction.date,
      }),
    ).toBe(true);
  });

  it("rejects invalid amounts, categories, and calendar dates", () => {
    expect(isValidNewTransaction({ ...validTransaction, amount: 0 })).toBe(false);
    expect(isValidNewTransaction({ ...validTransaction, category: "unknown" })).toBe(false);
    expect(isValidTransaction({ ...validTransaction, date: "2026-02-30" })).toBe(false);
  });
});
