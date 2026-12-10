import { z } from "zod";

// ── Shared primitives ─────────────────────────────────────────────────────────

const positiveFloat = z.coerce.number().positive();
const optionalPositiveFloat = z.coerce.number().positive().optional().or(z.literal("")).transform((v) => v === "" ? undefined : v);
const isoDate = z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/));
const optionalDate = isoDate.optional().nullable();
const optionalUrl = z.string().url().optional().nullable().or(z.literal(""));

const VALID_ROLES = ["BOARD_OWNER", "COO", "BD_LEADER", "PROJECT_COORDINATOR", "ARCHITECT", "QUALITY_CONTROLLER"] as const;
// Fix 3: updated to 11-status PMO cycle — matches TicketStatus enum
const VALID_TICKET_STATUSES = [
  "BACKLOG", "PLANNED", "IN_PROGRESS", "BLOCKED",
  "INTERNAL_REVIEW", "INTERNAL_REVISIONS",
  "CLIENT_REVIEW", "CLIENT_REVISIONS",
  "APPROVED", "ARCHIVED", "CANCELLED",
] as const;
const VALID_PRIORITIES = ["LOW", "NORMAL", "HIGH", "CRITICAL"] as const;
// Fix 3: updated to 13-status PMO project lifecycle
const VALID_PROJECT_STATUSES = [
  "INQUIRY", "PRICING", "NEGOTIATION", "CONTRACTED",
  "CONCEPT", "BUILDING_PERMIT", "AWAITING_PERMIT",
  "EXECUTIVE_DESIGN", "TENDER", "CONSTRUCTION",
  "ON_HOLD", "CLOSED_COMPLETED", "CLOSED_RESIGNED",
] as const;
// Fix 3: updated to 9-stage CSO pipeline
const VALID_LEAD_STATUSES = [
  "INQUIRY", "CONTACT_MADE", "ANALYSIS", "PRICING",
  "OFFER_SENT", "NEGOTIATION", "WON", "LOST", "SUSPENDED",
] as const;
const VALID_PROJECT_PHASES = ["CONCEPT", "BUILDING_PERMIT_DESIGN", "EXECUTIVE_DESIGN", "AUTHOR_SUPERVISION"] as const;
const VALID_RAG_STATUSES = ["GREEN", "AMBER", "RED"] as const;
// 8-statusowy cykl etapu projektowego — zgodny z enumem SprintStatus
const VALID_SPRINT_STATUSES = [
  "PLANNED", "ACTIVE", "INTERNAL_REVIEW", "CLIENT_REVIEW",
  "REVISIONS", "APPROVED", "CLOSED", "SUSPENDED",
] as const;

// ── Lead ──────────────────────────────────────────────────────────────────────

export const leadCreateSchema = z.object({
  title: z.string().min(2, "Tytuł szansy musi mieć co najmniej 2 znaki.").max(200),
  companyId: z.string().cuid("Nieprawidłowy identyfikator firmy."),
  mainContactId: z.string().cuid().optional().nullable(),
  estimatedValuePln: z.coerce.number().nonnegative().optional().nullable(),
  estimatedHoursBudget: z.coerce.number().int().nonnegative().optional().nullable(),
  winProbabilityPercent: z.coerce.number().int().min(0).max(100).optional().nullable(),
  expectedDecisionDate: optionalDate,
});

export const leadUpdateSchema = z.object({
  status: z.enum(VALID_LEAD_STATUSES).optional(),
  title: z.string().min(2).max(200).optional(),
  estimatedValuePln: z.coerce.number().nonnegative().optional().nullable(),
  winProbabilityPercent: z.coerce.number().int().min(0).max(100).optional().nullable(),
  mainContactId: z.string().cuid().optional().nullable(),
  expectedDecisionDate: optionalDate,
});

// ── Project ───────────────────────────────────────────────────────────────────

