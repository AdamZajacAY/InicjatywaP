/**
 * Admin guard — only BOARD_OWNER and COO can access admin endpoints.
 * Import this in every /api/admin/* route.
 */
import type { SystemRole } from "@/lib/types";

export const ADMIN_ROLES: SystemRole[] = ["BOARD_OWNER", "COO"];

export function isAdmin(role: SystemRole): boolean {
  return ADMIN_ROLES.includes(role);
}

/**
 * Generates a cryptographically secure temporary password shown once to the admin.
 * Uses crypto.randomBytes() — NOT Math.random() (not CSPRNG).
 * The employee must change it on first login.
 * TODO: Replace with email invitation link when email provider is configured.
 */
export function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#";
  const bytes = require("crypto").randomBytes(12) as Buffer;
  return Array.from(bytes)
    .map((b: number) => chars[b % chars.length])
    .join("");
}

/**
 * Resolves all userIds from a list of teamIds.
 * Used when assigning a team to a project.
 */
import { prisma } from "@/lib/prisma";

export async function resolveTeamUserIds(teamIds: string[]): Promise<string[]> {
  const members = await prisma.teamMember.findMany({
    where: { teamId: { in: teamIds } },
    select: { userId: true },
  });
  return [...new Set(members.map((m) => m.userId))];
}
