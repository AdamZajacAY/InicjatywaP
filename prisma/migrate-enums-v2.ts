/**
 * Migracja enumów do nowego frameworku PMO/CSO.
 * Mapuje stare wartości na nowe przed usunięciem starych.
 *
 * Mapowania:
 * LeadStatus:    QUALIFICATION→INQUIRY, BUSINESS_CONSULTATION→CONTACT_MADE,
 *                OFFER_PREPARATION→PRICING, ACCEPTED→NEGOTIATION,
 *                CONTRACT_SIGNED→WON, REJECTED→LOST
 * ProjectStatus: PLANNING→CONTRACTED, ACTIVE→CONCEPT, COMPLETED→CLOSED_COMPLETED,
 *                WARRANTY→CONSTRUCTION
 * TicketStatus:  TODO→BACKLOG, REVIEW→INTERNAL_REVIEW, VERIFY→CLIENT_REVIEW,
 *                STOPPED→CANCELLED, DONE→APPROVED
 */
import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function step(label: string, sql: string) {
  try {
    await prisma.$executeRawUnsafe(sql);
    console.log(`  ✓ ${label}`);
  } catch (e: unknown) {
    const msg = (e as { message?: string }).message ?? String(e);
    if (msg.includes("already exists") || msg.includes("does not exist")) {
      console.log(`  ↷ ${label} (skipped — already done)`);
    } else {
      throw e;
    }
  }
}

