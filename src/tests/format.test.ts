import { describe, expect, it } from "vitest";
import { formatCurrency, formatDate } from "@/lib/format";

describe("formatCurrency", () => {
  it("formata valores no padrão brasileiro", () => {
    expect(formatCurrency(1234.5)).toContain("1.234,50");
    expect(formatCurrency(1234.5)).toContain("R$");
  });
});

describe("formatDate", () => {
  it("formata uma data ISO sem deslocar o dia pelo fuso horário", () => {
    expect(formatDate("2026-12-05")).toContain("05");
    expect(formatDate("2026-12-05")).toContain("dez.");
  });
});
