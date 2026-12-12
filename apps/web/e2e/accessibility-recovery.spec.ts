import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectNoA11yViolations(page: Page, state: string) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(result.violations, `${state}: ${JSON.stringify(result.violations.map(({ id, impact, description, nodes }) => ({
    id, impact, description, nodes: nodes.map(node => ({ target: node.target, summary: node.failureSummary })),
  })), null, 2)}`).toEqual([]);
}

test("empty, authorization, and recoverable error states have no axe WCAG 2.1 A/AA violations", async ({ page }) => {
  await page.setViewportSize({ width: 334, height: 796 });

  await page.route("**/api/echoa/progress", route => route.fulfill({ status: 401 }));
  await page.goto("/evolucao");
  await expect(page.locator("p[role='alert']")).toContainText("Entre na sua conta");
  await expect(page.getByRole("link", { name: "Entrar" })).toBeVisible();
  await expectNoA11yViolations(page, "/evolucao · unauthorized");

  await page.route("**/api/echoa/achievements", route => route.fulfill({
    status: 200, contentType: "application/json", body: "[]",
  }));
  await page.goto("/conquistas");
  await expect(page.getByRole("status")).toContainText("Nenhum marco disponível ainda");
  await expectNoA11yViolations(page, "/conquistas · empty");

  let vocabularyRecovered = false;
  await page.route("**/api/echoa/vocabulary/reviews", route => vocabularyRecovered
    ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ cards: [] }) })
    : route.fulfill({ status: 503 }));
  await page.goto("/vocabulario");
  await expect(page.locator("[role='alert'] h2")).toContainText("Não foi possível carregar a fila");
  await expectNoA11yViolations(page, "/vocabulario · recoverable error");
  vocabularyRecovered = true;
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(page.getByRole("status")).toContainText("Sua fila está em dia");
  await expectNoA11yViolations(page, "/vocabulario · empty queue after retry");

  let goalsRecovered = false;
  await page.route("**/api/echoa/goals", route => goalsRecovered
    ? route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({
        weekStartsAt: "2026-12-07", dailyMinutesTarget: 30, weeklyActiveDaysTarget: 4,
        dailyMinutesCompleted: 0, weeklyActiveDaysCompleted: 0, activeDays: [],
      }),
    })
    : route.fulfill({ status: 503 }));
  await page.goto("/metas");
  await expect(page.locator("p[role='alert']")).toContainText("Não foi possível carregar suas metas");
  await expectNoA11yViolations(page, "/metas · recoverable error");
  goalsRecovered = true;
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(page.getByRole("heading", { name: "Sua meta semanal" })).toBeVisible();
  await expectNoA11yViolations(page, "/metas · recovered");

  await page.route("**/api/echoa/music/catalog", route => route.fulfill({ status: 401 }));
  await page.goto("/musicas");
  await expect(page.locator("[role='alert'] h2")).toContainText("Entre para acessar Música");
  await expect(page.getByRole("link", { name: "Entrar" })).toBeVisible();
  await expectNoA11yViolations(page, "/musicas · unauthorized");
});
