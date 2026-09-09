"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const result = await signIn("credentials", { email, password, redirect: false });
    setLoading(false);
    if (result?.error) setError("Nieprawidłowy adres e-mail lub hasło.");
    else router.push("/dashboard");
  }

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      background: "var(--bg)",
    }}>
      {/* Left panel */}
      <div style={{
        width: "340px",
        minWidth: "340px",
        background: "var(--sidebar-bg)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "40px 36px",
      }}>
        <div>
          <p style={{ fontSize: "11px", letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--sidebar-muted)", marginBottom: "3px" }}>inicjatywa</p>
          <p style={{ fontSize: "14px", letterSpacing: "0.03em", color: "var(--sidebar-text)", fontWeight: 300 }}>projektowa</p>
        </div>
        <div>
          <p style={{ fontSize: "13px", color: "var(--sidebar-muted)", lineHeight: 1.6, maxWidth: "220px" }}>
            System zarządzania projektami i sprzedażą biura architektonicznego.
          </p>
          <p style={{ fontSize: "11px", color: "var(--sidebar-muted)", marginTop: "20px", opacity: 0.5 }}>
            ul. Stępińska 22/30 · Warszawa
          </p>
        </div>
      </div>

      {/* Right — form */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "40px" }}>
        <div style={{ width: "100%", maxWidth: "340px" }}>
          <h1 style={{ fontSize: "22px", fontWeight: 600, color: "var(--text-1)", marginBottom: "6px", letterSpacing: "-0.02em" }}>
            Zaloguj się
          </h1>
          <p style={{ fontSize: "13px", color: "var(--text-3)", marginBottom: "32px" }}>
            Dostęp wyłącznie dla pracowników pracowni.
          </p>

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div>
              <label style={{ fontSize: "11px", fontWeight: 500, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--text-3)", display: "block", marginBottom: "6px" }}>
                E-mail
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="jan@inicjatywaprojektowa.pl"
                className="ip-input"
                style={{ fontSize: "14px" }}
              />
            </div>

            <div>
              <label style={{ fontSize: "11px", fontWeight: 500, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--text-3)", display: "block", marginBottom: "6px" }}>
                Hasło
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="ip-input"
                style={{ fontSize: "14px" }}
              />
            </div>

            {error && (
              <div style={{
                fontSize: "12px",
                color: "var(--s-blocked-fg)",
                background: "var(--s-blocked)",
                border: "1px solid rgba(220,38,38,0.15)",
                borderRadius: "var(--radius-sm)",
                padding: "8px 10px",
              }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="ip-btn-primary"
              style={{ marginTop: "4px", fontSize: "14px", padding: "10px", width: "100%" }}
            >
              {loading ? (
                <span style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                  <span style={{ width: "14px", height: "14px", border: "2px solid rgba(255,255,255,0.3)", borderTopColor: "white", borderRadius: "50%", display: "inline-block", animation: "spin 0.8s linear infinite" }} />
                  Logowanie…
                </span>
              ) : "Zaloguj się"}
            </button>
          </form>
        </div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
