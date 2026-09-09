import { prisma } from "@/lib/prisma";

/**
 * Atomically increments a named counter and returns the new value.
 * Replaces the count+retry race condition pattern used in ID generation.
 *
 * Uses `$executeRaw` with RETURNING to ensure atomicity at DB level.
 */
export async function nextSequence(scope: string): Promise<number> {
  // Upsert + atomic increment in one round-trip
  const result = await prisma.$queryRaw<{ value: number }[]>`
    INSERT INTO "Counter" (scope, value)
    VALUES (${scope}, 1)
    ON CONFLICT (scope)
    DO UPDATE SET value = "Counter".value + 1
    RETURNING value
  `;
  return result[0].value;
}

/**
 * Generates a human-readable ID with a zero-padded sequence.
 * e.g. nextId("lead", 2026, "LD") → "LD-2026-001"
 */
export async function nextId(prefix: string, year: number, code: string): Promise<string> {
  const scope = `${prefix}-${year}`;
  const n = await nextSequence(scope);
  return `${code}-${year}-${String(n).padStart(3, "0")}`;
}

/**
 * Generates a ticket ID scoped to a project.
 * e.g. nextTicketId("IP-2026-001") → "IP-2026-001-T001"
 */
export async function nextTicketId(projectId: string): Promise<string> {
  const scope = `ticket-${projectId}`;
  const n = await nextSequence(scope);
  return `${projectId}-T${String(n).padStart(3, "0")}`;
}
