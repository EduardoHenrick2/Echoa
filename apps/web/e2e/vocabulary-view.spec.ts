import { expect, test } from "@playwright/test";

const card = { id: "b1c2d3e4-f567-4890-a123-4567890abcde", term: "take part", meaning: "participar", dueDate: "2026-12-11", intervalDays: 1, repetitionCount: 0, easeFactor: 2.5 };

test("vocabulary review queue fits six viewports and records the learner's selected grade", async ({ page }) => {
  await page.route("**/api/echoa/vocabulary/reviews", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ cards: [card] }) }));
  await page.route("**/api/echoa/auth/csrf", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ requestToken: "synthetic-token" }) }));
  await page.route("**/api/echoa/vocabulary/cards/*/review", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ intervalDays: 3 }) }));

  for (const [width, height] of [[334, 796], [390, 844], [640, 796], [768, 1024], [1024, 1024], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/vocabulario");
    await expect(page.getByRole("heading", { name: "Vocabulário" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Revisões de hoje" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "take part" })).toBeVisible();
    const dimensions = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
    expect(dimensions.scrollWidth, `horizontal overflow at ${width}x${height}`).toBeLessThanOrEqual(dimensions.clientWidth);
  }

  const reveal = page.getByRole("button", { name: /Revelar significado/ });
  await reveal.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("participar")).toBeVisible();
  const grade = page.getByRole("button", { name: "Nota 4: Fácil" });
  await grade.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Próxima revisão em 3 dias" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sua fila está em dia" })).toBeVisible();
});

test("vocabulary page adds a card and refreshes the real review queue", async ({ page }) => {
  let created = false;
  await page.route("**/api/echoa/auth/csrf", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ requestToken: "synthetic-token" }) }));
  await page.route("**/api/echoa/vocabulary/reviews", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ cards: created ? [card] : [] }) }));
  await page.route("**/api/echoa/vocabulary/cards", async route => {
    if (route.request().method() === "POST") {
      created = true;
      return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ id: card.id }) });
    }
    return route.continue();
  });
  await page.goto("/vocabulario");
  await page.getByLabel("Palavra ou expressão").fill("take part");
  await page.getByLabel("Significado").fill("participar");
  await page.getByRole("button", { name: /Adicionar cartão/ }).click();
  await expect(page.getByRole("status").filter({ hasText: "Cartão adicionado à fila de hoje." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "take part" })).toBeVisible();
});

test("vocabulary page offers sign-in after an unauthorized queue request", async ({ page }) => {
  await page.route("**/api/echoa/vocabulary/reviews", route => route.fulfill({ status: 401, body: "unauthorized" }));
  await page.goto("/vocabulario");
  await expect(page.locator("section[role=alert]")).toContainText("Entre na sua conta para consultar suas revisões.");
  await expect(page.getByRole("link", { name: /Entrar/ })).toHaveAttribute("href", "/entrar");
});

test("vocabulary page clears stale cards when refreshing the queue fails", async ({ page }) => {
  let requestCount = 0;
  let finishRefresh!: () => void;
  const refreshGate = new Promise<void>(resolve => { finishRefresh = resolve; });
  await page.route("**/api/echoa/vocabulary/reviews", route => {
    requestCount += 1;
    if (requestCount === 1) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ cards: [card] }) });
    return refreshGate.then(() => route.fulfill({ status: 503, contentType: "application/json", body: "unavailable" }));
  });

  await page.goto("/vocabulario");
  await expect(page.getByRole("heading", { name: "take part" })).toBeVisible();
  const refresh = page.getByRole("button", { name: /Atualizar fila/ });
  await refresh.click();
  await expect(page.getByText("Carregando sua fila…")).toBeVisible();
  await expect(page.getByRole("heading", { name: "take part" })).toHaveCount(0);
  await expect(refresh).toBeDisabled();
  finishRefresh();

  await expect(page.locator("section[role=alert]")).toContainText("Não foi possível carregar a fila");
  await expect(page.getByRole("heading", { name: "take part" })).toHaveCount(0);
});
