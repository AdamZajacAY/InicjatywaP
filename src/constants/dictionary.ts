/**
 * Inicjatywa Projektowa — Centralny Słownik UI
 *
 * Wszystkie etykiety interfejsu w języku polskim znajdują się TUTAJ.
 * Komponenty importują stałe z tego pliku — nigdy nie hardkodują stringów.
 *
 * Aby zmienić etykietę w całej aplikacji — zmień ją tutaj i tylko tutaj.
 */

// ── 1. CRM & Sprzedaż ────────────────────────────────────────────────────────

export const CRM = {
  module:         "CRM",
  pipeline:       "Lejek Szans",
  lead:           "Szansa Sprzedaży",
  leads:          "Szanse Sprzedaży",
  newLead:        "Nowa Szansa",
  accountManager: "Lider Relacji",
  company:        "Firma",
  companies:      "Firmy",
  contact:        "Kontakt",
  contacts:       "Kontakty",
  value:          "Wartość PLN",
  probability:    "Szansa wygranej",
  decisionDate:   "Data decyzji",
  hoursBudget:    "Budżet godzin",
} as const;

// 9-etapowy pipeline sprzedażowy (CSO)
export const LEAD_STATUS_LABEL: Record<string, string> = {
  INQUIRY:        "Nowe zapytanie",
  CONTACT_MADE:   "Kontakt nawiązany",
  ANALYSIS:       "W analizie",
  PRICING:        "Wycena w toku",
  OFFER_SENT:     "Oferta wysłana",
  NEGOTIATION:    "Negocjacje",
  WON:            "Wygrany (Umowa)",
  LOST:           "Przegrany",
  SUSPENDED:      "Zawieszony",
};

export const LEAD_STATUS_DESCRIPTION: Record<string, string> = {
  INQUIRY:        "Inwestor zgłosił zapytanie. Brak umowy, trwa ocena wstępna.",
  CONTACT_MADE:   "Nawiązano kontakt, ustalono potrzeby wstępne.",
  ANALYSIS:       "Analizujemy brief — czy pasuje do portfolio i mocy przerobowych.",
  PRICING:        "Przygotowujemy ofertę: zakres, honorarium, harmonogram.",
  OFFER_SENT:     "Oferta wysłana do inwestora. Oczekujemy odpowiedzi.",
  NEGOTIATION:    "Inwestor negocjuje zakres lub warunki finansowe.",
  WON:            "Umowa podpisana → projekt aktywny w PMO.",
  LOST:           "Inwestor wybrał inne biuro lub zrezygnował z inwestycji.",
  SUSPENDED:      "Kontakt zawieszony — inwestor nie podejmuje decyzji.",
};

export const FORECAST_TYPE_LABEL: Record<string, string> = {
  COMMIT:     "Commit — pewne (umowa / LOI)",
  BEST_CASE:  "Best Case — zaawansowane negocjacje",
  PIPELINE:   "Pipeline — standardowa szansa",
  OMIT:       "Omit — pominięty z prognozy",
};

export const CONTACT_ROLE_LABEL: Record<string, string> = {
  INWESTOR:                  "Inwestor",
  WLASCICIEL:                "Właściciel",
  PELNOMOCNIK_INWESTORA:     "Pełnomocnik Inwestora",
  PROJECT_MANAGER_INWESTORA: "Project Manager Inwestora",
  UZYTKOWNIK:                "Użytkownik",
  INSTYTUCJA_FINANSUJACA:    "Instytucja Finansująca",
  GENERALNY_WYKONAWCA:       "Generalny Wykonawca",
  PODWYKONAWCA:              "Podwykonawca",
  INSPEKTOR_NADZORU:         "Inspektor Nadzoru",
  ORGAN_ADMINISTRACJI:       "Organ Administracji",
  ZARZADCA_NIERUCHOMOSCI:    "Zarządca Nieruchomości",
};

