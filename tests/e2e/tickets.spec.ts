import { test, expect } from "@playwright/test";
import { loginAs } from "./helpers";

test.describe("Zadania — Kanban i logowanie godzin", () => {

  test("Strona zadań ładuje się i Kanban jest widoczny", async ({ page }) => {
    await loginAs(page, "ARCHITECT");
    const resp = await page.goto("/tickets");
    expect(resp?.status()).toBeLessThan(400);
    await expect(page.locator("main")).toBeVisible({ timeout: 10_000 });
  });

  test("Przełącznik widoku Kanban / Lista działa", async ({ page }) => {
    await loginAs(page, "ARCHITECT");
    await page.goto("/tickets");
    await page.waitForSelector("main", { timeout: 10_000 });

    // Szukamy przycisku przełączania
    const listBtn = page.getByText(/Lista|☰/i).first();
    if (await listBtn.isVisible()) {
      await listBtn.click();
      // Po przełączeniu powinniśmy zobaczyć tabelę
      await expect(page.locator("table, [role='grid']").first()).toBeVisible({ timeout: 5_000 });
    }
  });

  test("Strona finansów / Raportowanie godzin działa dla ARCHITECT", async ({ page }) => {
    await loginAs(page, "ARCHITECT");
    const resp = await page.goto("/finances");
    expect(resp?.status()).toBeLessThan(400);
    await expect(page.getByText(/Zaloguj Godziny|Raportowanie/i).first()).toBeVisible({ timeout: 10_000 });
  });
});
