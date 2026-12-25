import type { Transaction } from "@/lib/types";
import { isValidTransaction } from "@/lib/transaction-validation";

export const LEGACY_STORAGE_KEY = "grana-clara:transactions";

export function loadTransactions(storage: Pick<Storage, "getItem">): Transaction[] | null {
  const stored = storage.getItem(LEGACY_STORAGE_KEY);
  if (stored === null) return null;

  const parsed: unknown = JSON.parse(stored);
  if (!Array.isArray(parsed)) {
    throw new Error("Os dados salvos de transações têm um formato inválido.");
  }

  const records: unknown[] = parsed;
  if (!records.every(isValidTransaction)) {
    throw new Error("Os dados salvos de transações têm um formato inválido.");
  }

  return records;
}

export function clearLegacyTransactions(storage: Pick<Storage, "removeItem">): void {
  storage.removeItem(LEGACY_STORAGE_KEY);
}

export function saveTransactions(
  transactions: Transaction[],
  storage: Pick<Storage, "setItem">,
): void {
  storage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(transactions));
}
