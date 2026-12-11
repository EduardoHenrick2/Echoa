"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, UserRound } from "lucide-react";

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
  const [busy, setBusy] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmed, setDeleteConfirmed] = useState(false);

  useEffect(() => {
    let active = true;
    void fetch("/api/echoa/me", { cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error(response.status === 401 ? "Entre na sua conta para editar o perfil." : "Não foi possível carregar o perfil.");
      const data = await response.json() as Profile;
      if (active) { setProfile(data); setName(data.displayName); setLanguage(data.preferredUiLanguage); }
    }).catch(reason => { if (active) setError(reason instanceof Error ? reason.message : "Falha ao carregar."); });
    return () => { active = false; };
  }, []);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const token = await csrfToken();
      const response = await fetch("/api/echoa/me", {
        method: "PATCH", headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": token },
        body: JSON.stringify({ displayName: name, preferredUiLanguage: language }),
      });
      if (!response.ok) throw new Error(response.status === 401 ? "Sua sessão expirou. Entre novamente." : "Não foi possível salvar. Confira os campos e tente de novo.");
      const data = await response.json() as Profile;
      setProfile(data); setName(data.displayName); setLanguage(data.preferredUiLanguage); setNotice("Preferências salvas.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Falha ao salvar."); }
    finally { setBusy(false); }
  }

  async function logout() {
    setError(""); setNotice(""); setBusy(true);
    try {
      const token = await csrfToken();
      const response = await fetch("/api/echoa/auth/logout", { method: "POST", headers: { "X-CSRF-TOKEN": token } });
      if (!response.ok) throw new Error("Não foi possível encerrar a sessão. Tente novamente.");
      window.location.replace("/entrar");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Falha ao sair."); }
    finally { setBusy(false); }
  }

  async function downloadDataExport() {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/echoa/me/export", { cache: "no-store" });
      if (!response.ok) throw new Error(response.status === 401 ? "Sua sessão expirou. Entre novamente." : "Não foi possível preparar a cópia dos dados.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "echoa-data-export.json";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("Sua cópia de dados foi baixada.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Falha ao exportar os dados."); }
    finally { setBusy(false); }
  }

  async function deleteAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const token = await csrfToken();
      const response = await fetch("/api/echoa/me", {
        method: "DELETE", headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": token },
        body: JSON.stringify({ password: deletePassword }),
      });
      if (!response.ok) throw new Error(response.status === 401 ? "Sua sessão expirou. Entre novamente." : response.status === 400 ? "Confira sua senha e tente novamente." : "Não foi possível excluir a conta.");
      window.location.replace("/entrar");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Falha ao excluir a conta."); }
    finally { setBusy(false); }
  }

  return <main className="lesson-shell"><div className="lesson-content profile-content">
    <Link href="/" className="profile-back"><ArrowLeft size={16}/> Voltar ao início</Link>
    <header className="vocabulary-heading"><div><span className="eyebrow"><span className="eyebrow-dot"/> SUA CONTA</span><h1>Perfil e preferências</h1><p>Atualize como a Echoa se dirige a você.</p></div></header>
    <section className="panel profile-panel"><div className="panel-title"><span className="title-icon cyan"><UserRound size={20}/></span><h2>Informações do perfil</h2></div>
      {profile ? <form className="profile-form" onSubmit={save}>
        <label>Nome de exibição<input required maxLength={100} value={name} onChange={event => setName(event.target.value)} autoComplete="name"/></label>
        <label>Idioma da interface<select value={language} onChange={event => setLanguage(event.target.value)}><option value="pt-BR">Português (Brasil)</option><option value="en-US">English (US)</option></select></label>
        <label>Idioma de aprendizagem<input value={profile.learningLanguage.toUpperCase()} readOnly aria-describedby="learning-language-note"/><small id="learning-language-note">O idioma de aprendizagem não pode ser alterado enquanto o catálogo disponível é inglês.</small></label>
        {error && <p className="profile-error" role="alert">{error}</p>}{notice && <p className="profile-success" role="status"><Check size={15}/>{notice}</p>}
        <button className="primary-button" type="submit" disabled={busy || !name.trim()}>{busy ? "Salvando…" : "Salvar preferências"}</button>
        <button className="profile-export" type="button" disabled={busy} onClick={() => void downloadDataExport()}>Baixar uma cópia dos meus dados</button>
        <button className="profile-logout" type="button" disabled={busy} onClick={logout}>Sair da conta</button>
      </form> : <p className="lesson-loading" role={error ? "alert" : "status"}>{error || "Carregando perfil…"}</p>}
    </section>
    {profile && <section className="panel privacy-delete-panel"><div className="panel-title"><h2>Excluir conta e dados</h2></div><p>A exclusão remove permanentemente seu perfil, histórico de aprendizagem, vocabulário e progresso de jogo.</p><form className="profile-form" onSubmit={deleteAccount}><label>Confirme sua senha<input type="password" required autoComplete="current-password" value={deletePassword} onChange={event => setDeletePassword(event.target.value)}/></label><label className="delete-confirm-label"><input type="checkbox" checked={deleteConfirmed} onChange={event => setDeleteConfirmed(event.target.checked)}/> Entendo que esta ação é permanente.</label><button className="delete-account-button" type="submit" disabled={busy || !deletePassword || !deleteConfirmed}>{busy ? "Processando…" : "Excluir permanentemente"}</button></form></section>}
  </div></main>;
}
