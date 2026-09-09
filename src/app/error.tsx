"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log to monitoring service (Sentry, etc.) in production
    if (process.env.NODE_ENV === "production") {
      console.error("[GlobalError]", error.digest ?? error.message);
    } else {
      console.error("[GlobalError]", error);
    }
  }, [error]);

  return (
    <html lang="pl">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#0f172a", color: "#f1f5f9" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", padding: "2rem" }}>
          <div style={{ maxWidth: 480, textAlign: "center" }}>
            <p style={{ fontSize: "3rem", marginBottom: "1rem" }}>⚠</p>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 600, marginBottom: "0.5rem" }}>
              Wystąpił nieoczekiwany błąd
            </h1>
            <p style={{ color: "#94a3b8", marginBottom: "0.5rem" }}>
              Coś poszło nie tak po stronie aplikacji. Spróbuj odświeżyć stronę.
            </p>
            {/* Show digest only — never expose error message in production */}
            {error.digest && (
              <p style={{ fontFamily: "monospace", fontSize: "0.75rem", color: "#64748b", marginBottom: "1.5rem" }}>
                ID błędu: {error.digest}
              </p>
            )}
            <button
              onClick={reset}
              style={{
                background: "#3b82f6", color: "white", border: "none",
                padding: "0.5rem 1.5rem", borderRadius: "0.5rem",
                cursor: "pointer", fontSize: "0.875rem", fontWeight: 500,
              }}
            >
              Spróbuj ponownie
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
