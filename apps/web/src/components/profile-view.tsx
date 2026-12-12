"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Download, LogOut, ShieldAlert, UserRound } from "lucide-react";
import { EchoaBrand } from "@/components/echoa-brand";
import { PixelBadge, PixelButton, PixelErrorState, PixelLoadingState, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
import styles from "./profile-view.module.css";

type Profile = { displayName: string; preferredUiLanguage: string; learningLanguage: string };

async function csrfToken() {
  const response = await fetch("/api/echoa/auth/csrf", { cache: "no-store" });
  if (!response.ok) throw new Error("Não foi possível preparar a atualização.");
  return (await response.json() as { requestToken: string }).requestToken;
}

export default function ProfileView() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [language, setLanguage] = useState("pt-BR");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [errorLocation, setErrorLocation] = useState<"profile" | "delete">("profile");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmed, setDeleteConfirmed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setNeedsLogin(false);
    try {
      const response = await fetch("/api/echoa/me", { cache: "no-store" });
      if (response.status === 401) {
        setNeedsLogin(true);
        throw new Error("Entre na sua conta para editar o perfil.");
      }
      if (!response.ok) throw new Error("Não foi possível carregar o perfil.");
      const data = await response.json() as Profile;
      setProfile(data);
      setName(data.displayName);
      setLanguage(data.preferredUiLanguage);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Falha ao carregar o perfil.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load, loadAttempt]);

  function setFailure(reason: unknown, fallback: string, unauthorized = false) {
    if (unauthorized) setNeedsLogin(true);
    setError(reason instanceof Error ? reason.message : fallback);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorLocation("profile");
    setBusy(true); setError(""); setNotice(""); setNeedsLogin(false);
    try {
      const token = await csrfToken();
      const response = await fetch("/api/echoa/me", {
        method: "PATCH", headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": token },
        body: JSON.stringify({ displayName: name, preferredUiLanguage: language }),
      });
      if (response.status === 401) throw Object.assign(new Error("Sua sessão expirou. Entre novamente."), { unauthorized: true });
      if (!response.ok) throw new Error("Não foi possível salvar. Confira os campos e tente de novo.");
      const data = await response.json() as Profile;
      setProfile(data); setName(data.displayName); setLanguage(data.preferredUiLanguage); setNotice("Preferências salvas.");
    } catch (reason) {
      setFailure(reason, "Falha ao salvar.", Boolean((reason as { unauthorized?: boolean })?.unauthorized));
    } finally { setBusy(false); }
  }

  async function logout() {
    setErrorLocation("profile");
    setBusy(true); setError(""); setNotice(""); setNeedsLogin(false);
    try {
      const token = await csrfToken();
      const response = await fetch("/api/echoa/auth/logout", { method: "POST", headers: { "X-CSRF-TOKEN": token } });
      if (!response.ok) throw new Error("Não foi possível encerrar a sessão. Tente novamente.");
      window.location.replace("/entrar");
    } catch (reason) { setFailure(reason, "Falha ao sair."); }
    finally { setBusy(false); }
  }

  async function downloadDataExport() {
    setErrorLocation("profile");
    setBusy(true); setError(""); setNotice(""); setNeedsLogin(false);
    try {
      const response = await fetch("/api/echoa/me/export", { cache: "no-store" });
      if (response.status === 401) throw Object.assign(new Error("Sua sessão expirou. Entre novamente."), { unauthorized: true });
      if (!response.ok) throw new Error("Não foi possível preparar a cópia dos dados.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "echoa-data-export.json";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("Sua cópia de dados foi baixada.");
    } catch (reason) {
      setFailure(reason, "Falha ao exportar os dados.", Boolean((reason as { unauthorized?: boolean })?.unauthorized));
    } finally { setBusy(false); }
  }

  async function deleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorLocation("delete");
    setBusy(true); setError(""); setNotice(""); setNeedsLogin(false);
    try {
      const token = await csrfToken();
      const response = await fetch("/api/echoa/me", {
        method: "DELETE", headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": token },
        body: JSON.stringify({ password: deletePassword }),
      });
      if (response.status === 401) throw Object.assign(new Error("Sua sessão expirou. Entre novamente."), { unauthorized: true });
      if (response.status === 400) throw new Error("Confira sua senha e tente novamente.");
      if (!response.ok) throw new Error("Não foi possível excluir a conta.");
      window.location.replace("/entrar");
    } catch (reason) {
      setFailure(reason, "Falha ao excluir a conta.", Boolean((reason as { unauthorized?: boolean })?.unauthorized));
    } finally { setBusy(false); }
  }

  return <main className={`app-shell ${styles.shell}`}>
    <header className={styles.topbar}>
      <EchoaBrand href="/" />
      <PixelButton href="/" variant="secondary"><ArrowLeft size={16} /> Início</PixelButton>
    </header>
    <div className={styles.content}>
      <PixelPanel className={styles.intro}>
        <PixelSectionHeader headingLevel="h1" eyebrow="SUA CONTA" title="Perfil e preferências"
          description="Atualize como a Echoa se dirige a você e gerencie seus dados."
          icon={<UserRound />} />
      </PixelPanel>

      {profile === null ? error
        ? <PixelErrorState title={needsLogin ? "Acesse seu perfil" : "Não foi possível carregar"} action={needsLogin
          ? <PixelButton href="/entrar">Entrar <ArrowRight size={16} /></PixelButton>
          : <PixelButton onClick={() => setLoadAttempt(attempt => attempt + 1)}>Tentar novamente <ArrowRight size={16} /></PixelButton>}>
          {error}
        </PixelErrorState>
        : loading ? <PixelLoadingState label="Carregando perfil…" /> : null
        : <>
          <PixelPanel className={styles.profilePanel}>
            <PixelSectionHeader title="Informações do perfil" eyebrow="PREFERÊNCIAS" icon={<UserRound />} />
            <form className={styles.profileForm} onSubmit={save}>
              <label htmlFor="profile-display-name">Nome de exibição
                <input id="profile-display-name" required maxLength={100} value={name} onChange={event => setName(event.target.value)} autoComplete="name" />
              </label>
              <label htmlFor="profile-ui-language">Idioma da interface
                <select id="profile-ui-language" value={language} onChange={event => setLanguage(event.target.value)}>
                  <option value="pt-BR">Português (Brasil)</option><option value="en-US">English (US)</option>
                </select>
              </label>
              <label htmlFor="profile-learning-language">Idioma de aprendizagem
                <input id="profile-learning-language" value={profile.learningLanguage.toUpperCase()} readOnly aria-describedby="learning-language-note" />
                <small id="learning-language-note">O idioma de aprendizagem não pode ser alterado enquanto o catálogo disponível é inglês.</small>
              </label>
              {error && errorLocation === "profile" && <p className={styles.errorMessage} role="alert">{error}{needsLogin && <> <Link href="/entrar">Entrar</Link></>}</p>}
              {notice && <p className={styles.successMessage} role="status"><Check size={15} />{notice}</p>}
              <div className={styles.profileActions}>
                <PixelButton type="submit" disabled={busy || !name.trim()}>{busy ? "Salvando…" : "Salvar preferências"} <Check size={16} /></PixelButton>
                <button className={styles.textAction} type="button" disabled={busy} onClick={() => void downloadDataExport()}><Download size={15} /> Baixar uma cópia dos meus dados</button>
                <button className={styles.secondaryAction} type="button" disabled={busy} onClick={() => void logout()}><LogOut size={15} /> Sair da conta</button>
              </div>
            </form>
          </PixelPanel>

          <PixelPanel className={styles.deletePanel}>
            <PixelSectionHeader title="Excluir conta e dados" eyebrow="CONTROLE DOS SEUS DADOS" icon={<ShieldAlert />}
              action={<PixelBadge tone="warning">AÇÃO PERMANENTE</PixelBadge>} />
            <p className={styles.deleteDescription}>A exclusão remove permanentemente seu perfil, histórico de aprendizagem, vocabulário e progresso de jogo.</p>
            <form className={styles.deleteForm} onSubmit={deleteAccount}>
              <label htmlFor="delete-password">Confirme sua senha
                <input id="delete-password" type="password" required autoComplete="current-password" value={deletePassword} onChange={event => setDeletePassword(event.target.value)} />
              </label>
              <label className={styles.deleteConfirm}>
                <input type="checkbox" checked={deleteConfirmed} onChange={event => setDeleteConfirmed(event.target.checked)} />
                <span>Entendo que esta ação é permanente.</span>
              </label>
              <button className={styles.deleteButton} type="submit" disabled={busy || !deletePassword || !deleteConfirmed}>
                {busy ? "Processando…" : "Excluir permanentemente"}
              </button>
              {error && errorLocation === "delete" && <p className={styles.errorMessage} role="alert">{error}{needsLogin && <> <Link href="/entrar">Entrar</Link></>}</p>}
            </form>
          </PixelPanel>
        </>}
    </div>
  </main>;
}
