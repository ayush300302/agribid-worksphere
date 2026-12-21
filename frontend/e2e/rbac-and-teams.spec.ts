import { expect, test } from "@playwright/test";
import { E2E_ACCOUNTS, loginAs, trackRuntimeErrors } from "./helpers";

test.describe("RBAC & Teams Directory", () => {
  test("Admin sees User Management and Square UI Teams directory", async ({
    page,
  }) => {
    const { pageErrors, serverErrors } = trackRuntimeErrors(page);
    await loginAs(page, E2E_ACCOUNTS.admin);

    const sidebar = page.getByRole("navigation", {
      name: "Sidebar Navigation",
    });
    await expect(sidebar.getByRole("link", { name: "User Management" })).toBeVisible();

    await page.goto("/dashboard/teams");
    await expect(page.getByRole("heading", { name: "Teams" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Filter" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Display" })).toBeVisible();

    // Open Display popover and toggle column visibility
    await page.getByRole("button", { name: "Display" }).click();
    await expect(page.getByText("Visible columns & details")).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });

  test("Developer cannot see User Management in sidebar", async ({ page }) => {
    await loginAs(page, E2E_ACCOUNTS.developer);
    const sidebar = page.getByRole("navigation", {
      name: "Sidebar Navigation",
    });
    await expect(sidebar.getByRole("link", { name: "Tickets" })).toBeVisible();
    await expect(
      sidebar.getByRole("link", { name: "User Management" }),
    ).toHaveCount(0);
  });
});
