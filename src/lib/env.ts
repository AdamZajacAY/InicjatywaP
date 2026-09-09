/**
 * Runtime environment variable validation.
 * Fails fast at startup so deployment errors surface immediately.
 * Import this at the top of src/lib/auth.ts and src/lib/prisma.ts.
 */

// Render udostępnia publiczny adres usługi w RENDER_EXTERNAL_URL. Używamy go
// jako domyślnego AUTH_URL, żeby pierwsze wdrożenie nie wymagało ręcznego
// wpisania adresu, którego jeszcze nie znamy (usługa dostaje go dopiero przy
// tworzeniu). Ustawienie musi nastąpić PRZED wywołaniem NextAuth() — moduł ten
// jest importowany przez lib/prisma.ts, więc wykonuje się odpowiednio wcześnie.
if (!process.env.AUTH_URL && process.env.RENDER_EXTERNAL_URL) {
  process.env.AUTH_URL = process.env.RENDER_EXTERNAL_URL;
}

type EnvSpec = {
  key: string;
  required: boolean;
  minLength?: number;
  description: string;
};

const ENV_SPEC: EnvSpec[] = [
  {
    key: "DATABASE_URL",
    required: true,
    description: "PostgreSQL connection string (Render Postgres / dowolny Postgres)",
  },
  {
    key: "AUTH_SECRET",
    required: true,
    minLength: 32,
    description: "NextAuth JWT secret — generate: openssl rand -base64 32",
  },
  {
    key: "AUTH_URL",
    required: process.env.NODE_ENV === "production",
    description: "Base URL of the application (w produkcji; na Render uzupełniany z RENDER_EXTERNAL_URL)",
  },
  {
    key: "CRON_SECRET",
    required: false,
    minLength: 16,
    description: "Secret for /api/gdpr/cleanup cron endpoint",
  },
];

let validated = false;

export function validateEnv(): void {
  if (validated) return;
  validated = true;

  const errors: string[] = [];

  for (const spec of ENV_SPEC) {
    const value = process.env[spec.key];

    if (spec.required && !value) {
      errors.push(`Missing required env var: ${spec.key} — ${spec.description}`);
      continue;
    }

    if (value && spec.minLength && value.length < spec.minLength) {
      errors.push(
        `Env var ${spec.key} is too short (${value.length} chars, minimum ${spec.minLength}) — ${spec.description}`
      );
    }
  }

  if (errors.length > 0) {
    console.error("\n[env] ❌ Environment validation failed:\n" + errors.map((e) => `  • ${e}`).join("\n") + "\n");
    throw new Error(`[env] ${errors.length} environment variable(s) are invalid. Check the logs above.`);
  }
}

// Auto-validate on module load (server-side only)
if (typeof window === "undefined") {
  validateEnv();
}
