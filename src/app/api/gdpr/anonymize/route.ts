/**
 * GDPR Art. 17 — Prawo do bycia zapomnianym
 * Anonimizuje dane osobowe użytkownika zamiast hard delete:
 * - fullName → "[Usunięty użytkownik]"
 * - email    → anonymized@deleted.invalid (unikalny)
 * - passwordHash → losowy (uniemożliwia logowanie)
 * - avatarUrl → null
 * - isActive   → false
 * - deletedAt  → now()
 * TimeLogi są zachowane (interes prawny/rozliczeniowy) z anonimowym userId.
 *
 * Dostęp: BOARD_OWNER tylko.
 */
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { audit, getIp } from "@/server/services/audit";
import type { SystemRole } from "@/lib/types";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  if (role !== "BOARD_OWNER") {
    return NextResponse.json(
      { error: "Tylko Zarząd może anonimizować dane użytkownika." },
      { status: 403 }
    );
  }

  let body: { userId?: string; reason?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const { userId, reason } = body;
  if (!userId) return NextResponse.json({ error: "userId jest wymagany" }, { status: 400 });
  if (!reason?.trim()) return NextResponse.json({ error: "Powód anonimizacji jest wymagany (RODO Art. 17)" }, { status: 400 });

  // Cannot anonymize self or another BOARD_OWNER
  if (userId === session.user.id) {
    return NextResponse.json({ error: "Nie możesz anonimizować własnego konta." }, { status: 422 });
  }

  const target = await prisma.user.findUnique({ where: { id: userId }, select: { systemRole: true, deletedAt: true } });
  if (!target) return NextResponse.json({ error: "Użytkownik nie istnieje" }, { status: 404 });
  if (target.deletedAt) return NextResponse.json({ error: "Użytkownik już został zanonimizowany" }, { status: 409 });
  if (target.systemRole === "BOARD_OWNER") {
    return NextResponse.json({ error: "Nie można anonimizować konta Zarządu." }, { status: 422 });
  }

  const anonymizedEmail = `deleted_${randomBytes(8).toString("hex")}@deleted.invalid`;
  const fakeHash        = await bcrypt.hash(randomBytes(32).toString("hex"), 14);

  await prisma.$transaction([
    // Anonymize User
    prisma.user.update({
      where: { id: userId },
      data: {
        fullName:     "[Usunięty użytkownik]",
        email:        anonymizedEmail,
        passwordHash: fakeHash,
        avatarUrl:    null,
        isActive:     false,
        deletedAt:    new Date(),
        hourlyCostRatePln: null,
      },
    }),
    // Terminate all active sessions
    prisma.session.deleteMany({ where: { userId } }),
  ]);

  await audit({
    actorId:  session.user.id,
    action:   "DELETE",
    entity:   "User",
    entityId: userId,
    before:   { anonymized: false },
    after:    { anonymized: true, reason },
    ip: getIp(req),
  });

  return NextResponse.json({ success: true, message: "Dane użytkownika zostały zanonimizowane zgodnie z RODO Art. 17." });
}
