import { prisma } from "@/lib/prisma";

type AuditAction = "CREATE" | "UPDATE" | "DELETE";
type AuditEntity = "Lead" | "Project" | "Ticket" | "User" | "TimeLog" | "Company" | "Contact" | "Team" | "Sprint";

interface AuditParams {
  actorId:  string;
  action:   AuditAction;
  entity:   AuditEntity;
  entityId: string;
  before?:  Record<string, unknown> | null;
  after?:   Record<string, unknown> | null;
  ip?:      string | null;
}

/**
 * Zapisuje wpis do AuditLog. Wstrzyknij w każdy mutujący endpoint.
 * Nie rzuca — błąd audytu nie powinien blokować operacji głównej.
 */
export async function audit(params: AuditParams): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId:  params.actorId,
        action:   params.action,
        entity:   params.entity,
        entityId: params.entityId,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        before: params.before ? (params.before as any) : undefined,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        after:  params.after  ? (params.after  as any) : undefined,
        ip: params.ip ?? null,
      },
    });
  } catch (err) {
    console.error("[audit] Failed to write audit log:", err);
  }
}

/**
 * Wyciąga i anonimizuje IP z Request headers.
 * GDPR Art. 5 — minimalizacja danych: maskujemy ostatni oktet IPv4 / ostatnie 64 bity IPv6.
 * IP jest danymi osobowymi — nigdy nie przechowujemy pełnego adresu.
 */
export function getIp(req: Request): string | null {
  const raw =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    null;

  if (!raw) return null;
  return anonymizeIp(raw);
}

/** Maskuje ostatni oktet IPv4 lub sieć /64 IPv6 */
export function anonymizeIp(ip: string): string {
  // IPv4: 1.2.3.4 → 1.2.3.0
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
    return ip.replace(/\.\d+$/, ".0");
  }
  // IPv6: zastąp ostatnie 4 grupy zerami (maska /64)
  if (ip.includes(":")) {
    const parts = ip.split(":");
    if (parts.length >= 4) {
      return parts.slice(0, 4).join(":") + "::0";
    }
  }
  return ip;
}

/** Usuwa wrażliwe pola przed zapisem do before/after */
export function sanitizeForAudit(obj: Record<string, unknown>): Record<string, unknown> {
  const REDACTED = ["passwordHash", "hourlyCostRatePln", "token"];
  return Object.fromEntries(
    Object.entries(obj).map(([k, v]) => [k, REDACTED.includes(k) ? "[REDACTED]" : v])
  );
}

/**
 * GDPR retencja — usuwa AuditLogi starsze niż `retentionDays` (domyślnie 730 dni = 2 lata).
 * Uruchamiaj jako cron task lub przy starcie serwera (dev).
 * Sesje wygasłe również są czyszczone.
 */
export async function runRetentionCleanup(retentionDays = 730): Promise<{ auditLogs: number; sessions: number }> {
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  const now    = new Date();

  const [deletedLogs, deletedSessions] = await Promise.all([
    prisma.auditLog.deleteMany({ where: { at: { lt: cutoff } } }),
    prisma.session.deleteMany({  where: { expiresAt: { lt: now } } }),
  ]);

  return { auditLogs: deletedLogs.count, sessions: deletedSessions.count };
}
