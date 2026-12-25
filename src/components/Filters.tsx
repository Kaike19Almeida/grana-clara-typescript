"use client";

import { Search, SlidersHorizontal } from "lucide-react";
import type { Category, TransactionFilters, TransactionType } from "@/lib/types";

const categoryOptions: { value: Category; label: string }[] = [
  { value: "salario", label: "Salário" },
  { value: "alimentacao", label: "Alimentação" },
  { value: "transporte", label: "Transporte" },
  { value: "moradia", label: "Moradia" },
  { value: "lazer", label: "Lazer" },
  { value: "estudos", label: "Estudos" },
  { value: "outros", label: "Outros" },
];

interface FiltersProps {
  filters: TransactionFilters;
  onFiltersChange: (filters: TransactionFilters) => void;
}

export function Filters({ filters, onFiltersChange }: FiltersProps) {
  function update<K extends keyof TransactionFilters>(key: K, value: TransactionFilters[K]) {
    onFiltersChange({ ...filters, [key]: value });
  }

  return (
    <div className="filters" aria-label="Filtros de transações">
      <label className="search-field">
        <Search size={17} aria-hidden="true" />
        <span className="sr-only">Buscar por descrição</span>
        <input
          type="search"
          placeholder="Buscar transação..."
          value={filters.search}
          onChange={(event) => update("search", event.target.value)}
        />
      </label>
      <label className="filter-select">
        <SlidersHorizontal size={15} aria-hidden="true" />
        <span className="sr-only">Filtrar por tipo</span>
        <select
          aria-label="Filtrar por tipo"
          value={filters.type}
          onChange={(event) => update("type", event.target.value as TransactionType | "all")}
        >
          <option value="all">Todos os tipos</option>
          <option value="income">Receitas</option>
          <option value="expense">Despesas</option>
        </select>
      </label>
      <label className="filter-select">
        <span className="sr-only">Filtrar por categoria</span>
        <select
          aria-label="Filtrar por categoria"
          value={filters.category}
          onChange={(event) => update("category", event.target.value as Category | "all")}
        >
          <option value="all">Todas as categorias</option>
          {categoryOptions.map((option) => (
            <option value={option.value} key={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="filter-select filter-select--month">
        <span className="sr-only">Filtrar por mês</span>
        <input
          aria-label="Filtrar por mês"
          type={filters.month === "all" ? "text" : "month"}
          value={filters.month === "all" ? "" : filters.month}
          placeholder="Todos os meses"
          onFocus={(event) => {
            if (filters.month === "all") {
              update("month", "");
              event.currentTarget.type = "month";
            }
          }}
          onChange={(event) => update("month", event.target.value || "all")}
          onBlur={(event) => {
            if (!event.target.value) {
              event.currentTarget.type = "text";
              update("month", "all");
            }
          }}
        />
      </label>
    </div>
  );
}
