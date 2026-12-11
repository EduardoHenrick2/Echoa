import { expect, test } from "@playwright/test";

const emptySkills = ["Listening", "Speaking", "Reading", "Writing", "Grammar", "Vocabulary"]
  .map(skill => ({ skill, value: null, confidence: null, evidenceCount: 0, updatedAt: null }));

const progress = {
  language: "en", windowStart: "2026-10-19", generatedAt: "2026-12-11T12:00:00Z",
  totalActivities: 15, historyCapped: false,
  skills: [
    { skill: "Listening", value: 5.1, confidence: 0.52, evidenceCount: 3, updatedAt: "2026-12-10T00:00:00Z" },
    { skill: "Speaking", value: null, confidence: null, evidenceCount: 0, updatedAt: null },
    { skill: "Reading", value: 0, confidence: 0.2, evidenceCount: 5, updatedAt: "2026-12-09T00:00:00Z" },
    { skill: "Writing", value: null, confidence: null, evidenceCount: 0, updatedAt: null },
    { skill: "Grammar", value: 4.4, confidence: 0.78, evidenceCount: 4, updatedAt: "2026-12-08T00:00:00Z" },
    { skill: "Vocabulary", value: null, confidence: null, evidenceCount: 0, updatedAt: null },
  ],
  weeklyActivity: [0, 1, 2, 0, 3, 2, 4, 3].map((activities, index) => ({
    weekStart: new Date(Date.UTC(2026, 9, 19 + index * 7)).toISOString().slice(0, 10), activities,
  })),
  recentEvidence: [
    { skill: "Grammar", difficulty: 3, correct: true, observedAt: "2026-12-10T00:00:00Z" },
    { skill: "Reading", difficulty: 2, correct: false, observedAt: "2026-12-08T00:00:00Z" },
  ],
};

const sizes = [[334, 796], [390, 844], [640, 796], [768, 1024], [1024, 1024], [1440, 900]] as const;

async function useProgress(page: import("@playwright/test").Page, payload: unknown) {
  await page.route("**/api/echoa/progress", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify(payload),
  }));
}

test("evolution presents real skill estimates and scored weekly evidence at all supported widths", async ({ page }) => {
  await useProgress(page, progress);
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.goto("/evolucao");

    await expect(page.getByRole("heading", { name: "Sua evolução" })).toBeVisible();
    await expect(page.getByText("15", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("3 / 6", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Competências" })).toBeVisible();
    await expect(page.getByText("5,1 / 10", { exact: true })).toBeVisible();
    await expect(page.getByText("4,4 / 10", { exact: true })).toBeVisible();

    const speaking = page.getByRole("progressbar", { name: "Speaking: estimativa de competência" });
    await expect(speaking).toHaveAttribute("aria-valuetext", "Aguardando evidências");
    await expect(speaking).not.toHaveAttribute("aria-valuenow", /.+/);
    await expect(page.getByRole("progressbar", { name: "Reading: estimativa provisória" })).toHaveAttribute("aria-valuenow", "0");

    const chart = page.getByRole("img", { name: /Evidências pontuadas por semana/ });
    await expect(chart).toHaveAttribute("aria-label", /1 evidência pontuada/);
    await expect(page.getByRole("heading", { name: "Evidências recentes" })).toBeVisible();
    await expect(page.getByText("não traz nota geral nem uma série histórica de proficiência")).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth, `horizontal overflow at ${width}x${height}`).toBeLessThanOrEqual(dimensions.clientWidth);
  }
});

test("evolution distinguishes unavailable estimates from numeric zero and explains capped history", async ({ page }) => {
  await useProgress(page, {
    ...progress,
    totalActivities: 500,
    historyCapped: true,
    skills: emptySkills,
    weeklyActivity: [50, 55, 60, 65, 70, 75, 80, 45].map((activities, index) => ({
      weekStart: progress.weeklyActivity[index].weekStart, activities,
    })),
  });
  await page.goto("/evolucao");

  await expect(page.getByText("500+", { exact: true })).toBeVisible();
  await expect(page.getByText("AMOSTRA LIMITADA")).toBeVisible();
  await expect(page.getByText(/não corresponde a um nível CEFR/)).toBeVisible();
  const bars = page.getByRole("progressbar");
  await expect(bars).toHaveCount(6);
  await expect(bars.first()).not.toHaveAttribute("aria-valuenow", /.+/);
  await expect(page.getByText("0,0", { exact: true })).toHaveCount(0);
});

