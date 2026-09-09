import type { Page } from "@playwright/test";

const CREDENTIALS = {
  BOARD_OWNER: { email: "admin@inicjatywaprojektowa.pl", password: "Admin2026!" },
  COO:         { email: "coo@inicjatywaprojektowa.pl",   password: "Haslo2026!" },
  BD_LEADER:   { email: "bd@inicjatywaprojektowa.pl",    password: "Haslo2026!" },
  PROJECT_COORDINATOR: { email: "pm@inicjatywaprojektowa.pl", password: "Haslo2026!" },
  ARCHITECT:   { email: "architect@inicjatywaprojektowa.pl", password: "Haslo2026!" },
  QUALITY_CONTROLLER: { email: "qc@inicjatywaprojektowa.pl", password: "Haslo2026!" },
} as const;

export type RoleName = keyof typeof CREDENTIALS;

export async function loginAs(page: Page, role: RoleName) {
  const { email, password } = CREDENTIALS[role];
  await page.goto("/login");
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  // Wait for redirect to dashboard
  await page.waitForURL("**/dashboard", { timeout: 10_000 });
}