export const DECISION_LEVEL_LABEL: Record<string, string> = {
  DECYDENT:    "Decydent — podpisuje umowę",
  WPLYW:       "Wpływ — wpływa na decyzję",
  OPINIUJACY:  "Opiniujący",
  WYKONAWCZY:  "Wykonawczy",
  INFORMACYJNY:"Informacyjny",
};

export const ADMIN_DECISION_TYPE_LABEL: Record<string, string> = {
  WZ:    "Warunki Zabudowy (WZ)",
  PNB:   "Pozwolenie na Budowę (PnB)",
  ZRID:  "Decyzja ZRID (drogi)",
  OTHER: "Inna decyzja administracyjna",
};

export const ADMIN_DECISION_STATUS_LABEL: Record<string, string> = {
  NOT_APPLICABLE: "Nie dotyczy",
  PENDING:        "W toku — wniosek złożony",
  OBTAINED:       "Uzyskana",
  REFUSED:        "Odmowa",
  APPEAL:         "Odwołanie w toku",
  EXPIRED:        "Wygasła",
};

// (LEAD_STATUS_DESCRIPTION moved to lines above — no duplicate)

export const COMPANY_STATUS_LABEL: Record<string, string> = {
  PROSPECT: "Klient Ofertowany",
  ACTIVE:   "Klient Aktywny",
};

export const COMPANY_TYPE_LABEL: Record<string, string> = {
  DEVELOPER:          "Deweloper",
  GENERAL_CONTRACTOR: "Generalny Wykonawca",
  PUBLIC_INSTITUTION: "Instytucja Publiczna",
  SUBCONTRACTOR:      "Branżysta",
  SUPPLIER:           "Dostawca",
};

// ── 2. PMO — Zarządzanie Projektami ──────────────────────────────────────────

export const PMO = {
  module:         "PMO",
  project:        "Projekt",
  projects:       "Projekty",
  newProject:     "Nowy Projekt",
  charter:        "Karta Projektu",
  phase:          "Etap Projektu",
  phases:         "Etapy",
  milestone:      "Kamień Milowy",
  roadmap:        "Harmonogram",
  hoursBudget:    "Budżet Czasu (Pula Godzin)",
  contractValue:  "Wartość Kontraktu",
  cloudDrive:     "Folder w Chmurze",
  coordinator: "Kierownik Projektu",
  client:         "Klient",
  deadline:       "Deadline Główny",
  startDate:      "Data Rozpoczęcia",
} as const;

// 13-statusowy cykl życia projektu PMO
export const PROJECT_STATUS_LABEL: Record<string, string> = {
  INQUIRY:           "Zapytanie",
  PRICING:           "Wycena",
  NEGOTIATION:       "Negocjacje",
  CONTRACTED:        "Umowa podpisana",
  CONCEPT:           "Koncepcja",
  BUILDING_PERMIT:   "Projekt Budowlany (PB)",
  AWAITING_PERMIT:   "Oczekiwanie na Decyzję Adm.",
  EXECUTIVE_DESIGN:  "Projekt Wykonawczy (PW)",
  TENDER:            "Przetarg / Wybór Wykonawcy",
  CONSTRUCTION:      "Realizacja / Nadzór Autorski",
  ON_HOLD:           "Wstrzymany",
  CLOSED_COMPLETED:  "Zamknięty — Zrealizowany",
  CLOSED_RESIGNED:   "Zamknięty — Rezygnacja",
};

export const RAG_STATUS_LABEL: Record<string, string> = {
  GREEN: "Zgodnie z planem",
  AMBER: "Ryzyko — KP podejmuje działania",
  RED:   "Eskalacja — wymagany plan naprawczy 24h",
};

