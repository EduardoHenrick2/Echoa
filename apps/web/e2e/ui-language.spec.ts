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

  const json = (value: unknown) => ({ status: 200, contentType: "application/json", body: JSON.stringify(value) });
  await page.route("**/api/echoa/activities", route => route.fulfill(json([])));
  await page.route("**/api/echoa/music/catalog", route => route.fulfill(json([])));
  await page.route("**/api/echoa/vocabulary/reviews", route => route.fulfill(json({ cards: [] })));
  await page.route("**/api/echoa/goals", route => route.fulfill(json({
    weekStartsAt: "2026-12-07", dailyMinutesTarget: 30, weeklyActiveDaysTarget: 4,
    dailyMinutesCompleted: 0, weeklyActiveDaysCompleted: 0, activeDays: [],
  })));
  await page.route("**/api/echoa/progress", route => route.fulfill(json({
    language: "en", windowStart: "2026-12-07", generatedAt: "2026-12-12T12:00:00Z",
    totalActivities: 0, historyCapped: false, skills: [], weeklyActivity: [], recentEvidence: [],
  })));
  await page.route("**/api/echoa/achievements", route => route.fulfill(json([])));

  const localizedPages = [
    ["/licoes", "Lessons", "No lessons available yet"],
    ["/agenda", "Study agenda", "Agenda"],
    ["/musicas", "Music", "No tracks available yet"],
    ["/vocabulario", "Vocabulary", "Your queue is clear"],
    ["/metas", "Learning goals", "Your weekly goal"],
    ["/evolucao", "Your progress", "Recent evidence"],
    ["/conquistas", "Achievements", "No milestones available yet"],
    ["/tutor", /AI Tutor/, "Choose how you want to practice"],
  ] as const;
  for (const [path, heading, content] of localizedPages) {
    await page.setViewportSize({ width: 334, height: 796 });
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(page.getByText(content, { exact: false }).first()).toBeVisible();
    if (path === "/evolucao") await expect(page.getByRole("heading", { name: "Skills" })).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth, `horizontal overflow on ${path}`).toBeLessThanOrEqual(dimensions.clientWidth);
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
