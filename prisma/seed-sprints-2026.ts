/**
 * Generuje 52 tygodniowe sprinty (Pon–Pt) na rok 2026.
 * Sprinty globalne (projectId = null) — firmowy kalendarz pracy.
 *
 * Uruchomienie: npx tsx --env-file=.env prisma/seed-sprints-2026.ts
 */
import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const MONTHS_PL = [
  "Sty", "Lut", "Mar", "Kwi", "Maj", "Cze",
  "Lip", "Sie", "Wrz", "Paź", "Lis", "Gru",
];

function formatDate(d: Date): string {
  return `${d.getDate()} ${MONTHS_PL[d.getMonth()]}`;
}

/**
 * Generates Mon–Fri sprint pairs for a given year.
 * Starts from the first Monday of the year (or Jan 1 if it's a Monday).
 */
function generateWeeklySprintsForYear(year: number) {
  const sprints: {
    name: string;
    weekNumber: number;
    year: number;
    startDate: Date;
    endDate: Date;
    isActive: boolean;
  }[] = [];

  // Find first Monday of the year
  const jan1 = new Date(year, 0, 1);
  const dayOfWeek = jan1.getDay(); // 0=Sun, 1=Mon…
  const daysUntilMonday = dayOfWeek === 0 ? 1 : dayOfWeek === 1 ? 0 : 8 - dayOfWeek;
  const firstMonday = new Date(year, 0, 1 + daysUntilMonday);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let weekNum = 1;
  let current = new Date(firstMonday);

  while (current.getFullYear() <= year) {
    const monday = new Date(current);
    monday.setHours(0, 0, 0, 0);

    const friday = new Date(current);
    friday.setDate(current.getDate() + 4);
    friday.setHours(23, 59, 59, 999);

    // Stop if this week extends into next year for the last sprint
    if (monday.getFullYear() > year) break;

    const label =
      monday.getMonth() === friday.getMonth()
        ? `${monday.getDate()}–${friday.getDate()} ${MONTHS_PL[monday.getMonth()]} ${year}`
        : `${formatDate(monday)}–${formatDate(friday)} ${year}`;

    const sprintName = `S${year}-W${String(weekNum).padStart(2, "0")} · ${label}`;

    // isActive = sprint containing today
    const isActive = today >= monday && today <= friday;

    sprints.push({
      name: sprintName,
      weekNumber: weekNum,
      year,
      startDate: monday,
      endDate: friday,
      isActive,
    });

    weekNum++;
    current.setDate(current.getDate() + 7);
  }

  return sprints;
}

async function main() {
  const YEAR = 2026;

  // Remove existing global sprints for 2026 to avoid duplicates
  const deleted = await prisma.sprint.deleteMany({
    where: { year: YEAR, projectId: null },
  });
  if (deleted.count > 0) {
    console.log(`🗑  Usunięto ${deleted.count} istniejących sprintów ${YEAR}`);
  }

  const sprints = generateWeeklySprintsForYear(YEAR);

  // Batch insert
  await prisma.sprint.createMany({
    data: sprints.map((s) => ({
      name: s.name,
      weekNumber: s.weekNumber,
      year: s.year,
      startDate: s.startDate,
      endDate: s.endDate,
      isActive: s.isActive,
      projectId: null, // globalne — brak przypisania do projektu
    })),
    skipDuplicates: true,
  });

  // Show summary
  const current = sprints.find((s) => s.isActive);
  console.log(`\n✅ Wygenerowano ${sprints.length} sprintów na rok ${YEAR}`);
  console.log(`   Pierwszy: ${sprints[0].name}`);
  console.log(`   Ostatni:  ${sprints[sprints.length - 1].name}`);
  if (current) {
    console.log(`\n🟢 Aktualny sprint: ${current.name}`);
  }
  console.log(`\nSprinty są globalne (firmowe) — przypisz zadania przez panel zadania lub projekt.`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
