import { expect, test } from "@playwright/test";

test("paused account access explains the restriction without sending credentials", async ({ page }) => {
  let loginRequests = 0;
  await page.route("**/api/echoa/auth/login?*", async (route) => {
    loginRequests++;
    await route.abort();
  });
  await page.route("**/api/echoa/auth/csrf", (route) => route.fulfill({
    status: 503,
    json: { error: "auth_not_enabled" },
  }));

  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill("echoa-test@example.com");
  await page.getByLabel("Senha", { exact: true }).fill("SyntheticPassword2026");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();

  await expect(page.getByRole("status")).toContainText("Acesso a contas ainda não liberado");
  expect(loginRequests).toBe(0);
});
