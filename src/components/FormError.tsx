/**
 * Wspólny komponent komunikatu błędu / ostrzeżenia / podpowiedzi w formularzach.
 * Używaj zamiast hardkodowania inline klas — zapewnia spójność w całej aplikacji.
 */

type Variant = "error" | "warning" | "info";

interface FormErrorProps {
  message: string | null | undefined;
  variant?: Variant;
  /** Opcjonalna podpowiedź co zrobić, żeby naprawić błąd */
  hint?: string;
}

const STYLES: Record<Variant, { bg: string; fg: string; icon: string }> = {
  error:   { bg: "var(--s-blocked)", fg: "var(--s-blocked-fg)", icon: "✕" },
  warning: { bg: "var(--s-verify)",  fg: "var(--s-verify-fg)",  icon: "!" },
  info:    { bg: "var(--surface-2)", fg: "var(--text-3)",        icon: "i" },
};

export default function FormError({ message, variant = "error", hint }: FormErrorProps) {
  if (!message) return null;
  const s = STYLES[variant];

  return (
    <div
      className="flex items-start gap-2.5 px-3 py-2.5 rounded-md text-sm"
      style={{ background: s.bg, color: s.fg }}
      role="alert"
    >
      <span className="shrink-0 font-bold text-xs mt-0.5 w-4 h-4 rounded-full flex items-center justify-center"
        style={{ background: s.fg, color: s.bg }}>
        {s.icon}
      </span>
      <div>
        <p className="leading-snug">{message}</p>
        {hint && <p className="text-xs mt-1 opacity-75">{hint}</p>}
      </div>
    </div>
  );
}

/** Inline label pod polem formularza — lżejszy wariant */
export function FieldHint({ message, error }: { message?: string; error?: string }) {
  if (error) {
    return <p className="text-xs mt-1" style={{ color: "var(--s-blocked-fg)" }}>{error}</p>;
  }
  if (message) {
    return <p className="text-xs mt-1" style={{ color: "var(--text-3)" }}>{message}</p>;
  }
  return null;
}