export const PROJECT_STATUS_DESCRIPTION: Record<string, string> = {
  INQUIRY:           "Inwestor zgłosił zapytanie. Trwa ocena wstępna i brief.",
  PRICING:           "Opracowywana oferta: zakres, honorarium, harmonogram.",
  NEGOTIATION:       "Negocjacje warunków. Projekt nieaktywny.",
  CONTRACTED:        "Umowa podpisana. Projekt otwarty. Zasoby przydzielone.",
  CONCEPT:           "Koncepcja architektoniczna — warianty, wizualizacje, PFU.",
  BUILDING_PERMIT:   "Projekt Budowlany — koordynacja branż, komplet PB.",
  AWAITING_PERMIT:   "Wniosek o PnB/WZ złożony. Projekt wstrzymany.",
  EXECUTIVE_DESIGN:  "Projekt Wykonawczy — detale, zestawienia, specyfikacje.",
  TENDER:            "Biuro wspiera przetarg — przedmiary, SIWZ, RFI.",
  CONSTRUCTION:      "Budowa w toku. Nadzór autorski, zatwierdzanie materiałów.",
  ON_HOLD:           "Projekt wstrzymany. Powód i data wznowienia wymagane.",
  CLOSED_COMPLETED:  "Obiekt odebrany. Dokumentacja przekazana. Lessons learned.",
  CLOSED_RESIGNED:   "Projekt zakończony przed realizacją. Rozliczenie + archiwum.",
};

// CSS variable pairs [background, foreground] — 11-statusowy cykl PMO
export const TICKET_STATUS_VAR: Record<string, [string, string]> = {
  BACKLOG:             ["--s-todo",    "--s-todo-fg"],
  PLANNED:             ["--s-todo",    "--s-todo-fg"],
  IN_PROGRESS:         ["--s-inprog",  "--s-inprog-fg"],
  BLOCKED:             ["--s-blocked", "--s-blocked-fg"],
  INTERNAL_REVIEW:     ["--s-review",  "--s-review-fg"],
  INTERNAL_REVISIONS:  ["--s-verify",  "--s-verify-fg"],
  CLIENT_REVIEW:       ["--s-verify",  "--s-verify-fg"],
  CLIENT_REVISIONS:    ["--s-blocked", "--s-blocked-fg"],
  APPROVED:            ["--s-done",    "--s-done-fg"],
  ARCHIVED:            ["--s-done",    "--s-done-fg"],
  CANCELLED:           ["--s-stopped", "--s-stopped-fg"],
};

export const PROJECT_PHASE_LABEL: Record<string, string> = {
  CONCEPT:                "Koncepcja",
  BUILDING_PERMIT_DESIGN: "Projekt Budowlany (PB)",
  EXECUTIVE_DESIGN:       "Projekt Wykonawczy (PW)",
  AUTHOR_SUPERVISION:     "Nadzór Autorski",
};

// ── 3. Zarządzanie Zadaniami — 11 statusów PMO ───────────────────────────────

export const TASKS = {
  module:     "Zadania",
  ticket:     "Zadanie",
  tickets:    "Zadania",
  newTicket:  "Nowe Zadanie",
  assignee:   "Wykonawca",
  assignees:  "Wykonawcy",
  sprint:     "Etap",
  sprints:    "Etapy",
  dependency: "Zależność (Bloker)",
  estimated:  "Szacowany Czas",
  logged:     "Zaraportowany Czas",
  deadline:   "Termin Zadania",
} as const;

// Pełne etykiety — wyświetlaj w szczegółach zadania
export const TICKET_STATUS_LABEL: Record<string, string> = {
  BACKLOG:             "Backlog",
  PLANNED:             "Planowane",
  IN_PROGRESS:         "W Realizacji",
  BLOCKED:             "Zablokowane",
  INTERNAL_REVIEW:     "Do Przeglądu Wewnętrznego",
  INTERNAL_REVISIONS:  "Poprawki Wewnętrzne",
  CLIENT_REVIEW:       "Do Akceptacji Inwestora",
  CLIENT_REVISIONS:    "Poprawki Inwestora",
  APPROVED:            "Zatwierdzone",
  ARCHIVED:            "Zarchiwizowane",
  CANCELLED:           "Anulowane",
};

