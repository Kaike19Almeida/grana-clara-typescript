import { ArrowDownRight, ArrowUpRight, Wallet } from "lucide-react";
import { formatCurrency } from "@/lib/format";
import type { TransactionSummary } from "@/lib/types";

interface SummaryCardsProps {
  summary: TransactionSummary;
}

export function SummaryCards({ summary }: SummaryCardsProps) {
  const cards = [
    {
      title: "Saldo do período",
      value: summary.balance,
      icon: Wallet,
      tone: "summary-card--balance",
    },
    {
      title: "Entradas",
      value: summary.income,
      icon: ArrowDownRight,
      tone: "summary-card--income",
    },
    {
      title: "Saídas",
      value: summary.expenses,
      icon: ArrowUpRight,
      tone: "summary-card--expense",
    },
  ];

  return (
    <section className="summary-grid" aria-label="Resumo das transações">
      {cards.map(({ title, value, icon: Icon, tone }) => (
        <article className={`summary-card ${tone}`} key={title}>
          <div className="summary-card__top">
            <span>{title}</span>
            <span className="summary-card__icon">
              <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
            </span>
          </div>
          <p className="summary-card__value">{formatCurrency(value)}</p>
          <span className="summary-card__caption">com base nos filtros selecionados</span>
        </article>
      ))}
    </section>
  );
}
