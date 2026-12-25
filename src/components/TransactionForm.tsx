"use client";

import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { getToday } from "@/lib/format";
import type { Category, NewTransaction, TransactionType } from "@/lib/types";

const categoryOptions: { value: Category; label: string }[] = [
  { value: "salario", label: "Salário" },
  { value: "alimentacao", label: "Alimentação" },
  { value: "transporte", label: "Transporte" },
  { value: "moradia", label: "Moradia" },
  { value: "lazer", label: "Lazer" },
  { value: "estudos", label: "Estudos" },
  { value: "outros", label: "Outros" },
];

interface TransactionFormProps {
  onAdd: (transaction: NewTransaction) => void | Promise<void>;
  disabled?: boolean;
}

export function TransactionForm({ onAdd, disabled = false }: TransactionFormProps) {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<TransactionType>("expense");
  const [category, setCategory] = useState<Category>("alimentacao");
  const [date, setDate] = useState(getToday);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || isSubmitting) return;

    const normalizedDescription = description.trim();
    const numericAmount = Number(amount.replace(",", "."));

    if (!normalizedDescription) {
      setError("Informe uma descrição para a transação.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("O valor precisa ser maior que zero.");
      return;
    }
    if (!date) {
      setError("Informe a data da transação.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      await onAdd({
        description: normalizedDescription,
        amount: numericAmount,
        type,
        category,
        date,
      });
      setDescription("");
      setAmount("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível salvar a transação.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="transaction-form" onSubmit={handleSubmit} noValidate>
      <div className="section-heading section-heading--form">
        <div>
          <span className="eyebrow">NOVO LANÇAMENTO</span>
          <h2>Adicionar transação</h2>
        </div>
        <span className="section-heading__icon" aria-hidden="true">
          <Plus size={19} />
        </span>
      </div>

      <fieldset className="type-picker" disabled={disabled || isSubmitting}>
        <legend className="sr-only">Tipo de transação</legend>
        <label className={type === "expense" ? "type-option is-selected" : "type-option"}>
          <input
            type="radio"
            name="type"
            value="expense"
            checked={type === "expense"}
            onChange={() => setType("expense")}
          />
          <span className="type-option__dot type-option__dot--expense" />
          Despesa
        </label>
        <label className={type === "income" ? "type-option is-selected" : "type-option"}>
          <input
            type="radio"
            name="type"
            value="income"
            checked={type === "income"}
            onChange={() => setType("income")}
          />
          <span className="type-option__dot type-option__dot--income" />
          Receita
        </label>
      </fieldset>

      <div className="form-field">
        <label htmlFor="description">Descrição</label>
        <input
          id="description"
          type="text"
          placeholder="Ex.: almoço, salário..."
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={80}
          disabled={disabled || isSubmitting}
        />
      </div>

      <div className="form-row">
        <div className="form-field">
          <label htmlFor="amount">Valor</label>
          <div className="input-with-prefix">
            <span aria-hidden="true">R$</span>
            <input
              id="amount"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              placeholder="0,00"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              disabled={disabled || isSubmitting}
            />
          </div>
        </div>
        <div className="form-field">
          <label htmlFor="date">Data</label>
          <input
            id="date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            disabled={disabled || isSubmitting}
          />
        </div>
      </div>

      <div className="form-field">
        <label htmlFor="category">Categoria</label>
        <select
          id="category"
          value={category}
          onChange={(event) => setCategory(event.target.value as Category)}
          disabled={disabled || isSubmitting}
        >
          {categoryOptions.map((option) => (
            <option value={option.value} key={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="button button--primary form-submit"
        type="submit"
        disabled={disabled || isSubmitting}
      >
        <Plus size={17} aria-hidden="true" />
        {isSubmitting ? "Salvando..." : "Adicionar transação"}
      </button>
      <p className="form-note">Sua transação é gravada no banco MariaDB local.</p>
    </form>
  );
}
