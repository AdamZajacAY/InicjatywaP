import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const USERS = [
  { email: "admin@inicjatywaprojektowa.pl",     fullName: "Adam Zarządca",       systemRole: "BOARD_OWNER"        as const, password: "Admin2026!" },
  { email: "coo@inicjatywaprojektowa.pl",        fullName: "Marek Kowalski",      systemRole: "COO"                as const, password: "Haslo2026!" },
  { email: "bd@inicjatywaprojektowa.pl",         fullName: "Anna Nowak",          systemRole: "BD_LEADER"          as const, password: "Haslo2026!" },
  { email: "pm@inicjatywaprojektowa.pl",         fullName: "Piotr Wiśniewski",    systemRole: "PROJECT_COORDINATOR" as const, password: "Haslo2026!" },
  { email: "architect@inicjatywaprojektowa.pl",  fullName: "Katarzyna Zielińska", systemRole: "ARCHITECT"          as const, password: "Haslo2026!" },
  { email: "qc@inicjatywaprojektowa.pl",         fullName: "Tomasz Dąbrowski",    systemRole: "QUALITY_CONTROLLER" as const, password: "Haslo2026!" },
];

async function main() {
  for (const u of USERS) {
    const passwordHash = await bcrypt.hash(u.password, 12);
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { fullName: u.fullName, systemRole: u.systemRole },
      create: { email: u.email, fullName: u.fullName, passwordHash, systemRole: u.systemRole, isActive: true },
    });
    console.log(`✅ ${user.systemRole.padEnd(20)} ${user.fullName} (${user.email})`);
  }
  console.log("\nWszystkie konta — hasło: Haslo2026! (poza adminem: Admin2026!)");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
