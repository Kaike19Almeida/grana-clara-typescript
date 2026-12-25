"use client";

import { ArrowDownLeft, ArrowUpRight, ReceiptText, Trash2 } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Transaction } from "@/lib/types";

const categoryLabels: Record<Transaction["category"], string> = {
  salario: "Salário",
  alimentacao: "Alimentação",
  transporte: "Transporte",
  moradia: "Moradia",
  lazer: "Lazer",
  estudos: "Estudos",
  outros: "Outros",
};

interface TransactionListProps {
  transactions: Transaction[];
  onDelete: (id: string) => void | Promise<void>;
  disabled?: boolean;
}

export function TransactionList({
  transactions,
  onDelete,
  disabled = false,
}: TransactionListProps) {
  if (transactions.length === 0) {
    return (
      <div className="empty-state">
        <span className="empty-state__icon">
          <ReceiptText size={24} strokeWidth={1.6} aria-hidden="true" />
        </span>
        <h3>Nenhuma transação por aqui</h3>
        <p>Adicione um lançamento ou ajuste os filtros para encontrar o que procura.</p>
      </div>
    );
  }

  return (
    <ul className="transaction-list">
      {transactions.map((transaction) => {
        const isIncome = transaction.type === "income";
        const Icon = isIncome ? ArrowDownLeft : ArrowUpRight;

        return (
          <li className="transaction-row" key={transaction.id}>
            <span className={`transaction-icon ${isIncome ? "is-income" : "is-expense"}`}>
              <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div className="transaction-description">
              <span className="transaction-description__name">{transaction.description}</span>
              <span className="transaction-description__meta">
                {categoryLabels[transaction.category]} <span aria-hidden="true">·</span>{" "}
                {formatDate(transaction.date)}
              </span>
            </div>
            <span className={`transaction-amount ${isIncome ? "is-income" : "is-expense"}`}>
              {isIncome ? "+" : "−"} {formatCurrency(transaction.amount)}
            </span>
            <button
              className="icon-button delete-button"
              type="button"
              aria-label={`Excluir ${transaction.description}`}
              onClick={() => onDelete(transaction.id)}
              disabled={disabled}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
