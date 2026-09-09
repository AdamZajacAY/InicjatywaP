import { test, expect } from "@playwright/test";
import { loginAs } from "./helpers";

test.describe("CRM — tworzenie i konwersja leada", () => {

  test("BD_LEADER może dodać nową szansę sprzedaży", async ({ page }) => {
    await loginAs(page, "BD_LEADER");
    await page.goto("/crm");
    await page.waitForSelector("[data-testid='crm-page'], main", { timeout: 10_000 });

    // Kliknij przycisk dodawania (pipeline tab)
    const addBtn = page.getByText(/Nowa Szansa|Nowy lead/i).first();
    await addBtn.click();

    // Formularz powinien być widoczny
    await expect(page.locator('input[placeholder*="Tytuł"], input[placeholder*="szansa"], textarea').first()).toBeVisible({ timeout: 5_000 });
  });

  test("Strona CRM ładuje się bez błędów 500", async ({ page }) => {
    await loginAs(page, "BD_LEADER");
    const resp = await page.goto("/crm");
    expect(resp?.status()).toBeLessThan(400);
    await expect(page.locator("main")).toBeVisible();
  });
});
