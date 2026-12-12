"use client";

import { FormEvent, useState } from "react";
import { ArrowLeft, ArrowRight, KeyRound, LoaderCircle, LogIn, Mail, UserRound } from "lucide-react";
import { EchoaBrand } from "@/components/echoa-brand";
import { PixelBadge, PixelButton, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
import styles from "./auth-form.module.css";

type FormMode = "login" | "register" | "reset" | "setPassword";

const labels: Record<FormMode, string> = {
  login: "Entrar",
  register: "Criar conta",
  reset: "Enviar instruções",
  setPassword: "Atualizar senha",
};

const headings: Record<FormMode, string> = {
  login: "Que bom ter você de volta",
  register: "Comece sua jornada",
  reset: "Recupere o acesso",
  setPassword: "Defina uma nova senha",
};

const descriptions: Record<FormMode, string> = {
  login: "Entre para continuar aprendendo no seu ritmo.",
  register: "Crie sua conta e monte seu plano de estudos.",
  reset: "Vamos enviar instruções para o e-mail cadastrado.",
  setPassword: "Informe o código recebido e escolha uma nova senha.",
};

export default function AuthForm() {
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
      if (!tokenResponse.ok) throw new Error("A autenticação está indisponível agora.");
      const { requestToken } = (await tokenResponse.json()) as { requestToken: string };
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
          ? "Não foi possível entrar. Confira seus dados e se o e-mail está confirmado."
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
        setMessage("Seus dados foram recebidos. Em desenvolvimento, o link de confirmação fica na caixa local em %TEMP%\\echoa-dev-mail.");
      } else if (mode === "reset") {
        setMode("setPassword");
        setMessage("Se houver uma conta confirmada, o código foi enviado. Em desenvolvimento, consulte %TEMP%\\echoa-dev-mail.");
      } else {
        setMode("login"); setPassword(""); setResetCode("");
        setMessage("Senha atualizada. Entre com sua nova senha.");
      }
    } catch {
      setMessage("Não foi possível conectar à Echoa. Confira se a API local está em execução.");
    } finally {
      setIsBusy(false);
    }
  }

  const setFormMode = (nextMode: FormMode) => { setMode(nextMode); setMessage(""); };
  const modeIcon = mode === "login" ? <LogIn /> : mode === "register" ? <UserRound /> : mode === "setPassword" ? <KeyRound /> : <Mail />;

  return <main className={`app-shell ${styles.shell}`}>
    <header className={styles.topbar}>
      <EchoaBrand href={null} className={styles.brand} />
      <PixelButton href="/" variant="secondary" aria-label="Voltar para o início"><ArrowLeft size={16} /> Início</PixelButton>
    </header>
    <div className={styles.content}>
      <PixelPanel className={styles.authCard}>
        <PixelSectionHeader headingLevel="h1" eyebrow="SUA JORNADA NO INGLÊS" title={headings[mode]}
          description={descriptions[mode]} icon={modeIcon} action={<PixelBadge tone="cyan">CONTA E ACESSO</PixelBadge>} />
        <form className={styles.form} onSubmit={submit}>
          <label htmlFor="email">E-mail</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
          {mode === "register" && <>
            <label htmlFor="displayName">Como podemos chamar você?</label>
            <input id="displayName" type="text" autoComplete="name" maxLength={100} required value={displayName} onChange={event => setDisplayName(event.target.value)} />
          </>}
          {mode === "setPassword" && <>
            <label htmlFor="resetCode">Código de recuperação</label>
            <input id="resetCode" type="text" autoComplete="one-time-code" required value={resetCode} onChange={event => setResetCode(event.target.value)} />
          </>}
          {mode !== "reset" && <>
            <label htmlFor="password">Senha</label>
            <input id="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={12} required value={password} onChange={event => setPassword(event.target.value)} />
            <small className={styles.passwordNote}>Use ao menos 12 caracteres. Cadastro e recuperação são oferecidos pela API de desenvolvimento.</small>
          </>}
          <PixelButton type="submit" className={styles.submit} disabled={isBusy}>
            {isBusy ? <><LoaderCircle className={styles.spinner} size={17} aria-hidden="true" /> Processando…</> : <>{labels[mode]} <ArrowRight className={styles.submitArrow} size={15} /></>}
          </PixelButton>
        </form>

        <div className={styles.options}>
          {mode === "login" ? <>
            <button type="button" onClick={() => setFormMode("register")}>Criar conta</button>
            <button type="button" onClick={() => setFormMode("reset")}>Esqueci minha senha</button>
          </> : <button type="button" onClick={() => setFormMode("login")}>Voltar ao login</button>}
        </div>
        <p className={styles.message} role="status" aria-live="polite">{message}</p>
        <p className={styles.securityNote}>Sua senha é enviada somente ao endpoint de autenticação da Echoa e não fica salva em armazenamento persistente do navegador.</p>
      </PixelPanel>
    </div>
  </main>;
}
