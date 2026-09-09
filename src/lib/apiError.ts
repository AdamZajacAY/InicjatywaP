/**
 * Wyciąga czytelny komunikat z odpowiedzi API.
 *
 * W aplikacji funkcjonują dwa formaty błędu:
 *  - `{ error: "tekst" }`                       — ręczne odpowiedzi w route handlerach
 *  - `{ error: { code, message, fieldErrors } }` — walidacja Zod (`parseBody`)
 *
 * Bez tego drugiego przypadku klient renderował „[object Object]”.
 */
export async function readApiError(res: Response, fallback: string): Promise<string> {
  const body = await res.json().catch(() => null);
  const err = body?.error;

  if (typeof err === "string" && err.trim()) return err;

  if (err && typeof err === "object") {
    const fieldErrors = (err as { fieldErrors?: Record<string, string[]> }).fieldErrors;
    if (fieldErrors) {
      const first = Object.values(fieldErrors).flat().find(Boolean);
      if (first) return first;
    }
    const message = (err as { message?: string }).message;
    if (typeof message === "string" && message.trim()) return message;
  }

  if (res.status === 401) return "Sesja wygasła — zaloguj się ponownie.";
  if (res.status === 403) return "Brak uprawnień do tej operacji.";
  return fallback;
}
