import type { ExchangeRate } from "@/lib/types";

interface AwesomeApiQuote {
  code: "USD" | "EUR";
  name: string;
  bid: string;
  ask: string;
}

function isAwesomeApiQuote(value: unknown): value is AwesomeApiQuote {
  if (typeof value !== "object" || value === null) return false;

  const quote = value as Record<string, unknown>;
  return (
    (quote.code === "USD" || quote.code === "EUR") &&
    typeof quote.name === "string" &&
    typeof quote.bid === "string" &&
    Number.isFinite(Number(quote.bid)) &&
    Number(quote.bid) > 0 &&
    typeof quote.ask === "string" &&
    Number.isFinite(Number(quote.ask)) &&
    Number(quote.ask) > 0
  );
}

export async function fetchExchangeRates(): Promise<ExchangeRate[]> {
  const response = await fetch("https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL", {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Não foi possível consultar a cotação agora.");
  }

  const payload: unknown = await response.json();
  if (typeof payload !== "object" || payload === null) {
    throw new Error("A resposta da cotação veio em um formato inesperado.");
  }

  const quotes = payload as Record<string, unknown>;
  const usd = quotes.USDBRL;
  const eur = quotes.EURBRL;

  if (!isAwesomeApiQuote(usd) || !isAwesomeApiQuote(eur)) {
    throw new Error("A resposta da cotação veio em um formato inesperado.");
  }

  return [usd, eur].map((quote) => ({
    code: quote.code,
    name: quote.name,
    bid: Number(quote.bid),
    ask: Number(quote.ask),
  }));
}
