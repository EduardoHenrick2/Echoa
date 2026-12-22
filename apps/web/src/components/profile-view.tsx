"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Download, LogOut, ShieldAlert, UserRound } from "lucide-react";
import { EchoaBrand } from "@/components/echoa-brand";
import { PixelBadge, PixelButton, PixelErrorState, PixelLoadingState, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
import { useUiLanguage, useUiText } from "@/lib/ui-language-provider";
import type { UiDictionary } from "@/lib/ui-language";
import styles from "./profile-view.module.css";

const ENGLISH: UiDictionary = {
  "Não foi possível preparar a atualização.": "Could not prepare the update.", "Entre na sua conta para editar o perfil.": "Sign in to edit your profile.",
  "Não foi possível carregar o perfil.": "Could not load your profile.", "Falha ao carregar o perfil.": "Could not load your profile.",
  "Sua sessão expirou. Entre novamente.": "Your session expired. Please sign in again.", "Não foi possível salvar. Confira os campos e tente de novo.": "Could not save your changes. Check the fields and try again.",
  "Preferências salvas.": "Preferences saved.", "Falha ao salvar.": "Could not save your changes.", "Não foi possível encerrar a sessão. Tente novamente.": "Could not sign out. Please try again.",
  "Falha ao sair.": "Could not sign out.", "Não foi possível preparar a cópia dos dados.": "Could not prepare your data copy.", "Sua cópia de dados foi baixada.": "Your data copy has been downloaded.",
  "Falha ao exportar os dados.": "Could not export your data.", "Confira sua senha e tente novamente.": "Check your password and try again.", "Não foi possível excluir a conta.": "Could not delete your account.",
  "Falha ao excluir a conta.": "Could not delete your account.", "Acesse seu perfil": "Sign in to view your profile", "Não foi possível carregar": "Could not load",
  "Tentar novamente": "Try again", "Carregando perfil…": "Loading profile…", "Entrar": "Sign in", "Início": "Home", "SUA CONTA": "YOUR ACCOUNT",
  "Perfil e preferências": "Profile and preferences", "Atualize como a Echoa se dirige a você e gerencie seus dados.": "Update how Echoa addresses you and manage your data.",
  "Informações do perfil": "Profile information", "PREFERÊNCIAS": "PREFERENCES", "Nome de exibição": "Display name", "Idioma da interface": "Interface language",
  "Idioma de aprendizagem": "Learning language", "O idioma de aprendizagem não pode ser alterado enquanto o catálogo disponível é inglês.": "The learning language cannot be changed while the available catalog is English.",
  "Salvar preferências": "Save preferences", "Salvando…": "Saving…", "Baixar uma cópia dos meus dados": "Download a copy of my data", "Sair da conta": "Sign out",
  "Excluir conta e dados": "Delete account and data", "CONTROLE DOS SEUS DADOS": "YOUR DATA CONTROL", "AÇÃO PERMANENTE": "PERMANENT ACTION",
  "A exclusão remove permanentemente seu perfil, histórico de aprendizagem, vocabulário e progresso de jogo.": "Deletion permanently removes your profile, learning history, vocabulary, and game progress.",
  "Confirme sua senha": "Confirm your password", "Entendo que esta ação é permanente.": "I understand this action is permanent.", "Processando…": "Processing…", "Excluir permanentemente": "Delete permanently",
  "INTEGRAÇÃO": "INTEGRATION", "Seus níveis, XP, sequência, conquistas, atividades e vocabulário vão para o Rastro a cada atividade concluída.": "Your levels, XP, streak, achievements, activities, and vocabulary go to Rastro after each completed activity.",
  "Enviar ao Rastro agora": "Send to Rastro now", "Enviando…": "Sending…", "Progresso enviado ao Rastro.": "Progress sent to Rastro.", "O Rastro não recebeu o progresso. Tente novamente mais tarde.": "Rastro did not receive your progress. Try again later.",
  "O endereço e o segredo do Rastro ainda não foram configurados no servidor.": "The Rastro address and secret are not configured on the server yet.",
};

type Profile = { displayName: string; preferredUiLanguage: string; learningLanguage: string };

async function csrfToken() {
  const response = await fetch("/api/echoa/auth/csrf", { cache: "no-store" });
  if (!response.ok) throw new Error("Não foi possível preparar a atualização.");
  return (await response.json() as { requestToken: string }).requestToken;
}

export default function ProfileView() {
  const { setLanguage: setUiLanguage } = useUiLanguage();
  const t = useUiText(ENGLISH);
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
      setUiLanguage(data.preferredUiLanguage);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Falha ao carregar o perfil.");
    } finally {
      setLoading(false);
    }
  }, [setUiLanguage]);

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
      setProfile(data); setName(data.displayName); setLanguage(data.preferredUiLanguage); setUiLanguage(data.preferredUiLanguage); setNotice("Preferências salvas.");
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
      setUiLanguage("pt-BR");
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
      <PixelButton href="/" variant="secondary"><ArrowLeft size={16} /> {t("Início")}</PixelButton>
    </header>
    <div className={styles.content}>
      <PixelPanel className={styles.intro}>
        <PixelSectionHeader headingLevel="h1" eyebrow={t("SUA CONTA")} title={t("Perfil e preferências")}
          description={t("Atualize como a Echoa se dirige a você e gerencie seus dados.")}
          icon={<UserRound />} />
      </PixelPanel>

      {profile === null ? error
        ? <PixelErrorState title={t(needsLogin ? "Acesse seu perfil" : "Não foi possível carregar")} action={needsLogin
          ? <PixelButton href="/entrar">{t("Entrar")} <ArrowRight size={16} /></PixelButton>
          : <PixelButton onClick={() => setLoadAttempt(attempt => attempt + 1)}>{t("Tentar novamente")} <ArrowRight size={16} /></PixelButton>}>
          {t(error)}
        </PixelErrorState>
        : loading ? <PixelLoadingState label={t("Carregando perfil…")} /> : null
        : <>
          <PixelPanel className={styles.profilePanel}>
            <PixelSectionHeader title={t("Informações do perfil")} eyebrow={t("PREFERÊNCIAS")} icon={<UserRound />} />
            <form className={styles.profileForm} onSubmit={save}>
              <label htmlFor="profile-display-name">{t("Nome de exibição")}
                <input id="profile-display-name" required maxLength={100} value={name} onChange={event => setName(event.target.value)} autoComplete="name" />
              </label>
              <label htmlFor="profile-ui-language">{t("Idioma da interface")}
                <select id="profile-ui-language" value={language} onChange={event => setLanguage(event.target.value)}>
                  <option value="pt-BR">Português (Brasil)</option><option value="en-US">English (US)</option>
                </select>
              </label>
              <label htmlFor="profile-learning-language">{t("Idioma de aprendizagem")}
                <input id="profile-learning-language" value={profile.learningLanguage.toUpperCase()} readOnly aria-describedby="learning-language-note" />
                <small id="learning-language-note">{t("O idioma de aprendizagem não pode ser alterado enquanto o catálogo disponível é inglês.")}</small>
              </label>
              {error && errorLocation === "profile" && <p className={styles.errorMessage} role="alert">{t(error)}{needsLogin && <> <Link href="/entrar">{t("Entrar")}</Link></>}</p>}
              {notice && <p className={styles.successMessage} role="status"><Check size={15} />{t(notice)}</p>}
              <div className={styles.profileActions}>
                <PixelButton type="submit" disabled={busy || !name.trim()}>{busy ? t("Salvando…") : t("Salvar preferências")} <Check size={16} /></PixelButton>
                <button className={styles.textAction} type="button" disabled={busy} onClick={() => void downloadDataExport()}><Download size={15} /> {t("Baixar uma cópia dos meus dados")}</button>
                <button className={styles.secondaryAction} type="button" disabled={busy} onClick={() => void logout()}><LogOut size={15} /> {t("Sair da conta")}</button>
              </div>
            </form>
          </PixelPanel>

          <RastroPanel />

          <PixelPanel className={styles.deletePanel}>
            <PixelSectionHeader title={t("Excluir conta e dados")} eyebrow={t("CONTROLE DOS SEUS DADOS")} icon={<ShieldAlert />}
              action={<PixelBadge tone="warning">{t("AÇÃO PERMANENTE")}</PixelBadge>} />
            <p className={styles.deleteDescription}>{t("A exclusão remove permanentemente seu perfil, histórico de aprendizagem, vocabulário e progresso de jogo.")}</p>
            <form className={styles.deleteForm} onSubmit={deleteAccount}>
              <label htmlFor="delete-password">{t("Confirme sua senha")}
                <input id="delete-password" type="password" required autoComplete="current-password" value={deletePassword} onChange={event => setDeletePassword(event.target.value)} />
              </label>
              <label className={styles.deleteConfirm}>
                <input type="checkbox" checked={deleteConfirmed} onChange={event => setDeleteConfirmed(event.target.checked)} />
                <span>{t("Entendo que esta ação é permanente.")}</span>
              </label>
              <button className={styles.deleteButton} type="submit" disabled={busy || !deletePassword || !deleteConfirmed}>
                {busy ? t("Processando…") : t("Excluir permanentemente")}
              </button>
              {error && errorLocation === "delete" && <p className={styles.errorMessage} role="alert">{t(error)}{needsLogin && <> <Link href="/entrar">{t("Entrar")}</Link></>}</p>}
            </form>
          </PixelPanel>
        </>}
    </div>
  </main>;
}

