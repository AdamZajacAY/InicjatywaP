import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccess } from "@/lib/rbac";
import { validateName, validatePhone, validateEmail, ValidationErrors } from "@/lib/validators";
import { audit, getIp } from "@/server/services/audit";
import type { SystemRole } from "@/lib/types";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canAccess(session.user.systemRole as SystemRole, "crm")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();

  if (body.fullName && !validateName(body.fullName)) {
    return NextResponse.json({ error: ValidationErrors.name }, { status: 422 });
  }
  if (body.phone && !validatePhone(body.phone)) {
    return NextResponse.json({ error: ValidationErrors.phone }, { status: 422 });
  }
  if (body.email && !validateEmail(body.email)) {
    return NextResponse.json({ error: ValidationErrors.email }, { status: 422 });
  }

  const updateData: Record<string, unknown> = {
    ...(body.fullName      !== undefined && { fullName:    body.fullName.trim() }),
    ...(body.position      !== undefined && { position:    body.position }),
    ...(body.phone         !== undefined && { phone:       body.phone?.trim() || null }),
    ...(body.email         !== undefined && { email:       body.email?.trim() || null }),
    ...(body.gdprConsent   !== undefined && { gdprConsent: body.gdprConsent }),
    ...(body.projectRole   !== undefined && { projectRole:   body.projectRole }),
    ...(body.decisionLevel !== undefined && { decisionLevel: body.decisionLevel }),
    ...(body.attitude      !== undefined && { attitude:      body.attitude }),
    ...(body.linkedInUrl   !== undefined && { linkedInUrl:   body.linkedInUrl || null }),
    ...(body.notes         !== undefined && { notes:         body.notes || null }),
  };

  // Record gdprConsentAt timestamp when consent is granted
  if (body.gdprConsent === true) {
    updateData.gdprConsentAt = new Date();
  } else if (body.gdprConsent === false) {
    updateData.gdprConsentAt = null;
  }

  const contact = await prisma.contact.update({ where: { id }, data: updateData });
  return NextResponse.json(contact);
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  if (!["BOARD_OWNER", "COO", "BD_LEADER"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  // GDPR Art. 17 — soft-delete: anonymize PII instead of hard delete
  // Preserves referential integrity (leads, notes) while removing personal data
  const existing = await prisma.contact.findUnique({ where: { id }, select: { fullName: true, deletedAt: true } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.deletedAt) return NextResponse.json({ success: true }); // already deleted

  await prisma.contact.update({
    where: { id },
    data: {
      fullName:      "[Usunięty kontakt]",
      email:         null,
      phone:         null,
      linkedInUrl:   null,
      notes:         null,
      gdprConsent:   false,
      gdprConsentAt: null,
      deletedAt:     new Date(),
    },
  });

  await audit({
    actorId: session.user.id, action: "DELETE", entity: "Contact", entityId: id,
    before: { fullName: existing.fullName }, after: { anonymized: true },
    ip: getIp(req),
  });

  return NextResponse.json({ success: true });
}
