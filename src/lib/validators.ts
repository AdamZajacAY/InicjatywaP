// ── Polish NIP validation ────────────────────────────────────────────────────

/** Strips spaces and dashes, returns clean 10-digit string or null */
export function normalizeNip(raw: string): string | null {
  const clean = raw.replace(/[\s\-]/g, "");
  if (!/^\d{10}$/.test(clean)) return null;
  return clean;
}

/** Polish NIP checksum validation */
export function validateNip(raw: string): boolean {
  const nip = normalizeNip(raw);
  if (!nip) return false;
  const weights = [6, 5, 7, 2, 3, 4, 5, 6, 7];
  const sum = weights.reduce((acc, w, i) => acc + w * parseInt(nip[i]), 0);
  return sum % 11 === parseInt(nip[9]);
}

// ── Polish phone validation ──────────────────────────────────────────────────

const PHONE_RE = /^(?:\+?48)?[\s-]?[1-9]\d{2}[\s-]?\d{3}[\s-]?\d{3}$/;

export function validatePhone(phone: string): boolean {
  return PHONE_RE.test(phone.trim());
}

// ── Name / Surname (Polish chars, no digits) ─────────────────────────────────

const NAME_RE = /^[a-zA-ZąćęłńóśźżĄĆĘŁŃÓŚŹŻ\s\-]+$/;

export function validateName(name: string): boolean {
  return name.trim().length >= 2 && NAME_RE.test(name.trim());
}

// ── Email ────────────────────────────────────────────────────────────────────

const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export function validateEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

// ── Unified error messages ────────────────────────────────────────────────────

export const ValidationErrors = {
  nip:   "NIP musi zawierać 10 cyfr i mieć poprawną sumę kontrolną.",
  phone: "Nieprawidłowy format numeru telefonu (polska sieć).",
  name:  "Imię/Nazwisko może zawierać tylko litery (w tym polskie) i myślnik.",
  email: "Nieprawidłowy adres e-mail.",
} as const;