// Skrócone etykiety — wyświetlaj w Kanban i tabelach
export const TICKET_STATUS_SHORT: Record<string, string> = {
  BACKLOG:             "Backlog",
  PLANNED:             "Planowane",
  IN_PROGRESS:         "W Realizacji",
  BLOCKED:             "Zablokowane",
  INTERNAL_REVIEW:     "Przegląd",
  INTERNAL_REVISIONS:  "Poprawki",
  CLIENT_REVIEW:       "Ak. Inwestora",
  CLIENT_REVISIONS:    "Pop. Inwestora",
  APPROVED:            "Zatwierdzone",
  ARCHIVED:            "Zarchiwizowane",
  CANCELLED:           "Anulowane",
};

export const TICKET_STATUS_DESCRIPTION: Record<string, string> = {
  BACKLOG:             "Zadanie zidentyfikowane, brak przypisanego terminu lub osoby.",
  PLANNED:             "Zadanie przypisane do etapu i osoby. Termin i szacunek godzin określone.",
  IN_PROGRESS:         "Projektant aktywnie pracuje. Jeden odpowiedzialny na raz.",
  BLOCKED:             "Zadanie wymaga wkładu z innej branży lub decyzji inwestora.",
  INTERNAL_REVIEW:     "Opracowanie gotowe. Oczekuje na review Głównego Architekta / KP.",
  INTERNAL_REVISIONS:  "Uwagi z przeglądu wewnętrznego. Projektant nanosi korekty.",
  CLIENT_REVIEW:       "Opracowanie przesłane inwestorowi. Oczekiwanie na komentarze.",
  CLIENT_REVISIONS:    "Inwestor zgłosił uwagi. Zakres poprawek uzgodniony.",
  APPROVED:            "Zadanie zaakceptowane. Wchodzi do wydania etapu.",
  ARCHIVED:            "Zadanie zamknięte. Plik w repozytorium (właściwa rewizja).",
  CANCELLED:           "Zadanie nieaktualne. Zmiana zakresu lub decyzja inwestora.",
};

export const TICKET_PRIORITY_LABEL: Record<string, string> = {
  LOW:      "Niski",
  NORMAL:   "Normalny",
  HIGH:     "Wysoki",
  CRITICAL: "Krytyczny",
};

// ── 4. Czas Pracy i Efektywność ───────────────────────────────────────────────

export const TIME = {
  module:            "Czas & Finanse",
  capacity:          "Dostępność Dzienna",
  capacityLimit:     "Limit 6,5h / dzień",
  dailyLimit:        6.5,
  overbooked:        "Przeciążenie",
  overbookedMessage: (name: string, hours: number, limit: number) =>
    `Pracownik ${name} przekroczył limit ${limit}h w tym dniu (zaplanowano ${hours.toFixed(1)}h). Zmień datę lub przydziel zadanie innej osobie.`,
  timeTracking:      "Raportowanie Godzin",
  logHours:          "Zaloguj Godziny",
  loggedHours:       "Zaraportowany Czas",
  burnRate:          "Zużycie Budżetu",
  burnRateWarning:   "Przekroczono 80% puli godzin",
  margin:            "Rentowność (Marża)",
  marginNote:        "Widoczne tylko dla Zarządu i COO",
  laborCost:         "Koszt Pracy Zespołu",
  timeVariance:      "Warianacja Czasu",
  schedulePerf:      "Realizacja Harmonogramu",
} as const;

// ── Sprint ────────────────────────────────────────────────────────────────────

// 8-statusowy cykl etapu projektowego — komplet wartości enuma SprintStatus.
// Poprzednio brakowało 5 z 8, więc etap po wysłaniu do przeglądu tracił etykietę.
export const SPRINT_STATUS_LABEL: Record<string, string> = {
  PLANNED:         "Zaplanowany",
  ACTIVE:          "Aktywny",
  INTERNAL_REVIEW: "Przegląd wewnętrzny",
  CLIENT_REVIEW:   "Do akceptacji Inwestora",
  REVISIONS:       "Poprawki",
  APPROVED:        "Zatwierdzony",
  CLOSED:          "Zamknięty",
  SUSPENDED:       "Wstrzymany",
};

