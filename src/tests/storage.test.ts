import { describe, expect, it } from "vitest";
import { loadTransactions, saveTransactions } from "@/lib/storage";
import type { Transaction } from "@/lib/types";

const transaction: Transaction = {
  id: "1",
  description: "Café",
  amount: 12.5,
  type: "expense",
  category: "alimentacao",
  date: "2026-12-05",
};

describe("transaction storage", () => {
  it("round-trips transactions through browser storage", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    };

    expect(loadTransactions(storage)).toBeNull();
    saveTransactions([transaction], storage);
    expect(loadTransactions(storage)).toEqual([transaction]);
  });

  it("rejects stored data that does not match the domain shape", () => {
    const storage = { getItem: () => '[{"id":"1","amount":"inválido"}]' };
    expect(() => loadTransactions(storage)).toThrow("formato inválido");
  });

  it("rejects impossible calendar dates", () => {
    const storage = {
      getItem: () =>
        JSON.stringify([{ ...transaction, date: "2026-02-30" }]),
    };
    expect(() => loadTransactions(storage)).toThrow("formato inválido");
  });
});
