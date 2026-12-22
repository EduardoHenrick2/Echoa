import { expect, test, type Page } from "@playwright/test";

// Original sentences written for this test; not lyrics of any song.
const syncedLyrics = "[00:01.00] Paper boats\n[00:02.00] River lights\n[00:03.00]";

/** A controllable stand-in for the YouTube player: same methods, no network, real pause and play. */
const fakeYouTube = `
window.YT = { Player: class {
  constructor(element, options) {
    const frame = document.createElement("div"); frame.dataset.testid = "video"; element.replaceWith(frame);
    this.time = 0; this.playing = false; this.options = options; window.testVideo = this;
    setInterval(() => { if (this.playing) this.time += 0.05; frame.textContent = this.playing ? "playing" : "paused"; }, 50);
    setTimeout(() => window.testVideoError ? options.events.onError({ data: window.testVideoError }) : options.events.onReady({ target: this }), 20);
  }
  playVideo() { this.playing = true; this.options.events.onStateChange({ data: 1 }); }
  pauseVideo() { this.playing = false; this.options.events.onStateChange({ data: 2 }); }
  seekTo(seconds) { this.time = seconds; }
  getCurrentTime() { return this.time; } getDuration() { return 60; } destroy() {}
  getVideoData() { return { title: "The Example Band - Paper Boats (Official Video)", author: "Example" }; }
} };
window.onYouTubeIframeAPIReady();`;

async function prepare(page: Page, lyrics: unknown = [{ id: 7, artistName: "The Example Band", trackName: "Paper Boats", duration: 60, syncedLyrics }]) {
  await page.route("**/api/echoa/rastro/status", route => route.fulfill({ json: { configured: true } }));
  await page.route("**/api/echoa/auth/csrf", route => route.fulfill({ json: { requestToken: "test" } }));
  await page.route("https://www.youtube.com/iframe_api", route => route.fulfill({ contentType: "text/javascript", body: fakeYouTube }));
  const searches: URL[] = [];
  await page.route("https://lrclib.net/**", route => { searches.push(new URL(route.request().url())); return route.fulfill({ json: lyrics, headers: { "access-control-allow-origin": "*" } }); });
  await page.goto("/musicas/youtube");
  await page.getByLabel("Link do vídeo no YouTube").fill("https://youtu.be/abcdefghijk");
  await page.getByRole("button", { name: "Carregar vídeo" }).click();
  return searches;
}

test("the video waits for each line, then the practice is saved once and sent to Rastro", async ({ page }) => {
  const sessions: { body: unknown; key: string }[] = [];
  await page.route("**/api/echoa/music/youtube/sessions", route => {
    sessions.push({ body: route.request().postDataJSON(), key: route.request().headers()["idempotency-key"] });
    return sessions.length === 1 ? route.fulfill({ status: 503 })
      : route.fulfill({ json: { attemptId: "x", score: 0.75, xpAwarded: 15, replayed: false, rastroStatus: "sent" } });
  });
  const searches = await prepare(page);
  await expect(page.getByLabel("Artista")).toHaveValue("The Example Band");
  await expect(page.getByLabel("Versão da letra")).toContainText("Paper Boats");
  expect(searches[0].searchParams.get("track_name")).toBe("Paper Boats");

  await page.getByText("Verso inteiro").click();
  await page.getByRole("button", { name: "Começar" }).click();
  const video = page.getByTestId("video");
  const word = page.getByLabel("Digite a próxima palavra");
  await expect(video).toHaveText("playing");
  await expect(page.getByText("O vídeo está esperando você")).toBeVisible();
  await expect(video).toHaveText("paused");
  await expect(word).toBeFocused();

  await word.pressSequentially("pepper");
  await expect(page.getByText("Ainda não. Continue tentando.")).toBeVisible();
  await expect(video).toHaveText("paused");
  await word.fill("Paper");
  await expect(word).toHaveValue("");
  await word.pressSequentially("boats");
  await expect(video).toHaveText("playing");
  await expect(page.getByText("Verso 2 de 2", { exact: true })).toBeVisible();
  await word.pressSequentially("river lights");

  await expect(page.getByText("75%")).toBeVisible();
  await expect(video).toHaveText("paused");
  await page.getByRole("button", { name: "Salvar de novo" }).click();
  await expect(page.getByText("Prática salva (+15 XP) e enviada ao Rastro de Carreira.")).toBeVisible();
  expect(sessions).toHaveLength(2);
  expect(sessions[1].key).toBe(sessions[0].key);
  expect(sessions[1].body).toMatchObject({ artist: "The Example Band", title: "Paper Boats", mode: "full", correctWords: 3, totalWords: 4 });
  expect(JSON.stringify(sessions[1].body)).not.toContain("River");
});

test("explains missing lyrics and allows correcting the search", async ({ page }) => {
  await prepare(page, []);
  await expect(page.getByText("Não achei letra sincronizada.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Começar" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Buscar letra" })).toBeEnabled();
});

test("explains when the owner blocks playback outside YouTube", async ({ page }) => {
  await page.addInitScript(() => { (window as unknown as { testVideoError: number }).testVideoError = 150; });
  await prepare(page);
  await expect(page.getByText("O dono deste vídeo não permite tocá-lo fora do YouTube.")).toBeVisible();
});

test("other accounts see neither the game nor its entry card", async ({ page }) => {
  await page.route("**/api/echoa/rastro/status", route => route.fulfill({ status: 404 }));
  await page.route("**/api/echoa/music/catalog", route => route.fulfill({ json: [] }));
  await page.goto("/musicas/youtube");
  await expect(page.getByText("As músicas do YouTube não estão liberadas para esta conta.")).toBeVisible();
  await page.goto("/musicas");
  await expect(page.getByText("Ainda não há faixas disponíveis")).toBeVisible();
  await expect(page.getByRole("link", { name: "Escolher música" })).toHaveCount(0);
});

test("the owner sends progress to Rastro from the profile", async ({ page }) => {
  await page.route("**/api/echoa/rastro/status", route => route.fulfill({ json: { configured: true } }));
  await page.route("**/api/echoa/auth/csrf", route => route.fulfill({ json: { requestToken: "test" } }));
  await page.route("**/api/echoa/me", route => route.fulfill({ json: { displayName: "Learner", preferredUiLanguage: "pt-BR", learningLanguage: "en" } }));
  await page.route("**/api/echoa/rastro/sync", route => route.fulfill({ json: { status: "sent", sessionsCreated: 1, cardsCreated: 0 } }));
  await page.goto("/perfil");
  await page.getByRole("button", { name: "Enviar ao Rastro agora" }).click();
  await expect(page.getByText("Progresso enviado ao Rastro.")).toBeVisible();
});