export const SPRINT_STATUS_VAR: Record<string, [string, string]> = {
  PLANNED:         ["--s-todo",    "--s-todo-fg"],
  ACTIVE:          ["--s-inprog",  "--s-inprog-fg"],
  INTERNAL_REVIEW: ["--s-review",  "--s-review-fg"],
  CLIENT_REVIEW:   ["--s-verify",  "--s-verify-fg"],
  REVISIONS:       ["--s-blocked", "--s-blocked-fg"],
  APPROVED:        ["--s-done",    "--s-done-fg"],
  CLOSED:          ["--s-done",    "--s-done-fg"],
  SUSPENDED:       ["--s-stopped", "--s-stopped-fg"],
};

export const PRIORITY_BORDER_COLOR: Record<string, string> = {
  LOW:      "var(--border)",
  NORMAL:   "var(--border)",
  HIGH:     "var(--s-verify-fg)",
  CRITICAL: "var(--s-blocked-fg)",
};

// ── 5. Role w systemie ────────────────────────────────────────────────────────

export const ROLE_LABEL: Record<string, string> = {
  BOARD_OWNER:        "Zarząd",
  COO:                "COO",
  BD_LEADER:          "Lider Relacji",
  PROJECT_COORDINATOR:    "Koordynator Projektu",
  ARCHITECT:          "Architekt / Branżysta",
  QUALITY_CONTROLLER: "Kontroler Jakości",
};

export const ROLE_DESCRIPTION: Record<string, string> = {
  BOARD_OWNER:        "Pełny dostęp, widok strategiczny, finanse i marże.",
  COO:                "Pełny dostęp operacyjny, zarządzanie zasobami.",
  BD_LEADER:          "Dostęp wyłącznie do modułu CRM — Lejek Szans.",
  PROJECT_COORDINATOR:    "Tworzy i zamyka zadania, zarządza zespołem, ponosi pełną odpowiedzialność za projekt.",
  ARCHITECT:          "Widok własnych zadań, raportowanie godzin.",
  QUALITY_CONTROLLER: "Weryfikacja zadań w statusie 'Weryfikacja'.",
};

// ── 6. Nawigacja ──────────────────────────────────────────────────────────────

export const NAV = {
  dashboard:  "Dashboard",
  projects:   "Projekty",
  tickets:    "Zadania",
  crm:        "CRM",
  finances:   "Czas & Finanse",
  gantt:      "Harmonogram Gantta",
  capacity:   "Obciążenie",
  settings:   "Ustawienia",
  logout:     "Wyloguj",
} as const;

// ── 7. Wspólne akcje ──────────────────────────────────────────────────────────

export const ACTION = {
  save:       "Zapisz",
  saving:     "Zapisuję…",
  saved:      "Zapisano",
  cancel:     "Anuluj",
  delete:     "Usuń",
  edit:       "Edytuj",
  add:        "Dodaj",
  create:     "Utwórz",
  send:       "Wyślij",
  sending:    "Wysyłam…",
  confirm:    "Potwierdź",
  back:       "Wróć",
  next:       "Dalej",
  search:     "Szukaj…",
  filter:     "Filtruj",
  all:        "Wszystkie",
  noData:     "Brak danych",
  loading:    "Ładowanie…",
  error:      "Wystąpił błąd",
} as const;

// ── 8. Walidacje (komunikaty błędów) ─────────────────────────────────────────

export const VALIDATION = {
  required:   "To pole jest wymagane.",
  nip:        "NIP musi zawierać 10 cyfr z poprawną sumą kontrolną.",
  phone:      "Nieprawidłowy format numeru telefonu (polska sieć).",
  name:       "Imię i nazwisko może zawierać tylko litery (w tym polskie) i myślnik.",
  email:      "Nieprawidłowy adres e-mail.",
  maxHours:   (h: number) => `Maksymalny limit to ${h} godzin.`,
  capacity:   (name: string, h: number, limit: number) =>
    `${name} przekroczył limit ${limit}h (zaplanowano ${h.toFixed(1)}h). Zmień datę lub przydziel zadanie innej osobie.`,
} as const;
