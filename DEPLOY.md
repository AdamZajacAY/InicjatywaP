# Wdrożenie na Render

Aplikacja i baza danych w jednym miejscu, opisane w [`render.yaml`](./render.yaml).

## Pierwsze uruchomienie

1. Scal gałąź `fix/pmo-etapy-fazy-uprawnienia` do `main` — Blueprint wdraża `main`.
2. Render → **New → Blueprint** → wskaż repo `AdamZajacAY/InicjatywaP`.
3. Render odczyta `render.yaml` i utworzy **oba** zasoby naraz:
   - `inicjatywap-db` — PostgreSQL 16 (Frankfurt),
   - `inicjatywap` — aplikacja Next.js (Frankfurt).
4. `DATABASE_URL` wstrzykiwany jest automatycznie z bazy do aplikacji.
   `AUTH_SECRET` i `CRON_SECRET` Render generuje sam. **Nie przepisuj ich ręcznie.**
5. Pierwszy build sam założy schemat (`prisma migrate deploy`).

## Konta startowe

Baza powstaje pusta. Aby założyć konta, w zakładce **Shell** usługi:

```bash
npx tsx prisma/seed.ts            # 6 kont, po jednym na rolę
npx tsx prisma/seed-sprints-2026.ts   # globalne cykle 2026 (opcjonalnie)
```

> ⚠ Hasła z `prisma/seed.ts` są jawne w repozytorium. **Zmień je natychmiast po
> pierwszym logowaniu** (Administracja → Użytkownicy) albo edytuj skrypt przed
> uruchomieniem.

## Plany — przeczytaj przed pracą na realnych danych

`render.yaml` ustawia `plan: free` dla obu zasobów. Konsekwencje:

| Zasób | Na planie `free` | Zalecenie |
|---|---|---|
| Baza | **Render usuwa ją 30 dni po utworzeniu.** Brak backupów. | `plan: starter` |
| Aplikacja | Usypia po 15 min bezczynności, zimny start ~1 min | `plan: starter` |

Darmowa baza to dokładnie ten scenariusz, w którym przepadły dane na Supabase.
Do realnej pracy zmień `plan: free` na `plan: starter` w `render.yaml` **zanim**
wprowadzisz dane.

## Własna domena

Dopóki korzystasz z adresu `*.onrender.com`, nie ustawiaj `AUTH_URL` —
`src/lib/env.ts` podstawia `RENDER_EXTERNAL_URL`. Po podpięciu własnej domeny
dodaj `AUTH_URL` w Environment usługi (pełny adres z `https://`).

## Migracje

Schemat zmienia się wyłącznie przez pliki w `prisma/migrations/`:

```bash
npx prisma migrate dev --name opis_zmiany   # lokalnie
git push                                     # Render zastosuje przy deployu
```

Nie używaj `prisma db push` na bazie z danymi — potrafi skasować kolumnę bez pytania.
