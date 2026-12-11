import { expect, test } from "@playwright/test";

const evidenceAt = (daysAgo: number) =>
  new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

test("tutor requests recent progress only after opt-in and clears the suggestion when disabled", async ({ page }) => {
  let progressRequests = 0;
  await page.route("**/api/echoa/progress", async route => {
    progressRequests += 1;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        recentEvidence: [
          { skill: "Grammar", difficulty: 1, correct: false, observedAt: evidenceAt(1) },
          { skill: "Grammar", difficulty: 1, correct: false, observedAt: evidenceAt(7) },
        ],
      }),
    });
  });

  await page.goto("/tutor");
  const historyOptIn = page.getByRole("checkbox", { name: "Usar meu histórico recente para sugerir uma simulação" });
  await expect(historyOptIn).not.toBeChecked();
  expect(progressRequests).toBe(0);

  await historyOptIn.check();
  await expect(page.getByText(/Os 2 resultados recentes de gramática/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Ontem/ })).toContainText("Sugestão");
  expect(progressRequests).toBe(1);

  await historyOptIn.uncheck();
  await expect(page.getByText(/Os 2 resultados recentes de gramática/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Ontem/ })).toBeVisible();
  expect(progressRequests).toBe(1);
});

test("tutor keeps generic scenarios available when progress cannot be loaded", async ({ page }) => {
  await page.route("**/api/echoa/progress", route => route.fulfill({ status: 503 }));
  await page.goto("/tutor");

  await page.getByRole("checkbox", { name: "Usar meu histórico recente para sugerir uma simulação" }).check();

  await expect(page.getByText("Não foi possível carregar seu histórico. Você ainda pode escolher qualquer cenário.")).toBeVisible();
  await expect(page.getByRole("button", { name: /No café/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Ontem/ })).toBeVisible();
});

test("tutor opt-in and scenario choices fit a narrow mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 334, height: 796 });
  await page.goto("/tutor");

  await expect(page.getByRole("checkbox", { name: "Usar meu histórico recente para sugerir uma simulação" })).toBeVisible();
  await expect(page.getByRole("button", { name: /No café/ })).toBeVisible();
  const overflowsHorizontally = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflowsHorizontally).toBe(false);
});
