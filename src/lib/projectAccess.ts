import type { SystemRole } from "@/lib/types";

/** Minimalny zestaw pól projektu potrzebny do decyzji o dostępie. */
export type ProjectOwnership = {
  coordinatorId: string;
  leadArchitectId?: string | null;
};

const ADMIN_ROLES: SystemRole[] = ["BOARD_OWNER", "COO"];

/**
 * Kontrola Jakości działa wyłącznie na zadaniach oczekujących na akceptację
 * Inwestora (patrz RBAC w /api/tickets), więc i projekt widzi tylko wtedy, gdy
 * jest w nim coś do zweryfikowania.
 */
const QC_REVIEW_STATUS = "CLIENT_REVIEW";

/** Powiązanie użytkownika z projektem, którego nie da się wyczytać z samego rekordu. */
export type ProjectAccessContext = {
  /** Czy użytkownik ma w tym projekcie przypisane jakiekolwiek zadanie. */
  isAssignedToTicket?: boolean;
  /** Czy projekt ma zadanie w statusie CLIENT_REVIEW (dotyczy Kontroli Jakości). */
  hasTicketAwaitingReview?: boolean;
};

/**
 * Klauzula `where` zawężająca listę projektów do tych, które użytkownik może zobaczyć.
 *
 * - Zarząd / COO — wszystkie
 * - Kontrola Jakości — te z zadaniem do akceptacji Inwestora (tylko do odczytu)
 * - Koordynator — te, w których jest Koordynatorem lub Architektem Prowadzącym
 * - Architekt — te, w których jest Architektem Prowadzącym lub ma przypisane zadanie
 * - BD Leader — żadne (moduł PMO poza jego zakresem)
 */
export function projectScopeWhere(role: SystemRole, userId: string) {
  if (ADMIN_ROLES.includes(role)) return {};
  if (role === "QUALITY_CONTROLLER") {
    return { tickets: { some: { status: QC_REVIEW_STATUS as never } } };
  }
  if (role === "PROJECT_COORDINATOR") {
    return { OR: [{ coordinatorId: userId }, { leadArchitectId: userId }] };
  }
  if (role === "ARCHITECT") {
    return {
      OR: [
        { leadArchitectId: userId },
        { tickets: { some: { assignees: { some: { userId } } } } },
      ],
    };
  }
  // BD_LEADER i wszystko inne — brak dostępu do PMO
  return { id: { in: [] as string[] } };
}

/** Czy użytkownik może otworzyć kartę projektu. */
export function canViewProject(
  role: SystemRole,
  userId: string,
  project: ProjectOwnership,
  ctx: ProjectAccessContext = {},
): boolean {
  if (ADMIN_ROLES.includes(role)) return true;
  if (role === "QUALITY_CONTROLLER") return ctx.hasTicketAwaitingReview === true;
  const isOwner = project.coordinatorId === userId || project.leadArchitectId === userId;
  if (role === "PROJECT_COORDINATOR") return isOwner;
  if (role === "ARCHITECT") return isOwner || ctx.isAssignedToTicket === true;
  return false;
}

/**
 * Czy użytkownik może edytować projekt (dane, etapy, fazy, zadania).
 * Architekt Prowadzący ma pełne prawa edycji na swoim projekcie — nawet jeśli
 * projekt założył kto inny.
 */
export function canEditProject(role: SystemRole, userId: string, project: ProjectOwnership): boolean {
  if (ADMIN_ROLES.includes(role)) return true;
  if (role === "PROJECT_COORDINATOR" || role === "ARCHITECT") {
    return project.coordinatorId === userId || project.leadArchitectId === userId;
  }
  return false;
}

/** Czy użytkownik może usunąć projekt — wyłącznie Zarząd / COO. */
export function canDeleteProject(role: SystemRole): boolean {
  return ADMIN_ROLES.includes(role);
}
