import type { NewTransaction, Transaction } from "@/lib/types";

const categories = new Set([
  "salario",
  "alimentacao",
  "transporte",
  "moradia",
  "lazer",
  "estudos",
  "outros",
]);

function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isNewTransaction(value: unknown): value is NewTransaction {
  if (typeof value !== "object" || value === null) return false;

  const record = value as Record<string, unknown>;
  return (
    typeof record.description === "string" &&
    record.description.trim().length > 0 &&
    record.description.length <= 80 &&
    typeof record.amount === "number" &&
    Number.isFinite(record.amount) &&
    record.amount > 0 &&
    (record.type === "income" || record.type === "expense") &&
    typeof record.category === "string" &&
    categories.has(record.category) &&
    isValidDate(record.date)
  );
}

export function isValidTransaction(value: unknown): value is Transaction {
  if (typeof value !== "object" || value === null) return false;

  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    record.id.length > 0 &&
    record.id.length <= 64 &&
    isNewTransaction(record)
  );
}

export function isValidNewTransaction(value: unknown): value is NewTransaction {
  return isNewTransaction(value);
}
