import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAdmin, generateTempPassword } from "@/lib/admin";
import { validateEmail, validateName } from "@/lib/validators";
import { checkRateLimit } from "@/lib/rateLimit";
import { sendUserInvitation } from "@/server/services/email";
import { SystemRole } from "@/lib/types";
import bcrypt from "bcryptjs";

const VALID_ROLES = Object.values(SystemRole);

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.systemRole as typeof SystemRole[keyof typeof SystemRole])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    where: { deletedAt: null }, // exclude GDPR-anonymized accounts
    select: {
      id: true,
      fullName: true,
      email: true,
      systemRole: true,
      hourlyCostRatePln: true,
      dailyCapacityHours: true,
      isActive: true,
      createdAt: true,
    },
    orderBy: { fullName: "asc" },
  });

  return NextResponse.json(users.map((u) => ({
    ...u,
    hourlyCostRatePln: u.hourlyCostRatePln ? Number(u.hourlyCostRatePln) : null,
  })));
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.systemRole as typeof SystemRole[keyof typeof SystemRole])) {
    return NextResponse.json({ error: "Forbidden — wymagana rola: Zarząd lub COO." }, { status: 403 });
  }

  // Rate limit: max 20 new users per hour per admin (prevent bulk account creation)
  const rl = checkRateLimit(`admin:create-user:${session.user.id}`, { limit: 20, windowMs: 60 * 60 * 1000 });
  if (!rl.allowed) {
    return NextResponse.json({ error: "Zbyt wiele żądań. Spróbuj ponownie za godzinę." }, { status: 429 });
  }

  const body = await req.json();
  const { fullName, email, systemRole, hourlyCostRatePln, dailyCapacityHours } = body;

  // Validation
  if (!fullName?.trim()) return NextResponse.json({ error: "Imię i Nazwisko jest wymagane." }, { status: 400 });
  if (!validateName(fullName)) return NextResponse.json({ error: "Imię i Nazwisko może zawierać tylko litery (w tym polskie) i myślnik — bez cyfr." }, { status: 422 });
  if (!email?.trim()) return NextResponse.json({ error: "Adres e-mail jest wymagany." }, { status: 400 });
  if (!validateEmail(email)) return NextResponse.json({ error: "Podaj prawidłowy adres e-mail." }, { status: 422 });
  if (!systemRole) return NextResponse.json({ error: "Rola w systemie jest wymagana." }, { status: 400 });
  if (!VALID_ROLES.includes(systemRole)) return NextResponse.json({ error: "Nieprawidłowa rola w systemie." }, { status: 422 });

  // Check email uniqueness
  const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (existing) return NextResponse.json({ error: `Adres e-mail ${email} jest już zajęty przez innego pracownika.` }, { status: 409 });

  const tempPassword = generateTempPassword();
  const passwordHash = await bcrypt.hash(tempPassword, 14); // 14 rounds = ~1s on modern hardware

  const user = await prisma.user.create({
    data: {
      fullName: fullName.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      systemRole,
      hourlyCostRatePln: hourlyCostRatePln ? parseFloat(hourlyCostRatePln) : null,
      dailyCapacityHours: dailyCapacityHours ? parseFloat(dailyCapacityHours) : 6.5,
      isActive: true,
    },
    select: { id: true, fullName: true, email: true, systemRole: true, isActive: true },
  });

  // Send invitation email (logs to console in DEV, no-op in PROD without provider)
  const loginUrl = process.env.AUTH_URL ?? "http://localhost:3000/login";
  await sendUserInvitation({ to: user.email, fullName: user.fullName, tempPassword, loginUrl }).catch(
    (err) => console.error("[users/create] Email send failed:", err)
  );

  return NextResponse.json({ user, tempPassword }, { status: 201 });
}
