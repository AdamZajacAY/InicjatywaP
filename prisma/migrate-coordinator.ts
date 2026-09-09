/**
 * Raw SQL migration:
 * 1. Add PROJECT_COORDINATOR to SystemRole enum
 * 2. Rename projectManagerId → coordinatorId on Project
 * 3. Add leaderId to Team
 * 4. Fill new columns with BOARD_OWNER user id
 * 5. Update existing PROJECT_MANAGER users → PROJECT_COORDINATOR
 */
import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("🔧 Uruchamiam migrację danych...\n");

  // 1. Add new enum value
  await prisma.$executeRaw`ALTER TYPE "SystemRole" ADD VALUE IF NOT EXISTS 'PROJECT_COORDINATOR'`;
  console.log("✅ 1. Dodano wartość enum PROJECT_COORDINATOR");

  // 2. Add coordinatorId column to Project (nullable)
  await prisma.$executeRaw`ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "coordinatorId" TEXT`;
  console.log("✅ 2. Dodano kolumnę coordinatorId do Project");

  // 3. Add leaderId column to Team (nullable)
  await prisma.$executeRaw`ALTER TABLE "Team" ADD COLUMN IF NOT EXISTS "leaderId" TEXT`;
  console.log("✅ 3. Dodano kolumnę leaderId do Team");

  // 4. Copy projectManagerId → coordinatorId
  await prisma.$executeRaw`UPDATE "Project" SET "coordinatorId" = "projectManagerId" WHERE "coordinatorId" IS NULL`;
  console.log("✅ 4. Skopiowano projectManagerId → coordinatorId");

  // 5. Find BOARD_OWNER to use as fallback leader for teams
  const boardOwner = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM "User" WHERE "systemRole" = 'BOARD_OWNER' LIMIT 1
  `;
  const leaderId = boardOwner[0]?.id;

  if (leaderId) {
    await prisma.$executeRaw`UPDATE "Team" SET "leaderId" = ${leaderId} WHERE "leaderId" IS NULL`;
    console.log(`✅ 5. Uzupełniono leaderId w zespołach (BOARD_OWNER: ${leaderId})`);
  }

  // 6. Update PROJECT_MANAGER users → PROJECT_COORDINATOR
  await prisma.$executeRaw`UPDATE "User" SET "systemRole" = 'PROJECT_COORDINATOR' WHERE "systemRole" = 'PROJECT_MANAGER'`;
  console.log("✅ 6. Zmieniono role PROJECT_MANAGER → PROJECT_COORDINATOR");

  // 7. Add FK constraints
  try {
    await prisma.$executeRaw`
      ALTER TABLE "Project"
      ADD CONSTRAINT "Project_coordinatorId_fkey"
      FOREIGN KEY ("coordinatorId") REFERENCES "User"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE
    `;
    console.log("✅ 7. Dodano FK Project.coordinatorId → User");
  } catch { console.log("   FK Project.coordinatorId już istnieje (OK)"); }

  try {
    await prisma.$executeRaw`
      ALTER TABLE "Team"
      ADD CONSTRAINT "Team_leaderId_fkey"
      FOREIGN KEY ("leaderId") REFERENCES "User"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE
    `;
    console.log("✅ 8. Dodano FK Team.leaderId → User");
  } catch { console.log("   FK Team.leaderId już istnieje (OK)"); }

  console.log("\n✅ Migracja zakończona pomyślnie.");
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
