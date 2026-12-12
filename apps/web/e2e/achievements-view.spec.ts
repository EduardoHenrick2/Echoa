import { expect, test } from "@playwright/test";

const achievements = [
  { code: "first-activity", name: "Primeiro passo", description: "Conclua sua primeira atividade avaliada.", earnedAt: "2026-12-08T13:00:00Z" },
  { code: "three-day-streak", name: "Ritmo constante", description: "Pratique em três dias consecutivos.", earnedAt: null },
  { code: "hundred-xp", name: "Em evolução", description: "Acumule 100 pontos de experiência.", earnedAt: null },
];

const sizes = [[334, 796], [390, 844], [640, 796], [768, 1024], [1024, 1024], [1440, 900]] as const;

test("achievements present only earned catalog items and fit all supported viewport sizes", async ({ page }) => {
  await page.route("**/api/echoa/achievements", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify(achievements),
  }));

  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.goto("/conquistas");
    await expect(page.getByRole("heading", { name: "Conquistas" })).toBeVisible();
    await expect(page.getByText("1 / 3", { exact: true })).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(3);
    await expect(page.getByRole("heading", { name: "Primeiro passo" })).toBeVisible();
    await expect(page.getByText("08 de dezembro de 2026")).toBeVisible();
    await expect(page.getByText("AINDA NÃO", { exact: true })).toHaveCount(2);
    await expect(page.getByText(/não são medidas de proficiência/)).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth, `horizontal overflow at ${width}x${height}`).toBeLessThanOrEqual(dimensions.clientWidth);
  }
});

test("achievements provide sign-in instead of retry for a signed-out learner", async ({ page }) => {
  await page.route("**/api/echoa/achievements", route => route.fulfill({ status: 401 }));
  await page.goto("/conquistas");

  await expect(page.getByRole("heading", { name: "Conquistas" })).toBeVisible();
  await expect(page.locator("main p[role=alert]")).toHaveText("Entre na sua conta para ver suas conquistas.");
  await expect(page.getByRole("link", { name: /Entrar/ })).toHaveAttribute("href", "/entrar");
  await expect(page.getByRole("button", { name: /Tentar novamente/ })).toHaveCount(0);
});

test("achievements retry temporary failures with the keyboard and render a true empty catalog", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/echoa/achievements", route => {
    requests += 1;
    return requests === 1
      ? route.fulfill({ status: 503 })
      : route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
  });
  await page.goto("/conquistas");

  await expect(page.getByRole("heading", { name: "Conquistas" })).toBeVisible();
  await expect(page.locator("main p[role=alert]")).toHaveText("Não foi possível carregar suas conquistas.");
  const retry = page.getByRole("button", { name: /Tentar novamente/ });
  await retry.focus();
  await expect(retry).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Nenhum marco disponível ainda" })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
  expect(requests).toBeGreaterThan(1);
});
