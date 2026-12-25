import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LoginForm } from "@/components/LoginForm";

afterEach(cleanup);

describe("LoginForm public registration", () => {
  it("switches between login and account creation", () => {
    render(<LoginForm />);

    fireEvent.click(screen.getByRole("button", { name: "Cadastre-se" }));

    expect(screen.getByRole("heading", { name: "Crie sua conta" })).toBeInTheDocument();
    expect(screen.getByLabelText("Confirme a senha")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(screen.getByRole("heading", { name: "Entre na sua conta" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Confirme a senha")).not.toBeInTheDocument();
  });

  it("rejects mismatched passwords before making a request", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(<LoginForm />);
    fireEvent.click(screen.getByRole("button", { name: "Cadastre-se" }));

    fireEvent.change(screen.getByLabelText("Usuário"), {
      target: { value: "new-user" },
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "a-long-password-123" },
    });
    fireEvent.change(screen.getByLabelText("Confirme a senha"), {
      target: { value: "a-different-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(screen.getByRole("alert")).toHaveTextContent("As senhas não coincidem.");
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
