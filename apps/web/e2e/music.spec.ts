import { expect, test } from "@playwright/test";

const track = {
  code: "morning-steps-01", title: "Morning Steps", artist: "Echoa Original Demo",
  description: "A short original verse about starting a new day.", tempoBpm: 88,
  activityCode: "music-morning-steps-01",
  exercise: { question: "Morning ___ is on the window.", gapWord: "light", choices: ["light", "night", "flight", "street"] },
  lyrics: [{ position: 1, text: "Morning light is on the window" }],
  vocabulary: [{ term: "lace", meaning: "amarrar (cadarços)", example: "I lace my shoes." }],
  rights: { audioRights: "Browser generated", lyricsRights: "Original", translationRights: "None", aiProcessingAllowed: false, sourceKind: "Browser generated" },
};

const alert = (page: import("@playwright/test").Page) => page.getByRole("alert").first();
const catalogAlert = (page: import("@playwright/test").Page) => page.getByRole("alert").first();

test("music catalog distinguishes 401 and offers sign in", async ({ page }) => {
  await page.route("**/api/echoa/music/catalog", route => route.fulfill({ status: 401 }));
  await page.goto("/musicas");

  await expect(catalogAlert(page)).toContainText("Entre na sua conta para acessar Música.");
  await expect(page.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/entrar");
  await expect(page.getByRole("button", { name: "Tentar novamente" })).toHaveCount(0);
});

test("music catalog retries temporary failures with the keyboard", async ({ page }) => {
  let requests = 0;
  let retrying = false;
  await page.route("**/api/echoa/music/catalog", route => {
    requests += 1;
    return !retrying
      ? route.fulfill({ status: 503 })
      : route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([track]) });
  });
  await page.goto("/musicas");

  await expect(catalogAlert(page)).toContainText("O catálogo está temporariamente indisponível.");
  const retry = page.getByRole("button", { name: "Tentar novamente" });
  const initialRequests = requests;
  await retry.focus();
  retrying = true;
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Morning Steps" })).toBeVisible();
  expect(requests).toBeGreaterThan(initialRequests);
});

test("music catalog explains when no tracks are available", async ({ page }) => {
  await page.route("**/api/echoa/music/catalog", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify([]),
  }));
  await page.goto("/musicas");

  await expect(page.getByRole("heading", { name: "Ainda não há faixas disponíveis" })).toBeVisible();
});

test("music catalog retains its rights information and fits all supported viewports", async ({ page }) => {
  await page.route("**/api/echoa/music/catalog", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify([track]),
  }));
  for (const [width, height] of [[334, 796], [390, 844], [640, 796], [768, 1024], [1024, 1024], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/musicas");
    await expect(page.getByRole("heading", { name: "Morning Steps" })).toBeVisible();
    await expect(page.getByText("Direitos identificados").first()).toBeVisible();
    await expect(page.getByText("88 BPM")).toBeVisible();
    await expect(page.getByRole("link", { name: "Estudar faixa" })).toHaveAttribute("href", "/musicas/morning-steps-01");
    const dimensions = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
    expect(dimensions.scrollWidth, `horizontal overflow at ${width}x${height}`).toBeLessThanOrEqual(dimensions.clientWidth);
  }
});

test("music track distinguishes 401 and offers sign in", async ({ page }) => {
  await page.route("**/api/echoa/music/tracks/morning-steps-01", route => route.fulfill({ status: 401 }));
  await page.goto("/musicas/morning-steps-01");

  await expect(alert(page)).toContainText("Entre na sua conta para abrir esta faixa.");
  await expect(page.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/entrar");
  await expect(page.getByRole("button", { name: "Tentar novamente" })).toHaveCount(0);
});

test("music track distinguishes missing tracks and returns to catalog", async ({ page }) => {
  await page.route("**/api/echoa/music/tracks/morning-steps-01", route => route.fulfill({ status: 404 }));
  await page.goto("/musicas/morning-steps-01");

  await expect(alert(page)).toContainText("Esta faixa não foi encontrada no catálogo.");
  await expect(page.getByRole("link", { name: "Voltar ao catálogo" })).toHaveAttribute("href", "/musicas");
  await expect(page.getByRole("link", { name: "Entrar" })).toHaveCount(0);
});

test("music track retries a temporary failure with the keyboard", async ({ page }) => {
  let requests = 0;
  let retrying = false;
  await page.route("**/api/echoa/music/tracks/morning-steps-01", route => {
    requests += 1;
    return !retrying
      ? route.fulfill({ status: 503 })
      : route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(track) });
  });
  await page.goto("/musicas/morning-steps-01");

  await expect(alert(page)).toContainText("Esta faixa está temporariamente indisponível.");
  const retry = page.getByRole("button", { name: "Tentar novamente" });
  const initialRequests = requests;
  await retry.focus();
  retrying = true;
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Morning Steps" })).toBeVisible();
  expect(requests).toBeGreaterThan(initialRequests);
});

test("music playback control keeps its label on one line on narrow screens", async ({ page }) => {
  await page.setViewportSize({ width: 334, height: 796 });
  await page.route("**/api/echoa/music/tracks/morning-steps-01", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify(track),
  }));
  await page.goto("/musicas/morning-steps-01");

  const play = page.getByRole("button", { name: "Reproduzir faixa original" });
  await expect(play).toHaveCSS("white-space", "nowrap");
  const height = (await play.boundingBox())?.height;
  expect(height).toBeLessThan(50);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
});

test("music track retains study and rights content without horizontal overflow", async ({ page }) => {
  await page.route("**/api/echoa/music/tracks/morning-steps-01", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify(track),
  }));
  for (const [width, height] of [[334, 796], [390, 844], [640, 796], [768, 1024], [1024, 1024], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/musicas/morning-steps-01");
    await expect(page.getByRole("heading", { name: "Morning Steps" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Complete o verso" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Palavras da faixa" })).toBeVisible();
    await page.getByText("Direitos e origem").click();
    await expect(page.getByText("Browser generated").first()).toBeVisible();
    const dimensions = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
    expect(dimensions.scrollWidth, `horizontal overflow at ${width}x${height}`).toBeLessThanOrEqual(dimensions.clientWidth);
  }
});
