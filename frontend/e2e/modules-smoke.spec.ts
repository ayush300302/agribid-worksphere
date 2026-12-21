import { expect, test } from "@playwright/test";
import { E2E_ACCOUNTS, loginAs, trackRuntimeErrors } from "./helpers";

const CORE_ROUTES = [
  "/dashboard",
  "/dashboard/my-work",
  "/dashboard/notifications",
  "/dashboard/projects",
  "/dashboard/backlog",
  "/dashboard/sprints",
  "/dashboard/calendar",
  "/dashboard/reports",
  "/dashboard/github",
  "/dashboard/settings",
];

test.describe("Core Dashboard Modules Smoke", () => {
  test("all primary workspace modules load cleanly without runtime or 5xx errors", async ({
    page,
  }) => {
    const { pageErrors, serverErrors } = trackRuntimeErrors(page);
    await loginAs(page, E2E_ACCOUNTS.pm);

    for (const route of CORE_ROUTES) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      await expect(page).toHaveURL(new RegExp(route.replace("/", "\\/")));
    }

    expect(pageErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });
});
