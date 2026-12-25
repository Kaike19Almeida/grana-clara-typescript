import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TransactionForm } from "@/components/TransactionForm";

afterEach(cleanup);

describe("TransactionForm", () => {
  it("blocks an empty description", () => {
    const onAdd = vi.fn();
    render(<TransactionForm onAdd={onAdd} />);

    fireEvent.change(screen.getByLabelText("Valor"), { target: { value: "25.50" } });
    fireEvent.click(screen.getByRole("button", { name: /adicionar transação/i }));

    expect(screen.getByRole("alert")).toHaveTextContent("descrição");
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("blocks a zero or negative amount", () => {
    const onAdd = vi.fn();
    render(<TransactionForm onAdd={onAdd} />);

    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "Café" } });
    fireEvent.change(screen.getByLabelText("Valor"), { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: /adicionar transação/i }));

    expect(screen.getByRole("alert")).toHaveTextContent("maior que zero");
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("adds a valid transaction with typed values", () => {
    const onAdd = vi.fn();
    render(<TransactionForm onAdd={onAdd} />);

    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "  Café  " } });
    fireEvent.change(screen.getByLabelText("Valor"), { target: { value: "12.50" } });
    fireEvent.click(screen.getByRole("button", { name: /adicionar transação/i }));

    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        description: "Café",
        amount: 12.5,
        type: "expense",
        category: "alimentacao",
      }),
    );
  });

  it("keeps the form values when saving fails", async () => {
    const onAdd = vi.fn().mockRejectedValue(new Error("Banco indisponível"));
    render(<TransactionForm onAdd={onAdd} />);

    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "Café" } });
    fireEvent.change(screen.getByLabelText("Valor"), { target: { value: "12.50" } });
    fireEvent.click(screen.getByRole("button", { name: /adicionar transação/i }));

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Banco indisponível"));
    expect(screen.getByLabelText("Descrição")).toHaveValue("Café");
    expect(screen.getByLabelText("Valor")).toHaveValue(12.5);
  });
});
