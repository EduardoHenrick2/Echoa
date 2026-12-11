import { expect, test } from "@playwright/test";

const activities = [
  { code: "listening-coffee-01", version: "1", skill: "Listening", difficulty: 2, title: "At the coffee shop", introduction: "Understand a short original dialogue.", question: "Which drink does Sam order?", practiceOnly: false },
  { code: "grammar-simple-past-01", version: "1", skill: "Grammar", difficulty: 1, title: "Simple Past", introduction: "Choose the correct past form.", question: "Complete: Yesterday I ___ home.", practiceOnly: false },
  { code: "speaking-repeat-01", version: "1", skill: "Speaking", difficulty: 1, title: "Repeat a greeting", introduction: "Practice a short everyday greeting.", question: "Repeat: Good morning, how are you?", practiceOnly: true },
];

test("lessons catalog filters real skills and fits all supported viewport sizes", async ({ page }) => {
  await page.route("**/api/echoa/activities", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(activities) }));
  for (const [width, height] of [[334, 796], [390, 844], [640, 796], [768, 1024], [1024, 1024], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/licoes");
    await expect(page.getByRole("heading", { name: "Lições" })).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(3);
    await expect(page.getByRole("link", { name: /Ver evolução/ })).toHaveAttribute("href", "/evolucao");
    const filter = page.getByRole("group", { name: "Filtrar por habilidade" }).getByRole("button", { name: /Compreensão oral/ });
    await filter.click();
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(page.getByRole("heading", { name: "At the coffee shop" })).toBeVisible();
    await expect(page.getByText("Nível 2")).toBeVisible();
    await expect(page.getByText("Yesterday I ___ home.")).toHaveCount(0);
    const dimensions = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
    expect(dimensions.scrollWidth, `horizontal overflow at ${width}x${height}`).toBeLessThanOrEqual(dimensions.clientWidth);
  }
});

test("lessons catalog recovers from an API error by keyboard and handles a real empty catalog", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/echoa/activities", route => {
    requests += 1;
    if (requests === 1) return route.fulfill({ status: 503, body: "unavailable" });
    return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
  });
  await page.goto("/licoes");
  const errorState = page.locator("section[role=alert]");
  await expect(errorState).toContainText("temporariamente indisponíveis");
  const retry = page.getByRole("button", { name: /Tentar novamente/ });
  let retryFocused = await retry.evaluate(element => element === document.activeElement);
  for (let count = 0; count < 10 && !retryFocused; count += 1) {
    await page.keyboard.press("Tab");
    retryFocused = await retry.evaluate(element => element === document.activeElement);
  }
  expect(retryFocused, "retry action should be reachable by keyboard").toBe(true);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Nenhuma lição disponível ainda" })).toBeVisible();
  await expect(errorState).toHaveCount(0);
});

test("lessons catalog distinguishes a sign-in requirement and disables loader motion when requested", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let requests = 0;
  await page.route("**/api/echoa/activities", async route => {
    requests += 1;
    if (requests > 1) await new Promise(resolve => setTimeout(resolve, 750));
    await route.fulfill({ status: 401, body: "unauthorized" });
  });
  await page.goto("/licoes");
  await expect(page.locator("section[role=alert]")).toContainText("Entre na sua conta para abrir as lições.");
  await expect(page.getByRole("link", { name: /Entrar/ })).toHaveAttribute("href", "/entrar");
  const loading = page.getByRole("status");
  await page.reload();
  await expect(loading).toBeVisible();
  const animationName = await page.locator("[role=status] span").evaluate(element => getComputedStyle(element).animationName);
  expect(animationName).toBe("none");
});
