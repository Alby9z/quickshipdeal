"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { Loader2, ShieldCheck, ShieldOff } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";

type Step =
  | { kind: "idle" }
  | { kind: "scan"; uri: string; secret: string; qr: string; backupCodes: string[] }
  | { kind: "done"; backupCodes: string[] };

function secretFromUri(uri: string) {
  try {
    return new URL(uri).searchParams.get("secret") ?? "";
  } catch {
    return "";
  }
}

function BackupCodes({ codes }: { codes: string[] }) {
  return (
    <div className="space-y-3">
      <Alert tone="warning" title="Conservez ces codes de secours">
        Chaque code permet une connexion si vous n&apos;avez plus accès à votre application. Ils ne seront plus affichés.
      </Alert>
      <ul className="grid grid-cols-2 gap-2 rounded-xl bg-surface p-4 font-mono text-sm sm:grid-cols-5" data-testid="backup-codes">
        {codes.map((c) => <li key={c}>{c}</li>)}
      </ul>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          const blob = new Blob([`Codes de secours QuickShipDeals\n\n${codes.join("\n")}\n`], { type: "text/plain" });
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = "quickshipdeals-codes-de-secours.txt";
          a.click();
          URL.revokeObjectURL(a.href);
        }}
      >
        Télécharger les codes
      </Button>
    </div>
  );
}

/** Activation / désactivation de la double authentification (TOTP 6 chiffres + codes de secours). */
export function TwoFactorSection({ enabled, required }: { enabled: boolean; required?: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [newCodes, setNewCodes] = useState<string[] | null>(null);

  if (step.kind === "done")
    return (
      <div className="space-y-4">
        <Alert tone="success" title="Double authentification activée">Votre compte demandera désormais un code à 6 chiffres à chaque nouvelle connexion.</Alert>
        <BackupCodes codes={step.backupCodes} />
        <Button type="button" onClick={() => { setStep({ kind: "idle" }); router.refresh(); }}>J&apos;ai conservé mes codes</Button>
      </div>
    );

  if (step.kind === "scan")
    return (
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const code = String(new FormData(e.currentTarget).get("code") ?? "").replace(/\s+/g, "");
          setLoading(true);
          setError(null);
          const { error } = await authClient.twoFactor.verifyTotp({ code });
          setLoading(false);
          if (error) return setError(error.status === 429 ? "Trop de tentatives. Patientez une minute." : "Code incorrect. Vérifiez l'heure de votre téléphone et réessayez.");
          setStep({ kind: "done", backupCodes: step.backupCodes });
        }}
      >
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>Ouvrez une application d&apos;authentification (Google Authenticator, Microsoft Authenticator, Authy, 1Password…).</li>
          <li>Scannez le QR code ou saisissez la clé manuellement.</li>
          <li>Entrez le code à 6 chiffres affiché pour confirmer.</li>
        </ol>
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={step.qr} alt="QR code à scanner avec votre application d'authentification" width={180} height={180} className="rounded-xl border border-line bg-white p-2" />
          <div className="min-w-0 text-sm">
            <p className="font-semibold">Clé manuelle</p>
            <p className="break-all font-mono text-xs" data-testid="totp-secret">{step.secret}</p>
          </div>
        </div>
        <Field label="Code à 6 chiffres" htmlFor="totp-code">
          <Input id="totp-code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required />
        </Field>
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={loading}>{loading && <Loader2 className="animate-spin" />}Confirmer l&apos;activation</Button>
          <Button type="button" variant="outline" onClick={() => setStep({ kind: "idle" })}>Annuler</Button>
        </div>
      </form>
    );

  if (enabled)
    return (
      <div className="space-y-5">
        <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700"><ShieldCheck className="size-5" /> Double authentification active</p>
        {newCodes && <BackupCodes codes={newCodes} />}
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fd = new FormData(form);
            const password = String(fd.get("password"));
            const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
            setLoading(true);
            setError(null);
            if (action === "codes") {
              const { data, error } = await authClient.twoFactor.generateBackupCodes({ password });
              setLoading(false);
              if (error) return setError(error.status === 429 ? "Trop de tentatives." : "Mot de passe incorrect.");
              setNewCodes(data?.backupCodes ?? []);
              form.reset();
              return;
            }
            const { error } = await authClient.twoFactor.disable({ password });
            setLoading(false);
            if (error) return setError(error.status === 429 ? "Trop de tentatives." : "Mot de passe incorrect.");
            // Par sécurité, la session en cours est fermée à la désactivation : reconnexion demandée.
            router.push("/connexion?next=/compte/profil");
            router.refresh();
          }}
        >
          <Field label="Mot de passe actuel" htmlFor="tf-pass" hint="Requis pour régénérer les codes de secours ou désactiver la 2FA.">
            <Input id="tf-pass" name="password" type="password" autoComplete="current-password" required />
          </Field>
          {error && <Alert tone="error">{error}</Alert>}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" name="action" value="codes" variant="outline" disabled={loading}>Générer de nouveaux codes de secours</Button>
            {!required && <Button type="submit" name="action" value="disable" variant="danger" disabled={loading}><ShieldOff className="size-4" />Désactiver la 2FA</Button>}
          </div>
          {required && <p className="text-xs text-muted">La 2FA est obligatoire pour les comptes de l&apos;équipe : elle ne peut pas être désactivée ici.</p>}
        </form>
      </div>
    );

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const password = String(new FormData(e.currentTarget).get("password"));
        setLoading(true);
        setError(null);
        const { data, error } = await authClient.twoFactor.enable({ password, issuer: "QuickShipDeals", method: "totp" });
        if (error || !data || !("totpURI" in data)) {
          setLoading(false);
          return setError(error?.status === 429 ? "Trop de tentatives." : "Mot de passe incorrect.");
        }
        const qr = await QRCode.toDataURL(data.totpURI, { margin: 1, width: 360 });
        setLoading(false);
        setStep({ kind: "scan", uri: data.totpURI, secret: secretFromUri(data.totpURI), qr, backupCodes: data.backupCodes });
      }}
    >
      <p className="text-sm text-muted">
        Protégez votre compte avec un code à 6 chiffres généré par une application d&apos;authentification, en plus de votre mot de passe.
        Facultatif pour les clients, recommandé.
      </p>
      <Field label="Mot de passe actuel" htmlFor="tf-pass"><Input id="tf-pass" name="password" type="password" autoComplete="current-password" required /></Field>
      {error && <Alert tone="error">{error}</Alert>}
      <Button type="submit" disabled={loading}>{loading && <Loader2 className="animate-spin" />}Activer la double authentification</Button>
    </form>
  );
}
