"use client";

import { useEffect } from "react";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[Dashboard Error]", error);
  }, [error]);

  return (
    <div className="p-8 max-w-lg">
      <div className="ip-surface p-6 space-y-4">
        <div>
          <p className="ip-label mb-1">Błąd</p>
          <h1 className="text-lg font-medium" style={{ color: "var(--text-1)" }}>
            Coś poszło nie tak
          </h1>
          <p className="text-sm mt-2" style={{ color: "var(--text-3)" }}>
            {error.message || "Wystąpił nieoczekiwany błąd. Spróbuj odświeżyć stronę."}
          </p>
          {error.digest && (
            <p className="text-xs mt-1 font-mono" style={{ color: "var(--text-3)" }}>
              ID: {error.digest}
            </p>
          )}
        </div>
        <div className="flex gap-3">
          <button onClick={reset} className="ip-btn-primary text-sm">
            Spróbuj ponownie
          </button>
          <a href="/dashboard" className="ip-btn-ghost text-sm">
            Wróć do dashboardu
          </a>
        </div>
      </div>
    </div>
  );
}
