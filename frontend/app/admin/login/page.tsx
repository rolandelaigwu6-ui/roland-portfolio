"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { studio, StudioError, type AuthState } from "../../../lib/admin-api";

export default function Login() {
  const router = useRouter();
  const [auth, setAuth] = useState<AuthState>();
  const [setup, setSetup] = useState<{ secret: string; uri: string }>();
  const [codes, setCodes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    studio<AuthState>("/auth/me").then(result => {
      if (!active) return;
      if (result.stage === "authenticated") router.replace("/admin/dashboard");
      else setAuth(result);
    }).catch(() => {});
    return () => { active = false; };
  }, [router]);

  async function act(operation: () => Promise<void>) {
    setError("");
    setBusy(true);
    try { await operation(); }
    catch (failure) {
      if (failure instanceof StudioError && failure.status === 401 && auth) {
        const current = await studio<AuthState>("/auth/me").catch(() => undefined);
        if (!current) { setAuth(undefined); setSetup(undefined); }
      }
      setError(failure instanceof Error ? failure.message : "Try again.");
    }
    finally { setBusy(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    await act(async () => {
      const endpoint = auth?.stage === "enroll" ? "/auth/mfa/confirm" :
        auth?.stage === "verify" ? "/auth/mfa/verify" : "/auth/login";
      const result = await studio<AuthState>(endpoint, { method: "POST", body: JSON.stringify(fields) }, auth?.csrf_token);
      setAuth(result);
      if (result.recovery_codes?.length) setCodes(result.recovery_codes);
      else if (result.stage === "authenticated") router.replace("/admin/dashboard");
    });
  }

  return <main className="studio-login">
    <div>
      <Link className="studio-brand" href="/">RE</Link><h1>Portfolio Studio</h1>
      {error && <p role="alert" className="studio-error">{error}</p>}
      {codes.length ? <>
        <h2>Save your recovery codes</h2><p>Store these securely. Each code can be used once.</p>
        <ul className="studio-codes">{codes.map(code => <li key={code}><code>{code}</code></li>)}</ul>
        <button type="button" onClick={() => router.replace("/admin/dashboard")}>Open Studio</button>
      </> : auth?.stage === "enroll" && !setup ? <>
        <p>Set up an authenticator before accessing the Studio.</p>
        <button disabled={busy} type="button" onClick={() => act(async () => {
          setSetup(await studio("/auth/mfa/setup", { method: "POST" }, auth.csrf_token));
        })}>Begin MFA setup</button>
      </> : <form onSubmit={submit}>
        {!auth && <><label>Email<input name="email" type="email" autoComplete="username" required /></label>
          <label>Password<input name="password" type="password" autoComplete="current-password" required maxLength={256} /></label></>}
        {setup && <div><p>Add a time-based account in your authenticator with this setup key.</p><code className="setup-key">{setup.secret}</code></div>}
        {auth && <label>{auth.stage === "enroll" ? "Authenticator code" : "Authenticator or recovery code"}<input name="code" autoComplete="one-time-code" required minLength={6} maxLength={40} /></label>}
        <button type="submit" disabled={busy}>{busy ? "Checking…" : auth ? "Verify" : "Sign in"}</button>
      </form>}
      <Link href="/">Return to portfolio</Link>
    </div>
  </main>;
}
