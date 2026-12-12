import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectNoA11yViolations(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(result.violations.map(({ id, impact, nodes }) => ({
    id, impact, targets: nodes.map(node => node.target),
  }))).toEqual([]);
}

test("@synthetic saved interface preference localizes pages and survives reload", async ({ page, request }) => {
  test.skip(process.env.ECHOA_TEST_AGENDA_FIXTURE !== "1" || process.env.ECHOA_TEST_UI_LANGUAGE !== "en-US",
    "run with the isolated synthetic API and ECHOA_TEST_UI_LANGUAGE=en-US");
  test.setTimeout(60_000);
  const reset = await request.post("http://127.0.0.1:5069/__test/reset-language");
  expect(reset.status()).toBe(204);

  const baseURL = test.info().project.use.baseURL ?? "http://localhost:3001";
  await page.context().addCookies([{
    name: "echoa.auth",
    value: "agenda-synthetic-session",
    url: baseURL,
  }]);

  for (const viewport of [{ width: 334, height: 796 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
    await expect(page.getByRole("heading", { name: "Keep learning" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Lessons" })).toBeVisible();
    await expect(page.getByRole("link", { name: "AI Tutor" })).toBeVisible();
    await expectNoA11yViolations(page);
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
  }

  await page.goto("/perfil");
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
  await expect(page.getByRole("heading", { name: "Profile and preferences" })).toBeVisible();
  await expect(page.getByLabel("Interface language")).toHaveValue("en-US");
  await page.getByLabel("Interface language").selectOption("pt-BR");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByRole("status").getByText("Preferências salvas.")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");

  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(page.getByRole("heading", { name: "Continue evoluindo" })).toBeVisible();
});