export const projectCreateSchema = z.object({
  name: z.string().min(2, "Nazwa projektu musi mieć co najmniej 2 znaki.").max(200),
  coordinatorId: z.string().cuid("Nieprawidłowy identyfikator koordynatora."),
  companyId: z.string().cuid().optional().nullable(),
  leadId: z.string().optional().nullable(),
  leadArchitectId: z.string().cuid().optional().nullable(),
  currentPhase: z.enum(VALID_PROJECT_PHASES).optional().nullable(),
  contractValuePln: z.coerce.number().nonnegative().optional().nullable(),
  hoursBudgetLimit: z.coerce.number().int().positive("Limit godzin musi być liczbą dodatnią.").optional().nullable(),
  startDate: optionalDate,
  deadline: optionalDate,
  cloudDriveLink: optionalUrl,
}).refine((d) => {
  if (d.startDate && d.deadline) return new Date(d.deadline) >= new Date(d.startDate);
  return true;
}, { message: "Deadline nie może być wcześniejszy niż data rozpoczęcia.", path: ["deadline"] });

// PATCH projektu — każde pole opcjonalne, ale walidowane. `null` czyści wartość,
// brak klucza zostawia ją bez zmian (patrz budowanie `data` w route.ts).
export const projectUpdateSchema = z.object({
  name: z.string().min(2, "Nazwa projektu musi mieć co najmniej 2 znaki.").max(200).optional(),
  status: z.enum(VALID_PROJECT_STATUSES).optional(),
  ragStatus: z.enum(VALID_RAG_STATUSES).optional(),
  currentPhase: z.enum(VALID_PROJECT_PHASES).optional().nullable().or(z.literal("")),
  coordinatorId: z.string().cuid("Nieprawidłowy identyfikator koordynatora.").optional(),
  leadArchitectId: z.string().cuid().optional().nullable().or(z.literal("")),
  companyId: z.string().cuid().optional().nullable().or(z.literal("")),
  progressPct: z.coerce.number().int().min(0).max(100).optional(),
  contractValuePln: z.coerce.number().nonnegative().optional().nullable(),
  costBudgetPln: z.coerce.number().nonnegative().optional().nullable(),
  targetMarginPct: z.coerce.number().int().min(-100).max(100).optional().nullable(),
  hoursBudgetLimit: z.coerce.number().int().positive("Limit godzin musi być liczbą dodatnią.").optional().nullable(),
  startDate: optionalDate,
  deadline: optionalDate,
  cloudDriveLink: optionalUrl,
  onHoldReason: z.string().max(1000).optional().nullable(),
  onHoldResumeDate: optionalDate,
}).refine((d) => {
  if (d.startDate && d.deadline) return new Date(d.deadline) >= new Date(d.startDate);
  return true;
}, { message: "Deadline nie może być wcześniejszy niż data rozpoczęcia.", path: ["deadline"] });

// ── Faza projektu (ProjectPhaseBudget) ────────────────────────────────────────
// Projekt może mieć wiele faz naraz (np. PB + PW) — `currentPhase` wskazuje tylko
// tę wiodącą. Te schematy obsługują pełny CRUD listy faz.

export const projectPhaseCreateSchema = z.object({
  phase: z.enum(VALID_PROJECT_PHASES, { error: "Nieprawidłowa faza projektu." }),
  hoursPlanned: z.coerce.number().int().nonnegative("Planowane godziny nie mogą być ujemne.").default(0),
  costBudgetPln: z.coerce.number().nonnegative().optional().nullable(),
  setAsCurrent: z.boolean().optional(),
});

export const projectPhaseUpdateSchema = z.object({
  hoursPlanned: z.coerce.number().int().nonnegative().optional(),
  costBudgetPln: z.coerce.number().nonnegative().optional().nullable(),
  setAsCurrent: z.boolean().optional(),
});

// ── Sprint / Etap ─────────────────────────────────────────────────────────────

