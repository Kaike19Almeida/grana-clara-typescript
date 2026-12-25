import { describe, expect, it } from "vitest";
import { calculateBalance, calculateSummary, filterTransactions, sortTransactionsByDate } from "@/lib/transactions";
import type { Transaction, TransactionFilters } from "@/lib/types";

const transactions: Transaction[] = [
  {
    id: "1",
    description: "Salário",
    amount: 3500,
    type: "income",
    category: "salario",
    date: "2026-12-05",
  },
  {
    id: "2",
    description: "Mercado",
    amount: 420,
    type: "expense",
    category: "alimentacao",
    date: "2026-12-06",
  },
  {
    id: "3",
    description: "Ônibus",
    amount: 80,
    type: "expense",
    category: "transporte",
    date: "2026-11-28",
  },
];

const defaultFilters: TransactionFilters = {
  search: "",
  type: "all",
  category: "all",
  month: "all",
};

describe("transactions", () => {
  it("soma receitas e subtrai despesas", () => {
    expect(calculateBalance(transactions)).toBe(3000);
    expect(calculateSummary(transactions)).toEqual({
      income: 3500,
      expenses: 500,
      balance: 3000,
    });
  });

  it("busca descrição sem diferenciar maiúsculas e minúsculas", () => {
    expect(filterTransactions(transactions, { ...defaultFilters, search: "MErCaDo" })).toEqual([
      transactions[1],
    ]);
  });

  it("combina filtros de categoria e tipo", () => {
    const matches = filterTransactions(transactions, {
      ...defaultFilters,
      type: "expense",
      category: "alimentacao",
    });
    expect(matches).toEqual([transactions[1]]);
  });

  it("filtra pelo mês selecionado", () => {
    expect(filterTransactions(transactions, { ...defaultFilters, month: "2026-12" })).toHaveLength(2);
  });

  it("ordena sem alterar a lista original", () => {
    const sorted = sortTransactionsByDate(transactions);
    expect(sorted.map(({ id }) => id)).toEqual(["2", "1", "3"]);
    expect(transactions.map(({ id }) => id)).toEqual(["1", "2", "3"]);
  });
});
