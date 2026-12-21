import { expect, test } from "@playwright/test";
import { E2E_ACCOUNTS, loginAs } from "./helpers";

function isoDaysFromToday(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString("en-CA");
}

test.describe("Sprint Lifecycle E2E", () => {
  test("PM creates, starts, and completes a sprint", async ({ page }) => {
    const sprintName = `PW Sprint ${Date.now()}`;
    await loginAs(page, E2E_ACCOUNTS.pm);
    await page.goto("/dashboard/sprints");

    await page.getByRole("button", { name: "Create Sprint" }).click();

    const modal = page.locator("div.fixed.inset-0").last();
    const projectSelect = modal.locator("select").first();
    const e2eOption = projectSelect.locator("option", { hasText: /E2E/ }).first();
    const e2eValue = await e2eOption.getAttribute("value");
    if (!e2eValue) {
      throw new Error("E2E project option not found in Create Sprint modal");
    }
    await projectSelect.selectOption(e2eValue);

    await modal.getByPlaceholder("e.g. Sprint 3 — Core Views").fill(sprintName);
    await modal
      .getByPlaceholder("What should this sprint achieve?")
      .fill("Playwright end-to-end sprint lifecycle test");

    const dateInputs = modal.locator('input[type="date"]');
    await dateInputs.nth(0).fill(isoDaysFromToday(0));
    await dateInputs.nth(1).fill(isoDaysFromToday(7));

    await modal.getByRole("button", { name: "Create Sprint" }).click();

    const sprintCard = page.locator("div.overflow-hidden.rounded-xl", {
      has: page.getByRole("heading", { name: sprintName }),
    });
    await expect(sprintCard).toBeVisible();
    await expect(sprintCard.getByText("Planning")).toBeVisible();

    // Start Sprint
    await sprintCard.getByRole("button", { name: "Start Sprint" }).click();
    await expect(sprintCard.getByText("Active")).toBeVisible();

    // Complete Sprint
    await sprintCard.getByRole("button", { name: "Complete Sprint" }).click();
    const completeModal = page.locator("div.fixed.inset-0").last();
    await completeModal.getByRole("button", { name: "Complete Sprint" }).click();
    await expect(sprintCard.getByText("Completed")).toBeVisible();
  });
});
