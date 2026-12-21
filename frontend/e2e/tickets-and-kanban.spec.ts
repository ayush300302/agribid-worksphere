import { expect, test } from "@playwright/test";
import { E2E_ACCOUNTS, loginAs, trackRuntimeErrors } from "./helpers";

test.describe("Tickets List & Square UI Kanban Board", () => {
  test("renders compact List toolbar, Filter/Sort popovers, GitHub badge, and Kanban Board", async ({
    page,
  }) => {
    const { pageErrors, serverErrors } = trackRuntimeErrors(page);
    await loginAs(page, E2E_ACCOUNTS.pm);

    await page.goto("/dashboard/tickets");
    await expect(
      page.getByRole("main").getByRole("heading", { name: "Tickets" }),
    ).toBeVisible();
    await expect(
      page.getByRole("main").getByRole("link", { name: /^GitHub/ }),
    ).toBeVisible();

    // Compact List View Filter & Sort Popovers
    await page.getByRole("button", { name: /^Filter/ }).click();
    await expect(page.getByText("Assigned to Me")).toBeVisible();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: /^Sort/ }).click();
    await expect(page.getByText("Created Date")).toBeVisible();
    await page.keyboard.press("Escape");

    // Switch to Board (Kanban) View
    await page.getByRole("button", { name: "Board" }).click();
    await expect(page.getByText("Backlog").first()).toBeVisible();
    await expect(page.getByText("To Do").first()).toBeVisible();
    await expect(page.getByText("In Progress").first()).toBeVisible();
    await expect(page.getByText("In Review").first()).toBeVisible();
    await expect(page.getByText("Testing").first()).toBeVisible();
    await expect(page.getByText("Done").first()).toBeVisible();

    // Kanban Filter Popover
    await page.getByRole("button", { name: /^Filter/ }).click();
    await expect(page.getByText("All priorities")).toBeVisible();
    await expect(page.getByText("All assignees")).toBeVisible();
    await page.keyboard.press("Escape");

    expect(pageErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });
});
