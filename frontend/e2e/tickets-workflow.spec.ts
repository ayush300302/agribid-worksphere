import { expect, test, type Locator, type Page } from "@playwright/test";
import { E2E_ACCOUNTS, loginAs } from "./helpers";

async function createE2ETicket(page: Page, title: string, status = "To Do") {
  await page.getByRole("button", { name: "Create Ticket" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  const projectSelect = dialog.locator('select[name="project_id"]');
  const e2eOption = projectSelect.locator("option", { hasText: /E2E/ }).first();
  const e2eValue = await e2eOption.getAttribute("value");
  if (!e2eValue) {
    throw new Error("E2E project option not found in Create Ticket modal");
  }
  await projectSelect.selectOption(e2eValue);

  await dialog.locator('input[name="title"]').fill(title);
  await dialog.locator('select[name="status"]').selectOption(status);
  await dialog.getByRole("button", { name: "Create Ticket" }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByRole("link", { name: title })).toBeVisible();
}

async function archiveTicketFromList(page: Page, title: string) {
  const row = page.locator("tbody tr", { hasText: title });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Archive (soft delete) ticket" }).click();
  await page.getByRole("button", { name: "Archive Ticket" }).click();
  await expect(row).toHaveCount(0);
}

function kanbanColumn(page: Page, statusLabel: string): Locator {
  return page
    .locator("div.flex.h-full.min-h-0.flex-col.rounded-xl")
    .filter({
      has: page.locator("span", { hasText: new RegExp(`^${statusLabel}$`) }),
    })
    .first();
}

test.describe("Interactive Tickets, Comments & Kanban Workflow", () => {
  test("creates a ticket, posts a comment with Enter, and soft-deletes it", async ({
    page,
  }) => {
    const title = `PW E2E Ticket ${Date.now()}`;
    await loginAs(page, E2E_ACCOUNTS.pm);
    await page.goto("/dashboard/tickets");

    await createE2ETicket(page, title, "To Do");

    // Open Ticket Detail page and post a comment via Enter
    await page.getByRole("link", { name: title }).click();
    await expect(page).toHaveURL(/\/dashboard\/tickets\/\d+/);

    const commentText = `Automated Playwright verification ${Date.now()}`;
    const commentBox = page.getByPlaceholder(/Write a comment or update/i);
    await commentBox.fill(commentText);
    await commentBox.press("Enter");
    await expect(page.getByText(commentText)).toBeVisible();

    // Return to Tickets List and soft-delete the test ticket
    await page.goto("/dashboard/tickets");
    await archiveTicketFromList(page, title);
  });

  test("validates Kanban drag-and-drop: allows To Do -> In Progress and rejects In Progress -> Done", async ({
    page,
  }) => {
    const title = `PW Kanban ${Date.now()}`;
    await loginAs(page, E2E_ACCOUNTS.pm);
    await page.goto("/dashboard/tickets");

    await createE2ETicket(page, title, "To Do");

    // Switch to Kanban Board
    await page.getByRole("button", { name: "Board" }).click();

    const toDoCol = kanbanColumn(page, "To Do");
    const inProgressCol = kanbanColumn(page, "In Progress");
    const doneCol = kanbanColumn(page, "Done");

    const cardInToDo = toDoCol.locator('[draggable="true"]', { hasText: title });
    await expect(cardInToDo).toBeVisible();

    // Valid transition: To Do -> In Progress
    await cardInToDo.dragTo(inProgressCol);
    const cardInProgress = inProgressCol.locator('[draggable="true"]', {
      hasText: title,
    });
    await expect(cardInProgress).toBeVisible();

    // Invalid transition (skipping In Review & Testing): In Progress -> Done
    await cardInProgress.dragTo(doneCol);
    await expect(
      page.getByText(/cannot|invalid|transition|allowed/i).first(),
    ).toBeVisible();
    await expect(cardInProgress).toBeVisible();
    await expect(
      doneCol.locator('[draggable="true"]', { hasText: title }),
    ).toHaveCount(0);

    // Clean up test ticket from List view
    await page.getByRole("button", { name: "List" }).click();
    await archiveTicketFromList(page, title);
  });
});
