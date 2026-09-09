import type { SystemRole } from "@/lib/types";

const ROLE_HIERARCHY: SystemRole[] = [
  "BOARD_OWNER",
  "COO",
  "PROJECT_COORDINATOR",
  "QUALITY_CONTROLLER",
  "BD_LEADER",
  "ARCHITECT",
];

const MODULE_ACCESS: Record<string, SystemRole[]> = {
  crm:       ["BOARD_OWNER", "COO", "BD_LEADER"],
  finances:  ["BOARD_OWNER", "COO"],
  // Wejście do modułu PMO. Zakres widocznych projektów zawęża `projectScopeWhere`
  // — architekt widzi swoje, koordynator swoje, Zarząd/COO wszystkie.
  projects:  ["BOARD_OWNER", "COO", "PROJECT_COORDINATOR", "ARCHITECT", "QUALITY_CONTROLLER"],
  tickets:   ["BOARD_OWNER", "COO", "PROJECT_COORDINATOR", "QUALITY_CONTROLLER", "ARCHITECT"],
  calendar:  ["BOARD_OWNER", "COO", "PROJECT_COORDINATOR", "ARCHITECT"],
  dashboard: ROLE_HIERARCHY,
};

export function canAccess(role: SystemRole, module: keyof typeof MODULE_ACCESS): boolean {
  return MODULE_ACCESS[module]?.includes(role) ?? false;
}

export function hasRole(userRole: SystemRole, requiredRole: SystemRole): boolean {
  return ROLE_HIERARCHY.indexOf(userRole) <= ROLE_HIERARCHY.indexOf(requiredRole);
}
