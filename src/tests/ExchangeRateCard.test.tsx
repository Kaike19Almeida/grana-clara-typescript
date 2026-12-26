import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExchangeRateCard } from "@/components/ExchangeRateCard";
import { fetchExchangeRates } from "@/lib/api";
import type { ExchangeRate } from "@/lib/types";

vi.mock("@/lib/api", () => ({
  fetchExchangeRates: vi.fn(),
}));

const rates: ExchangeRate[] = [
  { code: "USD", name: "Dólar", bid: 5.5, ask: 5.6 },
  { code: "EUR", name: "Euro", bid: 6, ask: 6.1 },
];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("ExchangeRateCard", () => {
  it("fetches rates every 60 seconds and updates the displayed values", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-25T12:00:00"));
    let finishRefresh: (nextRates: ExchangeRate[]) => void = () => {};
    const refresh = new Promise<ExchangeRate[]>((resolve) => {
      finishRefresh = resolve;
    });
    vi.mocked(fetchExchangeRates)
      .mockResolvedValueOnce(rates)
      .mockReturnValueOnce(refresh);

    await act(async () => {
      render(<ExchangeRateCard />);
    });

    expect(fetchExchangeRates).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Atualizado às .* · AwesomeAPI/)).toBeInTheDocument();
    expect(screen.getByText("R$ 5,50")).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });

    expect(fetchExchangeRates).toHaveBeenCalledTimes(2);
    expect(screen.getByText("R$ 5,50")).toBeInTheDocument();
    expect(screen.queryByText("Buscando cotação...")).not.toBeInTheDocument();

    await act(async () => {
      finishRefresh([{ ...rates[0], bid: 5.7 }, rates[1]]);
    });

    expect(screen.getByText("R$ 5,70")).toBeInTheDocument();
  });

  it("keeps the last rates and hides errors when an automatic refresh fails", async () => {
    vi.useFakeTimers();
    vi.mocked(fetchExchangeRates)
      .mockResolvedValueOnce(rates)
      .mockRejectedValueOnce(new Error("API indisponível"));

    await act(async () => {
      render(<ExchangeRateCard />);
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });

    expect(screen.getByText("R$ 5,50")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tentar novamente" })).not.toBeInTheDocument();
    expect(screen.queryByText("Buscando cotação...")).not.toBeInTheDocument();
  });

  it("clears the refresh interval when unmounted", async () => {
    vi.useFakeTimers();
    vi.mocked(fetchExchangeRates).mockResolvedValue(rates);
    const { unmount } = render(<ExchangeRateCard />);

    await act(async () => {
      await Promise.resolve();
    });
    unmount();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });

    expect(fetchExchangeRates).toHaveBeenCalledTimes(1);
  });
});
