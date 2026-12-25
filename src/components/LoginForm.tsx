"use client";

import { useState, type FormEvent } from "react";
import { Leaf, LogIn } from "lucide-react";

interface LoginFormProps {
  initialError?: string;
}

export function LoginForm({ initialError = "" }: LoginFormProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState(initialError);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    if (mode === "register" && password !== confirmPassword) {
      setError("As senhas não coincidem.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const response = await fetch(
        mode === "register" ? "/api/auth/register" : "/api/auth/login",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password }),
        },
      );

      if (!response.ok) {
        setError(await getApiError(response));
        return;
      }

      window.location.reload();
    } catch {
      setError("Não foi possível conectar ao servidor. Tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const submitLabel =
    mode === "register"
      ? isSubmitting ? "Criando conta..." : "Criar conta"
      : isSubmitting ? "Verificando..." : "Entrar";

  return (
    <main className="auth-screen">
      <section className="auth-card" aria-labelledby="login-title">
        <a className="brand auth-brand" href="#" aria-label="GranaClara início">
          <span className="brand__mark">
            <Leaf size={21} strokeWidth={2.2} aria-hidden="true" />
          </span>
          <span>grana<span className="brand__light">clara</span></span>
        </a>
        <span className="eyebrow">ÁREA PROTEGIDA</span>
        <h1 id="login-title">{mode === "register" ? "Crie sua conta" : "Entre na sua conta"}</h1>
        <p className="auth-description">
          {mode === "register"
            ? "Crie um espaço privado para organizar suas finanças."
            : "Acesse seu painel financeiro com suas credenciais."}
        </p>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="auth-field">
            <label htmlFor="login-username">Usuário</label>
            <input
              id="login-username"
              name="username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              minLength={mode === "register" ? 3 : 1}
              maxLength={32}
              required
              disabled={isSubmitting}
            />
          </div>
          <div className="auth-field">
            <label htmlFor="login-password">Senha</label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={mode === "register" ? 12 : 1}
              maxLength={128}
              required
              disabled={isSubmitting}
            />
          </div>
          {mode === "register" && (
            <div className="auth-field">
              <label htmlFor="login-confirm-password">Confirme a senha</label>
              <input
                id="login-confirm-password"
                name="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={12}
                maxLength={128}
                required
                disabled={isSubmitting}
              />
            </div>
          )}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="button button--primary auth-submit" type="submit" disabled={isSubmitting}>
            <LogIn size={17} aria-hidden="true" />
            {submitLabel}
          </button>
        </form>
        <p className="auth-footnote">
          {mode === "register" ? "Já tem uma conta? " : "Ainda não tem uma conta? "}
          <button
            className="auth-mode-toggle"
            type="button"
            onClick={() => {
              setMode((current) => current === "login" ? "register" : "login");
              setConfirmPassword("");
              setError("");
            }}
            disabled={isSubmitting}
          >
            {mode === "register" ? "Entrar" : "Cadastre-se"}
          </button>
          {mode === "register" && <span className="auth-password-hint"> Senha com pelo menos 12 caracteres.</span>}
        </p>
      </section>
    </main>
  );
}

async function getApiError(response: Response): Promise<string> {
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
    return "Não foi possível entrar. Tente novamente.";
  }

  return "Não foi possível entrar. Tente novamente.";
}
