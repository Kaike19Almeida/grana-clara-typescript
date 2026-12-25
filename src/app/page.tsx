"use client";

import { useEffect, useMemo, useState } from "react";
import { ChartNoAxesCombined, CircleAlert, Leaf, LogOut, ShieldCheck } from "lucide-react";
import { ExchangeRateCard } from "@/components/ExchangeRateCard";
import { Filters } from "@/components/Filters";
import { LoginForm } from "@/components/LoginForm";
import { SummaryCards } from "@/components/SummaryCards";
import { TransactionForm } from "@/components/TransactionForm";
import { TransactionList } from "@/components/TransactionList";
import { getCurrentMonth } from "@/lib/format";
import { calculateSummary, filterTransactions, sortTransactionsByDate } from "@/lib/transactions";
import { clearLegacyTransactions, loadTransactions } from "@/lib/storage";
import { isValidTransaction } from "@/lib/transaction-validation";
import type { NewTransaction, Transaction, TransactionFilters } from "@/lib/types";

const initialFilters: TransactionFilters = {
  search: "",
  type: "all",
  category: "all",
  month: "all",
};

export default function HomePage() {
  const [authStatus, setAuthStatus] = useState<"checking" | "authenticated" | "unauthenticated">("checking");
  const [authError, setAuthError] = useState("");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [filters, setFilters] = useState(initialFilters);
  const [storageReady, setStorageReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [dateLabel, setDateLabel] = useState("Hoje");
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      try {
        const response = await fetch("/api/auth/session", { cache: "no-store" });
        const payload: unknown = await response.json();
        if (cancelled) return;

        if (
          response.ok &&
          typeof payload === "object" &&
          payload !== null &&
          "authenticated" in payload &&
          typeof payload.authenticated === "boolean"
        ) {
          setAuthStatus(payload.authenticated ? "authenticated" : "unauthenticated");
          return;
        }

        setAuthStatus("unauthenticated");
        setAuthError(getPayloadError(payload) ?? "Não foi possível verificar sua sessão.");
      } catch {
        if (cancelled) return;
        setAuthStatus("unauthenticated");
        setAuthError("Não foi possível conectar ao servidor. Tente novamente.");
      }
    }

    void checkSession();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (authStatus !== "authenticated") return;

    let cancelled = false;
    let legacyTransactions: Transaction[] | null = null;
    setDateLabel(new Intl.DateTimeFormat("pt-BR", { dateStyle: "full" }).format(new Date()));
    setFilters((current) => ({ ...current, month: getCurrentMonth() }));

    async function loadFromDatabase() {
      try {
        legacyTransactions = loadTransactions(window.localStorage);

        if (legacyTransactions && legacyTransactions.length > 0) {
          const importResponse = await fetch("/api/transactions/import", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(legacyTransactions),
          });
          if (!importResponse.ok) {
            throw new Error(await getApiError(importResponse, "Não foi possível migrar os lançamentos antigos."));
          }
        }

        const response = await fetch("/api/transactions");
        if (!response.ok) {
          throw new Error(await getApiError(response, "Não foi possível carregar as transações do banco de dados."));
        }

        const result: unknown = await response.json();
        if (!Array.isArray(result) || !result.every(isValidTransaction)) {
          throw new Error("O banco de dados retornou uma lista de transações inválida.");
        }

        if (legacyTransactions) clearLegacyTransactions(window.localStorage);
        if (cancelled) return;
        setTransactions(result);
        setStorageReady(true);
        setStorageError("");
      } catch (error) {
        if (cancelled) return;
        setTransactions(legacyTransactions ?? []);
        setStorageError(
          error instanceof Error
            ? error.message
            : "Não foi possível conectar ao banco de dados.",
        );
      }
    }

    void loadFromDatabase();
    return () => {
      cancelled = true;
    };
  }, [authStatus]);

  const visibleTransactions = useMemo(
    () => sortTransactionsByDate(filterTransactions(transactions, filters)),
    [transactions, filters],
  );
  const summary = useMemo(() => calculateSummary(visibleTransactions), [visibleTransactions]);

  async function addTransaction(newTransaction: NewTransaction) {
    const response = await fetch("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newTransaction),
    });
    if (!response.ok) {
      throw new Error(await getApiError(response, "Não foi possível salvar a transação."));
    }

    const result: unknown = await response.json();
    if (!isValidTransaction(result)) {
      throw new Error("O banco de dados retornou uma transação inválida.");
    }
    setTransactions((current) => [result, ...current]);
  }

  async function deleteTransaction(id: string) {
    try {
      const response = await fetch(`/api/transactions/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(await getApiError(response, "Não foi possível excluir a transação."));
      }
      setTransactions((current) => current.filter((transaction) => transaction.id !== id));
    } catch (error) {
      setStorageError(
        error instanceof Error ? error.message : "Não foi possível excluir a transação.",
      );
    }
  }

  async function logout() {
    setIsLoggingOut(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        setStorageError(await getApiError(response, "Não foi possível sair da conta."));
        return;
      }
      window.location.reload();
    } catch {
      setStorageError("Não foi possível conectar ao servidor para sair.");
    } finally {
      setIsLoggingOut(false);
    }
  }

  if (authStatus === "checking") {
    return (
      <main className="auth-screen" role="status">
        <p>Verificando sua sessão...</p>
      </main>
    );
  }

  if (authStatus !== "authenticated") {
    return <LoginForm initialError={authError} />;
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="GranaClara início">
          <span className="brand__mark">
            <Leaf size={21} strokeWidth={2.2} aria-hidden="true" />
          </span>
          <span>grana<span className="brand__light">clara</span></span>
        </a>
        <div className="sidebar__rule" />
        <span className="sidebar__label">SEU ESPAÇO</span>
        <a className="nav-link is-active" href="#overview">
          <ChartNoAxesCombined size={18} aria-hidden="true" />
          Visão geral
        </a>
        <div className="sidebar__bottom">
          <div className="privacy-note">
            <span className="privacy-note__icon"><Leaf size={16} aria-hidden="true" /></span>
            <strong>Seu dinheiro, seus dados.</strong>
            <p>Suas informações ficam protegidas por login e armazenadas no banco configurado.</p>
          </div>
          <span className="sidebar__version"><ShieldCheck size={14} aria-hidden="true" /> Área protegida</span>
        </div>
      </aside>

      <div className="main-area" id="overview">
        <header className="topbar">
          <span className="topbar__breadcrumb">Finanças <span>/</span> Visão geral</span>
          <div className="topbar__actions">
            <span className="topbar__date">{dateLabel}</span>
            <button className="logout-button" type="button" onClick={logout} disabled={isLoggingOut}>
              <LogOut size={15} aria-hidden="true" />
              {isLoggingOut ? "Saindo..." : "Sair"}
            </button>
          </div>
        </header>

        <div className="dashboard">
          <section className="welcome">
            <div>
              <span className="eyebrow">SEU PAINEL FINANCEIRO</span>
              <h1>Dinheiro organizado,<br className="desktop-break" /> mente tranquila<span>.</span></h1>
              <p>Acompanhe seu mês e faça escolhas com mais clareza.</p>
            </div>
            <div className="welcome__stamp" aria-hidden="true">
              <span><Leaf size={20} /></span>
              <small>um passo<br />de cada vez</small>
            </div>
          </section>

          {storageError && (
            <div className="storage-error" role="alert">
              <CircleAlert size={18} aria-hidden="true" />
              <span>{storageError} Para proteger seus dados, as alterações estão temporariamente desativadas.</span>
            </div>
          )}

          <SummaryCards summary={summary} />

          <div className="content-grid">
            <section className="panel transactions-panel">
              <div className="section-heading transactions-heading">
                <div>
                  <span className="eyebrow">ACOMPANHAMENTO</span>
                  <h2>Transações</h2>
                </div>
                <span className="transaction-count">
                  {visibleTransactions.length} {visibleTransactions.length === 1 ? "lançamento" : "lançamentos"}
                </span>
              </div>
              <Filters filters={filters} onFiltersChange={setFilters} />
              <TransactionList
                transactions={visibleTransactions}
                onDelete={deleteTransaction}
                disabled={!storageReady || Boolean(storageError)}
              />
            </section>

            <div className="right-column">
              <div className="panel form-panel">
                <TransactionForm onAdd={addTransaction} disabled={!storageReady || Boolean(storageError)} />
              </div>
              <ExchangeRateCard />
            </div>
          </div>

          <footer className="footer">
            <span>Feito com cuidado para uma vida financeira mais leve.</span>
            <span>GranaClara <span aria-hidden="true">·</span> Dados protegidos</span>
          </footer>
        </div>
      </div>
    </main>
  );
}

function getPayloadError(payload: unknown): string | null {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof payload.error === "string"
  ) {
    return payload.error;
  }
  return null;
}

async function getApiError(response: Response, fallback: string): Promise<string> {
  try {
    const payload: unknown = await response.json();
    if (
      typeof payload === "object" &&
      payload !== null &&
      "error" in payload &&
      typeof payload.error === "string"
    ) {
      return payload.error;
    }
  } catch {
    return fallback;
  }

  return fallback;
}
