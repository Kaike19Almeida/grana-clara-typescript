import type { Transaction, TransactionFilters, TransactionSummary } from "@/lib/types";

export function calculateSummary(transactions: Transaction[]): TransactionSummary {
  const summary = transactions.reduce<TransactionSummary>(
    (totals, transaction) => {
      if (transaction.type === "income") {
        totals.income += transaction.amount;
      } else {
        totals.expenses += transaction.amount;
      }

      return totals;
    },
    { income: 0, expenses: 0, balance: 0 },
  );

  summary.balance = summary.income - summary.expenses;
  return summary;
}

export function calculateBalance(transactions: Transaction[]): number {
  return calculateSummary(transactions).balance;
}

export function filterTransactions(
  transactions: Transaction[],
  filters: TransactionFilters,
): Transaction[] {
  const search = filters.search.trim().toLocaleLowerCase("pt-BR");

  return transactions.filter((transaction) => {
    const matchesSearch = transaction.description.toLocaleLowerCase("pt-BR").includes(search);
    const matchesType = filters.type === "all" || transaction.type === filters.type;
    const matchesCategory =
      filters.category === "all" || transaction.category === filters.category;
    const matchesMonth = filters.month === "all" || transaction.date.startsWith(filters.month);

    return matchesSearch && matchesType && matchesCategory && matchesMonth;
  });
}

export function sortTransactionsByDate(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((first, second) => second.date.localeCompare(first.date));
}
