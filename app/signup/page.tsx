"use client";

import { FormEvent, Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import useSWR from "swr";
import { Eye, EyeOff, LoaderCircle, MailCheck } from "lucide-react";

const fetcher = async (url: string) => { const response = await fetch(url); return response.json(); };
function SignupForm() {
  const params = useSearchParams(); const token = params?.get("invite") ?? "";
  const { data: invitation, isLoading: checking } = useSWR(token ? `/api/invitation?token=${encodeURIComponent(token)}` : null, fetcher);
  const [form, setForm] = useState({ name: "", password: "", confirmPassword: "" });
  const [error, setError] = useState(""); const [loading, setLoading] = useState(false); const [showPassword, setShowPassword] = useState(false); const [showConfirm, setShowConfirm] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (form.password !== form.confirmPassword) { setError("Les deux mots de passe ne correspondent pas."); return; }
    if (!invitation?.valid) { setError("Cette invitation n’est plus valide."); return; }
    setLoading(true);
    try {
      const response = await fetch("/api/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, email: invitation.email, inviteToken: token }) });
      const result = await response.json();
      if (!response.ok) { setError(result.error ?? "Impossible de créer le compte."); setLoading(false); return; }
      window.location.href = `/signup/check-email?sent=${result.emailSent ? "1" : "0"}`;
    } catch { setError("Une erreur réseau est survenue. Réessayez."); setLoading(false); }
  }
  const input = "mt-2 w-full rounded-xl border border-[#d4e5dd] px-4 py-3 outline-none focus:ring-2 focus:ring-[#8bc6a9]";
  if (checking) return <main className="flex min-h-screen items-center justify-center bg-[#f7faf8] text-[#153b32]">Vérification de l’invitation…</main>;
  if (!token || !invitation?.valid) return <main className="flex min-h-screen items-center justify-center bg-[#f7faf8] px-5 text-center text-[#153b32]"><section className="max-w-md rounded-3xl border border-[#dcebe4] bg-white p-8 shadow-xl"><MailCheck className="mx-auto size-10 text-[#006a4e]"/><h1 className="mt-4 font-serif text-3xl font-bold">{token ? "Invitation invalide ou expirée" : "Inscription sur invitation"}</h1><p className="mt-3 leading-6 text-[#6b8179]">{token ? "Les invitations expirent après 24 heures. Demandez à l’administrateur de vous en envoyer une nouvelle." : "Pour créer un compte, demandez un lien d’invitation à l’administrateur ASSAR. Le lien sera valable pendant 24 heures."}</p><a href="/login" className="mt-6 inline-flex rounded-xl bg-[#006a4e] px-5 py-3 font-bold text-white">Aller à la connexion</a></section></main>;
  return <main className="flex min-h-screen items-center justify-center bg-[#f7faf8] px-5 py-12 text-[#153b32]"><form onSubmit={submit} className="w-full max-w-md rounded-3xl border border-[#dcebe4] bg-white p-7 shadow-xl shadow-[#164f3b]/10"><div className="text-center"><a href="/" aria-label="Retour à l’accueil"><img src="/assar-logo.png" alt="Logo ASSAR" className="mx-auto size-20 object-contain" /></a><p className="mt-3 text-xs font-bold uppercase tracking-[.18em] text-[#008263]">Invitation acceptée</p><h1 className="mt-2 font-serif text-3xl font-bold">Créer votre compte</h1><p className="mt-2 text-sm text-[#6b8179]">Après vérification de votre adresse, les vidéos ASSAR seront accessibles.</p></div><div className="mt-7 flex flex-col gap-4"><label className="text-sm font-semibold">Nom complet<input required minLength={2} maxLength={100} autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={input} /></label><label className="text-sm font-semibold">Email invité<input readOnly type="email" value={invitation.email} className={`${input} bg-[#f7faf8]`} /></label><label className="text-sm font-semibold">Mot de passe<div className="relative"><input required minLength={10} maxLength={128} autoComplete="new-password" type={showPassword ? "text" : "password"} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={`${input} pr-12`} /><button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#006a4e]" aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}>{showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</button></div></label><label className="text-sm font-semibold">Confirmer le mot de passe<div className="relative"><input required minLength={10} maxLength={128} autoComplete="new-password" type={showConfirm ? "text" : "password"} value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} className={`${input} pr-12`} /><button type="button" onClick={() => setShowConfirm(!showConfirm)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#006a4e]" aria-label={showConfirm ? "Masquer la confirmation" : "Afficher la confirmation"}>{showConfirm ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</button></div></label>{error && <p role="alert" className="rounded-xl bg-[#fff1ef] p-3 text-sm font-semibold text-[#a33d32]">{error}</p>}<button disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#006a4e] px-4 py-3.5 font-bold text-white disabled:opacity-60">{loading && <LoaderCircle className="size-4 animate-spin" />}{loading ? "Création du compte…" : "Créer mon compte"}</button></div><p className="mt-5 text-center text-sm text-[#6b8179]">Déjà inscrit ? <a className="font-bold text-[#006a4e]" href="/login">Se connecter</a></p></form></main>;
}
export default function SignupPage() { return <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#f7faf8]">Chargement…</main>}><SignupForm /></Suspense>; }