/** Shown only to the configured owner: the API answers 404 to every other account. */
function RastroPanel() {
  const t = useUiText(ENGLISH);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let active = true;
    void fetch("/api/echoa/rastro/status", { cache: "no-store" }).then(async response => {
      if (!response.ok) return;
      const status = await response.json() as { configured?: boolean };
      if (active && typeof status.configured === "boolean") setConfigured(status.configured);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  async function send() {
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/echoa/rastro/sync", { method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": await csrfToken() }, body: "{}" });
      setNotice(response.ok ? "Progresso enviado ao Rastro." : "O Rastro não recebeu o progresso. Tente novamente mais tarde.");
    } catch { setNotice("O Rastro não recebeu o progresso. Tente novamente mais tarde."); }
    setBusy(false);
  }

  if (configured === null) return null;
  return <PixelPanel className={styles.profilePanel}>
    <PixelSectionHeader title="Rastro de Carreira" eyebrow={t("INTEGRAÇÃO")} icon={<ArrowRight />} />
    <p className={styles.deleteDescription}>{t(configured
      ? "Seus níveis, XP, sequência, conquistas, atividades e vocabulário vão para o Rastro a cada atividade concluída."
      : "O endereço e o segredo do Rastro ainda não foram configurados no servidor.")}</p>
    {configured && <PixelButton disabled={busy} onClick={() => void send()}>{t(busy ? "Enviando…" : "Enviar ao Rastro agora")}</PixelButton>}
    {notice && <p role="status">{t(notice)}</p>}
  </PixelPanel>;
}
