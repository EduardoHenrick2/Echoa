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

test("goals load errors are announced and can be retried with the keyboard", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/echoa/goals", async route => {
    requests += 1;
    if (requests === 1) return route.fulfill({ status: 503 });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
      weekStartsAt: "2026-12-07", dailyMinutesTarget: 30, weeklyActiveDaysTarget: 4,
      dailyMinutesCompleted: 0, weeklyActiveDaysCompleted: 0, activeDays: [],
    }) });
  });

  await page.goto("/metas");
  await expect(page.locator(".goals-load-error [role=alert]")).toHaveText("Não foi possível carregar suas metas.");
  await expect(page.getByRole("heading", { name: "Sua meta semanal" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Hoje" })).toHaveCount(0);
  const retry = page.getByRole("button", { name: "Tentar novamente" });
  await retry.focus();
  await expect(retry).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Sua meta semanal" })).toBeVisible();
  expect(requests).toBe(2);
});

test("progress skills expose progressbar semantics when no estimate exists", async ({ page }) => {
  await page.route("**/api/echoa/progress", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      language: "en", windowStart: "2026-10-12", generatedAt: "2026-12-11T00:00:00Z",
      totalActivities: 0, historyCapped: false, skills: [
        "Grammar", "Vocabulary", "Listening", "Speaking", "Reading", "Writing",
      ].map(skill => ({ skill, value: null, confidence: null, evidenceCount: 0, updatedAt: null })),
      weeklyActivity: [], recentEvidence: [],
    }),
  }));

  await page.goto("/evolucao");
  const bars = page.getByRole("progressbar");
  await expect(bars).toHaveCount(6);
  await expect(bars.first()).toHaveAttribute("aria-valuetext", "Aguardando evidências");
  await expect(bars.first()).not.toHaveAttribute("aria-valuenow", /.+/);
});

test("progress announces a 503 and retries with the keyboard", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/echoa/progress", route => {
    requests += 1;
    if (requests === 1) return route.fulfill({ status: 503 });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
      language: "en", windowStart: "2026-10-12", generatedAt: "2026-12-11T00:00:00Z",
      totalActivities: 0, historyCapped: false, skills: [], weeklyActivity: [], recentEvidence: [],
    }) });
  });

  await page.goto("/evolucao");
  await expect(page.getByRole("heading", { name: "Sua evolução" })).toBeVisible();
  await expect(page.locator(".progress-load-error [role=alert]")).toHaveText("Não foi possível carregar seu histórico.");
  const retry = page.getByRole("button", { name: "Tentar novamente" });
  await retry.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Sua evolução" })).toBeVisible();
  expect(requests).toBe(2);
});

test("progress sends signed-out learners to login instead of retry", async ({ page }) => {
  await page.route("**/api/echoa/progress", route => route.fulfill({ status: 401 }));
  await page.goto("/evolucao");

  await expect(page.getByRole("heading", { name: "Sua evolução" })).toBeVisible();
  await expect(page.locator(".progress-load-error [role=alert]")).toHaveText("Entre na sua conta para ver sua evolução.");
  await expect(page.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/entrar");
  await expect(page.getByRole("button", { name: "Tentar novamente" })).toHaveCount(0);
});
