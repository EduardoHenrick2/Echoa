"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { EchoaBrand } from "@/components/echoa-brand";
import { ArrowLeft, LoaderCircle } from "lucide-react";

type FormMode = "login" | "register" | "reset" | "setPassword";

const labels: Record<FormMode, string> = {
  login: "Entrar",
  register: "Criar conta",
  reset: "Enviar instruções",
  setPassword: "Atualizar senha",
};

export default function AuthForm({ previewLoginOnly = false, ownerLoginOnly = false }: {
  previewLoginOnly?: boolean;
  ownerLoginOnly?: boolean;
}) {
  const [mode, setMode] = useState<FormMode>("login");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsBusy(true);
    setMessage("");
    try {
      const tokenResponse = await fetch("/api/echoa/auth/csrf", { cache: "no-store" });
      if (!tokenResponse.ok) {
        const problem = tokenResponse.status === 503
          ? await tokenResponse.json().catch(() => null) as { error?: string } | null
          : null;
        if (problem?.error === "auth_not_enabled") {
          setMessage("Acesso a contas ainda não liberado. Você pode voltar à página inicial.");
          return;
        }
        throw new Error("A autenticação está indisponível agora.");
      }
      const { requestToken } = (await tokenResponse.json()) as { requestToken: string };
      if (typeof requestToken !== "string" || !requestToken) throw new Error("Token de autenticação indisponível.");
      const endpoint = mode === "login"
        ? "/api/echoa/auth/login?useCookies=true"
        : mode === "register"
          ? "/api/echoa/auth/register"
          : mode === "setPassword" ? "/api/echoa/auth/resetPassword" : "/api/echoa/auth/forgotPassword";
      const body = mode === "reset" ? { email } : mode === "setPassword"
        ? { email, resetCode, newPassword: password }
        : mode === "register" ? { email, password, displayName, preferredUiLanguage: "pt-BR" } : { email, password };
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json", "X-CSRF-TOKEN": requestToken },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        setMessage(mode === "login"
          ? (ownerLoginOnly
            ? "Não foi possível entrar. Confira seu e-mail e sua senha."
            : "Não foi possível entrar. Confira seus dados e se o e-mail está confirmado.")
          : mode === "register"
            ? "Não foi possível criar a conta. Confira o e-mail e use uma senha com ao menos 12 caracteres, incluindo letras maiúsculas, minúsculas e números."
            : mode === "setPassword" ? "Não foi possível atualizar a senha. Confira o código e use uma senha com ao menos 12 caracteres."
              : "Se houver uma conta para esse e-mail, as instruções serão enviadas.");
        return;
      }

      if (mode === "login") {
        window.location.replace("/");
        return;
      }

      if (mode === "register") {
        setMessage("Seus dados foram recebidos. Confira seu e-mail para confirmar a conta.");
      } else if (mode === "reset") {
        setMode("setPassword");
        setMessage("Se houver uma conta confirmada, você receberá as instruções por e-mail.");
      } else {
        setMode("login"); setPassword(""); setResetCode("");
        setMessage("Senha atualizada. Entre com sua nova senha.");
      }
    } catch {
      setMessage("Não foi possível acessar sua conta agora. Tente novamente em instantes.");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="auth-title">
        <Link className="auth-back" href="/" aria-label="Voltar para o início"><ArrowLeft size={17} /> Voltar</Link>
        <EchoaBrand href={null} className="auth-brand" />
        <p className="eyebrow">SUA JORNADA NO INGLÊS</p>
        <h1 id="auth-title">{mode === "login" ? "Que bom ter você de volta" : mode === "register" ? "Comece sua jornada" : mode === "setPassword" ? "Defina uma nova senha" : "Recupere o acesso"}</h1>
        <p className="auth-description">{mode === "login" ? "Entre para continuar aprendendo no seu ritmo." : mode === "register" ? "Crie sua conta e monte seu plano de estudos." : mode === "setPassword" ? "Informe o código recebido e escolha uma nova senha." : "Vamos enviar instruções para o e-mail cadastrado."}</p>

        <form onSubmit={submit}>
          <label htmlFor="email">E-mail</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          {mode === "register" && <><label htmlFor="displayName">Como podemos chamar você?</label><input id="displayName" type="text" autoComplete="name" maxLength={100} required value={displayName} onChange={(event) => setDisplayName(event.target.value)} /></>}
          {mode === "setPassword" && <><label htmlFor="resetCode">Código de recuperação</label><input id="resetCode" type="text" autoComplete="one-time-code" required value={resetCode} onChange={(event) => setResetCode(event.target.value)} /></>}
          {mode !== "reset" && <>
            <label htmlFor="password">Senha</label>
            <input id="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={12} required value={password} onChange={(event) => setPassword(event.target.value)} />
          </>}
          <button className="primary-button auth-submit" type="submit" disabled={isBusy}>
            {isBusy ? <LoaderCircle className="spinner" size={17} /> : labels[mode]}
          </button>
        </form>

        {ownerLoginOnly ? <p className="auth-description">Acesso privado. Cadastro público desativado.</p> : previewLoginOnly ? <p className="auth-description">Use a conta de teste fornecida para esta prévia.</p> : <div className="auth-options">
          {mode === "login" ? <>
            <button type="button" onClick={() => { setMode("register"); setMessage(""); }}>Criar conta</button>
            <button type="button" onClick={() => { setMode("reset"); setMessage(""); }}>Esqueci minha senha</button>
          </> : <button type="button" onClick={() => { setMode("login"); setMessage(""); }}>Voltar ao login</button>}
        </div>}
        <p className="auth-message" role="status" aria-live="polite">{message}</p>
      </section>
    </main>
  );
}