export const sprintCreateSchema = z.object({
  name: z.string().min(2, "Nazwa etapu musi mieć co najmniej 2 znaki.").max(200),
  projectId: z.string().min(1).optional().nullable(),
  startDate: isoDate,
  endDate: isoDate,
  weekNumber: z.coerce.number().int().min(1).max(53).optional().nullable(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  status: z.enum(VALID_SPRINT_STATUSES).optional(),
}).refine((d) => new Date(d.endDate) >= new Date(d.startDate), {
  message: "Data zakończenia nie może być wcześniejsza niż data rozpoczęcia.",
  path: ["endDate"],
});

export const sprintUpdateSchema = z.object({
  name: z.string().trim().min(2, "Nazwa etapu musi mieć co najmniej 2 znaki.").max(200).optional(),
  status: z.enum(VALID_SPRINT_STATUSES).optional(),
  startDate: isoDate.optional(),
  endDate: isoDate.optional(),
}).refine((d) => {
  if (d.startDate && d.endDate) return new Date(d.endDate) >= new Date(d.startDate);
  return true;
}, { message: "Data zakończenia nie może być wcześniejsza niż data rozpoczęcia.", path: ["endDate"] });

// ── Ticket ────────────────────────────────────────────────────────────────────

export const ticketCreateSchema = z.object({
  title: z.string().min(2, "Tytuł zadania musi mieć co najmniej 2 znaki.").max(300),
  description: z.string().max(10_000).optional().nullable(),
  projectId: z.string().min(1, "projectId jest wymagany."),
  sprintId: z.string().cuid().optional().nullable(),
  // Fix 3: status opcjonalny przy tworzeniu — koordynator może od razu ustawić PLANNED/IN_PROGRESS
  status: z.enum(VALID_TICKET_STATUSES).default("BACKLOG"),
  priority: z.enum(VALID_PRIORITIES).default("NORMAL"),
  estimatedHours: z.coerce.number().positive("Estymacja musi być liczbą dodatnią.").optional().nullable(),
  deadline: optionalDate,
  assigneeIds: z.array(z.string().cuid()).max(10).optional(),
  blockedByIds: z.array(z.string().min(1)).max(20).optional(),
});

export const ticketUpdateSchema = z.object({
  title: z.string().min(2).max(300).optional(),
  description: z.string().max(10_000).optional().nullable(),
  status: z.enum(VALID_TICKET_STATUSES).optional(),
  priority: z.enum(VALID_PRIORITIES).optional(),
  estimatedHours: z.coerce.number().positive().optional().nullable(),
  deadline: optionalDate,
  sprintId: z.string().cuid().optional().nullable(),
  scheduledDate: optionalDate,
  assigneeIds: z.array(z.string().cuid()).max(10).optional(),
  blockedByIds: z.array(z.string().min(1)).max(20).optional(),
});

// ── TimeLog ───────────────────────────────────────────────────────────────────

export const timeLogCreateSchema = z.object({
  projectId: z.string().min(1, "projectId jest wymagany."),
  ticketId: z.string().min(1).optional().nullable(),
  loggedHours: z.coerce.number()
    .positive("Godziny muszą być liczbą dodatnią.")
    .max(24, "Nie można zaraportować więcej niż 24h dziennie.")
    .multipleOf(0.25, "Godziny muszą być wielokrotnością 0,25 (np. 1.75 = 1 godz. 45 min)."),
  description: z.string().max(1000).optional().nullable(),
  dateLogged: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data musi być w formacie RRRR-MM-DD.").optional(),
});

// ── User admin ────────────────────────────────────────────────────────────────

export const userCreateSchema = z.object({
  fullName: z.string()
    .min(2, "Imię i Nazwisko musi mieć co najmniej 2 znaki.")
    .regex(/^[a-zA-ZąćęłńóśźżĄĆĘŁŃÓŚŹŻ\s\-]+$/, "Imię i Nazwisko może zawierać tylko litery i myślnik — bez cyfr."),
  email: z.string().email("Podaj prawidłowy adres e-mail."),
  systemRole: z.enum(VALID_ROLES, { error: "Nieprawidłowa rola w systemie." }),
  hourlyCostRatePln: z.coerce.number().nonnegative().optional().nullable(),
  dailyCapacityHours: z.coerce.number().positive().max(24).default(6.5),
});

export const userUpdateSchema = z.object({
  systemRole: z.enum(VALID_ROLES).optional(),
  hourlyCostRatePln: z.coerce.number().nonnegative().optional().nullable(),
  dailyCapacityHours: z.coerce.number().positive().max(24).optional(),
  isActive: z.boolean().optional(),
});
