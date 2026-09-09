import { test, expect } from "@playwright/test";
import { loginAs } from "./helpers";

test.describe("Login — każda rola trafia na właściwy dashboard", () => {

  test("BOARD_OWNER widzi Command Center", async ({ page }) => {
    await loginAs(page, "BOARD_OWNER");
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.locator("h1, [data-testid='page-title']").first()).toBeVisible();
  });

  test("BD_LEADER trafia na dashboard i widzi nawigację CRM", async ({ page }) => {
    await loginAs(page, "BD_LEADER");
    await expect(page).toHaveURL(/\/dashboard/);
    // BD_LEADER powinien widzieć link CRM w sidebarze
    await expect(page.getByText("CRM")).toBeVisible();
  });

  test("PROJECT_COORDINATOR widzi sekcję Projekty", async ({ page }) => {
    await loginAs(page, "PROJECT_COORDINATOR");
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText("Projekty")).toBeVisible();
  });

  test("ARCHITECT widzi swoje zadania", async ({ page }) => {
    await loginAs(page, "ARCHITECT");
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText("Zadania")).toBeVisible();
  });

  test("Błędne hasło — komunikat błędu", async ({ page }) => {
    await page.goto("/login");
    await page.fill('input[type="email"]', "admin@inicjatywaprojektowa.pl");
    await page.fill('input[type="password"]', "zle-haslo");
    await page.click('button[type="submit"]');
    await expect(page.locator('[role="alert"], .text-red, [data-error]').first()).toBeVisible({ timeout: 5_000 });
  });

  test("Niezalogowany → przekierowanie do /login", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });
});