async function main() {
  console.log("\n🔧 Migracja enumów PMO/CSO v2\n");

  // ── 1. Dodaj nowe wartości LeadStatus ────────────────────────────────────
  console.log("1. LeadStatus — dodawanie nowych wartości...");
  for (const v of ["INQUIRY","CONTACT_MADE","ANALYSIS","PRICING","NEGOTIATION","WON","LOST","SUSPENDED"]) {
    await step(`ADD ${v}`, `ALTER TYPE "LeadStatus" ADD VALUE IF NOT EXISTS '${v}'`);
  }

  // ── 2. Migruj istniejące LeadStatus wiersze ───────────────────────────────
  console.log("\n2. LeadStatus — migracja danych...");
  const leadMappings = [
    ["QUALIFICATION", "INQUIRY"], ["BUSINESS_CONSULTATION", "CONTACT_MADE"],
    ["OFFER_PREPARATION", "PRICING"], ["ACCEPTED", "NEGOTIATION"],
    ["CONTRACT_SIGNED", "WON"], ["REJECTED", "LOST"],
  ];
  for (const [from, to] of leadMappings) {
    await step(`${from} → ${to}`,
      `UPDATE "Lead" SET status = '${to}'::text::"LeadStatus" WHERE status = '${from}'::text::"LeadStatus"`
    );
  }

  // ── 3. Dodaj nowe wartości ProjectStatus ──────────────────────────────────
  console.log("\n3. ProjectStatus — dodawanie nowych wartości...");
  for (const v of ["INQUIRY","PRICING","NEGOTIATION","CONTRACTED","CONCEPT","BUILDING_PERMIT","AWAITING_PERMIT","EXECUTIVE_DESIGN","TENDER","CONSTRUCTION","CLOSED_COMPLETED","CLOSED_RESIGNED"]) {
    await step(`ADD ${v}`, `ALTER TYPE "ProjectStatus" ADD VALUE IF NOT EXISTS '${v}'`);
  }

  // ── 4. Migruj istniejące ProjectStatus wiersze ───────────────────────────
  console.log("\n4. ProjectStatus — migracja danych...");
  const projectMappings = [
    ["PLANNING", "CONTRACTED"], ["ACTIVE", "CONCEPT"],
    ["COMPLETED", "CLOSED_COMPLETED"], ["WARRANTY", "CONSTRUCTION"],
  ];
  for (const [from, to] of projectMappings) {
    await step(`${from} → ${to}`,
      `UPDATE "Project" SET status = '${to}'::text::"ProjectStatus" WHERE status = '${from}'::text::"ProjectStatus"`
    );
  }

  // ── 5. Dodaj nowe wartości SprintStatus ───────────────────────────────────
  console.log("\n5. SprintStatus — dodawanie nowych wartości...");
  for (const v of ["INTERNAL_REVIEW","CLIENT_REVIEW","REVISIONS","APPROVED","SUSPENDED"]) {
    await step(`ADD ${v}`, `ALTER TYPE "SprintStatus" ADD VALUE IF NOT EXISTS '${v}'`);
  }

  // ── 6. Dodaj nowe wartości TicketStatus ───────────────────────────────────
  console.log("\n6. TicketStatus — dodawanie nowych wartości...");
  for (const v of ["BACKLOG","PLANNED","IN_PROGRESS","BLOCKED","INTERNAL_REVIEW","INTERNAL_REVISIONS","CLIENT_REVIEW","CLIENT_REVISIONS","APPROVED","ARCHIVED","CANCELLED"]) {
    await step(`ADD ${v}`, `ALTER TYPE "TicketStatus" ADD VALUE IF NOT EXISTS '${v}'`);
  }

  // ── 7. Migruj istniejące TicketStatus wiersze ────────────────────────────
  console.log("\n7. TicketStatus — migracja danych...");
  const ticketMappings = [
    ["TODO", "BACKLOG"], ["REVIEW", "INTERNAL_REVIEW"],
    ["VERIFY", "CLIENT_REVIEW"], ["STOPPED", "CANCELLED"], ["DONE", "APPROVED"],
  ];
  for (const [from, to] of ticketMappings) {
    await step(`${from} → ${to}`,
      `UPDATE "Ticket" SET status = '${to}'::text::"TicketStatus" WHERE status = '${from}'::text::"TicketStatus"`
    );
  }

  // ── 8. Dodaj nowe enumy całkowicie nowe ──────────────────────────────────
  console.log("\n8. Nowe enumy (RagStatus, ClientStatus, itp.)...");
  const newEnums = [
    `CREATE TYPE "RagStatus" AS ENUM ('GREEN','AMBER','RED')`,
    `CREATE TYPE "ClientStatus" AS ENUM ('PROSPEKT','AKTYWNY','STALY','NIEAKTYWNY','UTRACONY')`,
    `CREATE TYPE "CompanySegment" AS ENUM ('STRATEGICZNY','KLUCZOWY','STANDARDOWY','JEDNORAZOWY')`,
    `CREATE TYPE "CompanySubjectType" AS ENUM ('DEVELOPER_PRYWATNY','FUNDUSZ_INWESTYCYJNY','SAMORZAD','ADMINISTRACJA_RZADOWA','UCZELNIA','PODMIOT_LECZNICZY','SPOLKA_SKARBU_PANSTWA','KOSCIOL','STOWARZYSZENIE','INWESTOR_INDYWIDUALNY')`,
    `CREATE TYPE "ContactProjectRole" AS ENUM ('INWESTOR','WLASCICIEL','PELNOMOCNIK_INWESTORA','PROJECT_MANAGER_INWESTORA','UZYTKOWNIK','INSTYTUCJA_FINANSUJACA','GENERALNY_WYKONAWCA','PODWYKONAWCA','INSPEKTOR_NADZORU','ORGAN_ADMINISTRACJI','ZARZADCA_NIERUCHOMOSCI')`,
    `CREATE TYPE "DecisionLevel" AS ENUM ('DECYDENT','WPLYW','OPINIUJACY','WYKONAWCZY','INFORMACYJNY')`,
    `CREATE TYPE "ContactAttitude" AS ENUM ('PROMOTER','NEUTRALNY','SCEPTYCZNY','BLOKER')`,
    `CREATE TYPE "ForecastType" AS ENUM ('COMMIT','BEST_CASE','PIPELINE','OMIT')`,
    `CREATE TYPE "ProcurementMode" AS ENUM ('BEZPOSREDNIE','PRZETARG_NIEOGR','PRZETARG_OGRANICZ','KONKURS','NEGOCJACJE')`,
    `CREATE TYPE "AdminDecisionType" AS ENUM ('WZ','PNB','ZRID','OTHER')`,
    `CREATE TYPE "AdminDecisionStatus" AS ENUM ('NOT_APPLICABLE','PENDING','OBTAINED','REFUSED','APPEAL','EXPIRED')`,
  ];
  for (const sql of newEnums) {
    const typeName = sql.match(/"([^"]+)"/)?.[1] ?? "";
    await step(`CREATE TYPE ${typeName}`, sql);
  }

  // ── 9. Sprawdź wyniki ─────────────────────────────────────────────────────
  const counts = await prisma.$queryRaw<{ status: string; count: bigint }[]>`
    SELECT status::text, COUNT(*) as count FROM "Lead" GROUP BY status
  `;
  console.log("\n✅ Wynik migracji Lead:");
  counts.forEach((r) => console.log(`   ${r.status}: ${r.count}`));

  const pcounts = await prisma.$queryRaw<{ status: string; count: bigint }[]>`
    SELECT status::text, COUNT(*) as count FROM "Project" GROUP BY status
  `;
  console.log("\n✅ Wynik migracji Project:");
  pcounts.forEach((r) => console.log(`   ${r.status}: ${r.count}`));

  console.log("\n✅ Migracja enumów zakończona. Uruchom teraz: npx prisma db push --accept-data-loss");
}

main()
  .catch((e) => { console.error("\n❌ Błąd:", e.message ?? e); process.exit(1); })
  .finally(() => prisma.$disconnect());
