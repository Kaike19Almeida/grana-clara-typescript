"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, CircleAlert, RefreshCw } from "lucide-react";
import { fetchExchangeRates } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import type { ExchangeRate } from "@/lib/types";

export function ExchangeRateCard() {
  const [rates, setRates] = useState<ExchangeRate[] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const loadRates = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError("");
    }

    try {
      setRates(await fetchExchangeRates());
      setUpdatedAt(new Date());
    } catch (caught) {
      if (!silent) {
        setError(caught instanceof Error ? caught.message : "Erro inesperado ao buscar a cotação.");
        setRates(null);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRates();
    const intervalId = window.setInterval(() => {
      void loadRates(true);
    }, 60_000);

    return () => window.clearInterval(intervalId);
  }, [loadRates]);

  return (
    <section className="exchange-card" aria-labelledby="exchange-title">
      <div className="exchange-card__header">
        <div>
          <span className="eyebrow eyebrow--light">MERCADO</span>
          <h2 id="exchange-title">Câmbio de hoje</h2>
        </div>
        <span className="exchange-card__globe" aria-hidden="true">R$</span>
      </div>

      {loading && (
        <p className="exchange-status" role="status">
          <RefreshCw size={15} className="spin" aria-hidden="true" />
          Buscando cotação...
        </p>
      )}

      {error && (
        <div className="exchange-error" role="alert">
          <CircleAlert size={17} aria-hidden="true" />
          <span>{error}</span>
          <button className="exchange-retry" type="button" onClick={() => void loadRates()}>
            Tentar novamente
          </button>
        </div>
      )}

      {rates && !loading && (
        <div className="exchange-rates">
          {rates.map((rate) => (
            <div className="exchange-rate" key={rate.code}>
              <span className="exchange-rate__currency">
                <span className="currency-badge">{rate.code === "USD" ? "$" : "€"}</span>
                <span>
                  <strong>{rate.code === "USD" ? "Dólar" : "Euro"}</strong>
                  <small>{rate.code}/BRL</small>
                </span>
              </span>
              <span className="exchange-rate__value">
                <strong>{formatCurrency(rate.bid)}</strong>
                <small>
                  <ArrowDownLeft size={12} aria-hidden="true" /> Compra {formatCurrency(rate.bid)}
                  <span aria-hidden="true"> · </span>
                  <ArrowUpRight size={12} aria-hidden="true" /> Venda {formatCurrency(rate.ask)}
                </small>
              </span>
            </div>
          ))}
          <p className="exchange-disclaimer">
            Atualizado às {updatedAt?.toLocaleTimeString("pt-BR")} · AwesomeAPI
          </p>
        </div>
      )}
    </section>
  );
}
