"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, LoaderCircle, MailCheck } from "lucide-react";

function VerifyEmailContent() {
  const params = useSearchParams(); const token = params?.get("token") ?? "";
  const [verified, setVerified] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  async function confirm() {
    setBusy(true); setError("");
    try { const response = await fetch("/api/verify-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) }); const result = await response.json(); if (!response.ok) setError(result.error ?? "Ce lien est invalide ou expiré."); else setVerified(true); }
    catch { setError("Impossible de confirmer votre adresse pour le moment. Réessayez."); }
    finally { setBusy(false); }
  }
  return <main className="flex min-h-screen items-center justify-center bg-[#f5faf7] px-6 py-12"><section className="w-full max-w-md rounded-3xl border border-[#d8e9df] bg-white p-8 text-center shadow-sm"><a href="/" className="text-sm font-bold text-[#006a4e]">ASSAR</a><div className="mt-8" aria-live="polite">{verified ? <CheckCircle2 className="mx-auto size-12 text-[#21734c]"/> : <MailCheck className="mx-auto size-12 text-[#006a4e]"/>}<p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-[#7a9387]">Vérification email</p><h1 className="mt-3 font-serif text-3xl font-bold text-[#15352b]">{verified ? "Email confirmé" : "Confirmez votre adresse"}</h1><p className="mt-4 leading-7 text-[#5e766b]">{verified ? "Votre adresse email est vérifiée. Vous pouvez maintenant vous connecter et accéder aux vidéos." : "Pour protéger votre compte contre les robots de messagerie, confirmez votre adresse ci-dessous. Ce lien à usage unique expire après 24 heures."}</p></div>{error && <p role="alert" className="mt-5 rounded-xl bg-[#fff1ef] p-3 text-sm font-semibold text-[#a33d32]">{error}</p>}<div className="mt-8 flex flex-col gap-3">{!verified && <button type="button" disabled={busy || !/^[a-f0-9]{64}$/.test(token)} onClick={() => void confirm()} className="flex items-center justify-center gap-2 rounded-full bg-[#006a4e] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{busy && <LoaderCircle className="size-4 animate-spin"/>}{busy ? "Confirmation…" : "Confirmer mon adresse email"}</button>}<a href="/login" className="rounded-full border border-[#cfe2d8] px-5 py-3 text-sm font-bold text-[#006a4e]">Se connecter</a></div></section></main>;
}
export default function VerifyEmailPage() { return <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#f5faf7]">Chargement…</main>}><VerifyEmailContent/></Suspense>; }
