export type TransactionType = "income" | "expense";

export type Category =
  | "salario"
  | "alimentacao"
  | "transporte"
  | "moradia"
  | "lazer"
  | "estudos"
  | "outros";

export interface Transaction {
  id: string;
  description: string;
  amount: number;
  type: TransactionType;
  category: Category;
  date: string;
}

export type NewTransaction = Omit<Transaction, "id">;

export interface TransactionFilters {
  search: string;
  type: TransactionType | "all";
  category: Category | "all";
  month: string;
}

export interface TransactionSummary {
  income: number;
  expenses: number;
  balance: number;
}

export interface ExchangeRate {
  code: "USD" | "EUR";
  name: string;
  bid: number;
  ask: number;
}
