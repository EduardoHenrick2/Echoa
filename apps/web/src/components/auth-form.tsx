"use client";

import { FormEvent, useState } from "react";
import { ArrowLeft, ArrowRight, KeyRound, LoaderCircle, LogIn, Mail, UserRound } from "lucide-react";
import { EchoaBrand } from "@/components/echoa-brand";
import { PixelBadge, PixelButton, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
import { useUiText } from "@/lib/ui-language-provider";
import type { UiDictionary } from "@/lib/ui-language";
import styles from "./auth-form.module.css";

const ENGLISH: UiDictionary = {
  "Entrar": "Sign in", "Criar conta": "Create account", "Enviar instruções": "Send instructions", "Atualizar senha": "Update password",
  "Que bom ter você de volta": "Welcome back", "Comece sua jornada": "Start your journey", "Recupere o acesso": "Recover your account",
  "Defina uma nova senha": "Set a new password", "Entre para continuar aprendendo no seu ritmo.": "Sign in to keep learning at your own pace.",
  "Crie sua conta e monte seu plano de estudos.": "Create your account and build your study plan.", "Vamos enviar instruções para o e-mail cadastrado.": "We’ll send instructions to the email address on your account.",
  "Informe o código recebido e escolha uma nova senha.": "Enter the code you received and choose a new password.", "A autenticação está indisponível agora.": "Sign-in is unavailable right now.",
  "A autenticação está desativada ou indisponível no momento.": "Authentication is currently disabled or unavailable.",
  "Não foi possível entrar. Confira seus dados e se o e-mail está confirmado.": "Could not sign in. Check your details and confirm that your email address is verified.",
  "Não foi possível criar a conta. Confira o e-mail e use uma senha com ao menos 8 caracteres, incluindo letras maiúsculas, minúsculas e números.": "Could not create your account. Check the email address and use a password with at least 8 characters, including uppercase and lowercase letters and numbers.",
  "Não foi possível atualizar a senha. Confira o código e use uma senha com ao menos 8 caracteres.": "Could not update the password. Check the code and use a password with at least 8 characters.",
  "Se houver uma conta para esse e-mail, as instruções serão enviadas.": "If an account exists for this email address, instructions will be sent.",
  "Seus dados foram recebidos. Confira seu e-mail para confirmar a conta (em desenvolvimento local, consulte %TEMP%\\echoa-dev-mail).": "Your details have been received. Check your email to confirm your account (in local development, check %TEMP%\\echoa-dev-mail).",
  "Se houver uma conta confirmada, o código foi enviado por e-mail (em desenvolvimento local, consulte %TEMP%\\echoa-dev-mail).": "If a confirmed account exists, the code has been sent by email (in local development, check %TEMP%\\echoa-dev-mail).",
  "Senha atualizada. Entre com sua nova senha.": "Password updated. Sign in with your new password.",
  "Não foi possível conectar à Echoa. Verifique sua conexão e tente novamente.": "Could not connect to Echoa. Check your connection and try again.",
  "Voltar para o início": "Back to home", "Início": "Home", "SUA JORNADA NO INGLÊS": "YOUR ENGLISH JOURNEY", "CONTA E ACESSO": "ACCOUNT AND ACCESS",
  "E-mail": "Email", "Como podemos chamar você?": "What should we call you?", "Código de recuperação": "Recovery code", "Senha": "Password",
  "Use ao menos 8 caracteres, incluindo letras maiúsculas, minúsculas e números.": "Use at least 8 characters, including uppercase and lowercase letters and numbers.",
  "Processando…": "Processing…", "Esqueci minha senha": "Forgot password?", "Voltar ao login": "Back to sign in",
  "Sua senha é enviada somente ao endpoint de autenticação da Echoa e não fica salva em armazenamento persistente do navegador.": "Your password is sent only to Echoa’s authentication endpoint and is not stored in persistent browser storage.",
};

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
  const t = useUiText(ENGLISH);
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
        setMessage(tokenResponse.status === 404 || tokenResponse.status === 503
          ? "A autenticação está desativada ou indisponível no momento."
          : "A autenticação está indisponível agora.");
        return;
      }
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
        if (response.status === 404 || response.status === 503) {
          setMessage("A autenticação está desativada ou indisponível no momento.");
          return;
        }
        setMessage(mode === "login"
          ? "Não foi possível entrar. Confira seus dados e se o e-mail está confirmado."
          : mode === "register"
            ? "Não foi possível criar a conta. Confira o e-mail e use uma senha com ao menos 8 caracteres, incluindo letras maiúsculas, minúsculas e números."
            : mode === "setPassword" ? "Não foi possível atualizar a senha. Confira o código e use uma senha com ao menos 8 caracteres."
              : "Se houver uma conta para esse e-mail, as instruções serão enviadas.");
        return;
      }

      if (mode === "login") {
        window.location.replace("/");
        return;
      }
      if (mode === "register") {
        setMessage("Seus dados foram recebidos. Confira seu e-mail para confirmar a conta (em desenvolvimento local, consulte %TEMP%\\echoa-dev-mail).");
      } else if (mode === "reset") {
        setMode("setPassword");
        setMessage("Se houver uma conta confirmada, o código foi enviado por e-mail (em desenvolvimento local, consulte %TEMP%\\echoa-dev-mail).");
      } else {
        setMode("login"); setPassword(""); setResetCode("");
        setMessage("Senha atualizada. Entre com sua nova senha.");
      }
    } catch {
      setMessage("Não foi possível conectar à Echoa. Verifique sua conexão e tente novamente.");
    } finally {
      setIsBusy(false);
    }
  }

  const setFormMode = (nextMode: FormMode) => { setMode(nextMode); setMessage(""); };
  const modeIcon = mode === "login" ? <LogIn /> : mode === "register" ? <UserRound /> : mode === "setPassword" ? <KeyRound /> : <Mail />;

  return <main className={`app-shell ${styles.shell}`}>
    <header className={styles.topbar}>
      <EchoaBrand href={null} className={styles.brand} />
      <PixelButton href="/" variant="secondary" aria-label={t("Voltar para o início")}><ArrowLeft size={16} /> {t("Início")}</PixelButton>
    </header>
    <div className={styles.content}>
      <PixelPanel className={styles.authCard}>
        <PixelSectionHeader headingLevel="h1" eyebrow={t("SUA JORNADA NO INGLÊS")} title={t(headings[mode])}
          description={t(descriptions[mode])} icon={modeIcon} action={<PixelBadge tone="cyan">{t("CONTA E ACESSO")}</PixelBadge>} />
        <form className={styles.form} onSubmit={submit}>
          <label htmlFor="email">{t("E-mail")}</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
          {mode === "register" && <>
            <label htmlFor="displayName">{t("Como podemos chamar você?")}</label>
            <input id="displayName" type="text" autoComplete="name" maxLength={100} required value={displayName} onChange={event => setDisplayName(event.target.value)} />
          </>}
          {mode === "setPassword" && <>
            <label htmlFor="resetCode">{t("Código de recuperação")}</label>
            <input id="resetCode" type="text" autoComplete="one-time-code" required value={resetCode} onChange={event => setResetCode(event.target.value)} />
          </>}
          {mode !== "reset" && <>
            <label htmlFor="password">{t("Senha")}</label>
            <input id="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "login" ? undefined : 8} required value={password} onChange={event => setPassword(event.target.value)} />
            {mode !== "login" && <small className={styles.passwordNote}>{t("Use ao menos 8 caracteres, incluindo letras maiúsculas, minúsculas e números.")}</small>}
          </>}
          <PixelButton type="submit" className={styles.submit} disabled={isBusy}>
            {isBusy ? <><LoaderCircle className={styles.spinner} size={17} aria-hidden="true" /> {t("Processando…")}</> : <>{t(labels[mode])} <ArrowRight className={styles.submitArrow} size={15} /></>}
          </PixelButton>
        </form>

        <div className={styles.options}>
          {mode === "login" ? <>
            <button type="button" onClick={() => setFormMode("register")}>{t("Criar conta")}</button>
            <button type="button" onClick={() => setFormMode("reset")}>{t("Esqueci minha senha")}</button>
          </> : <button type="button" onClick={() => setFormMode("login")}>{t("Voltar ao login")}</button>}
        </div>
        <p className={styles.message} role="status" aria-live="polite">{t(message)}</p>
        <p className={styles.securityNote}>{t("Sua senha é enviada somente ao endpoint de autenticação da Echoa e não fica salva em armazenamento persistente do navegador.")}</p>
      </PixelPanel>
    </div>
  </main>;
}
