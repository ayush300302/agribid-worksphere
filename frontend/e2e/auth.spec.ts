import { expect, test } from "@playwright/test";
import { E2E_ACCOUNTS, loginAs } from "./helpers";

test.describe("Authentication & Password UI", () => {
  test("redirects unauthenticated users from protected dashboard routes to /login", async ({
    page,
  }) => {
    await page.goto("/dashboard/tickets");
    await expect(page).toHaveURL(/\/login/);
  });

  test("toggles password visibility with the eye icon", async ({ page }) => {
    await page.goto("/login");
    const passwordInput = page.locator("#password");
    await passwordInput.fill("SecretPass123!");

    await expect(passwordInput).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(passwordInput).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password" }).click();
    await expect(passwordInput).toHaveAttribute("type", "password");
  });

  test("rejects invalid login credentials", async ({ page }) => {
    await page.goto("/login");
    await page.locator("#email").fill(E2E_ACCOUNTS.admin.email);
    await page.locator("#password").fill("WrongPassword!999");
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText(/invalid|incorrect|failed/i).first()).toBeVisible();
  });

  test("signs in as Admin and signs out cleanly", async ({ page }) => {
    await loginAs(page, E2E_ACCOUNTS.admin);
    await expect(
      page.getByRole("navigation", { name: "Sidebar Navigation" }),
    ).toBeVisible();

    // Open profile menu in top header and click Logout
    await page.locator('header button[aria-haspopup="menu"]').click();
    await page.getByRole("menuitem", { name: "Logout" }).click();
    await expect(page).toHaveURL(/\/login/);
  });
});
