import { expect, type Page } from "@playwright/test";

export const E2E_ACCOUNTS = {
  admin: {
    email: process.env.E2E_ADMIN_EMAIL || "e2e.admin@agribid.com",
    password: process.env.E2E_ADMIN_PASSWORD || "Admin@1234",
  },
  pm: {
    email: process.env.E2E_PM_EMAIL || "e2e.pm@agribid.com",
    password: process.env.E2E_PM_PASSWORD || "Manager@1234",
  },
  developer: {
    email: process.env.E2E_DEV_EMAIL || "e2e.dev@agribid.com",
    password: process.env.E2E_DEV_PASSWORD || "Developer@1234",
  },
  tester: {
    email: process.env.E2E_TESTER_EMAIL || "e2e.tester@agribid.com",
    password: process.env.E2E_TESTER_PASSWORD || "Tester@1234",
  },
};

export async function loginAs(
  page: Page,
  credentials: { email: string; password: string },
) {
  await page.goto("/login");
  await page.locator("#email").fill(credentials.email);
  await page.locator("#password").fill(credentials.password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

export function trackRuntimeErrors(page: Page) {
  const pageErrors: string[] = [];
  const serverErrors: string[] = [];

  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });

  page.on("response", (res) => {
    if (res.status() >= 500) {
      serverErrors.push(`${res.status()} ${res.url()}`);
    }
  });

  return { pageErrors, serverErrors };
}
