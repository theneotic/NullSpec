"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";

export function AdminLoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (authError) { setError(authError.message); return; }
    router.replace("/admin");
    router.refresh();
  }

  return <form onSubmit={submit} style={{ display: "grid", gap: 12, marginTop: 20 }}>
    <label style={{ fontSize: 12, fontWeight: 700 }}>Email
      <input required type="email" value={email} onChange={e => setEmail(e.target.value)} style={{ display: "block", width: "100%", padding: 12, marginTop: 6, border: "1px solid #e8ebf0", borderRadius: 9 }} />
    </label>
    <label style={{ fontSize: 12, fontWeight: 700 }}>Password
      <input required type="password" value={password} onChange={e => setPassword(e.target.value)} style={{ display: "block", width: "100%", padding: 12, marginTop: 6, border: "1px solid #e8ebf0", borderRadius: 9 }} />
    </label>
    {error && <p style={{ color: "#b42318", fontSize: 12 }}>{error}</p>}
    <button className="primary-btn" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
  </form>;
}
