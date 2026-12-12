import { expect, test } from "@playwright/test";

test.use({
  permissions: ["microphone"],
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
});

test("@authenticated Speaking plays its reference and keeps an optional recording local and unscored", async ({ page }) => {
  const syntheticSession = process.env.ECHOA_TEST_SYNTHETIC === "1";
  test.skip(!process.env.ECHOA_DEMO_PASSWORD && !syntheticSession, "requires the isolated authenticated test fixture");
  const baseUrl = test.info().project.use.baseURL ?? "http://localhost:3000";

  await page.addInitScript(() => {
    const state = window as unknown as {
      __speechCalls: Array<{ text: string; language: string; rate: number }>;
      __mediaRequests: number;
      __tracks: MediaStreamTrack[];
      __revokedUrls: string[];
    };
    state.__speechCalls = [];
    state.__mediaRequests = 0;
    state.__tracks = [];
    state.__revokedUrls = [];

    const browserSynthesis = window.speechSynthesis;
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        cancel: () => browserSynthesis.cancel(),
        speak: (utterance: SpeechSynthesisUtterance) => state.__speechCalls.push({
          text: utterance.text, language: utterance.lang, rate: Math.round(utterance.rate * 100) / 100,
        }),
      },
    });

    const getUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      configurable: true,
      value: async (constraints: MediaStreamConstraints) => {
        state.__mediaRequests += 1;
        const stream = await getUserMedia(constraints);
        state.__tracks.push(...stream.getTracks());
        return stream;
      },
    });

    const revokeObjectURL = URL.revokeObjectURL.bind(URL);
    URL.revokeObjectURL = url => {
      state.__revokedUrls.push(url);
      revokeObjectURL(url);
    };
  });

  if (syntheticSession) {
    await page.context().addCookies([{ name: "echoa.auth", value: "synthetic-session", url: baseUrl }]);
  } else {
    await page.goto(`${baseUrl}/entrar`);
    await page.getByLabel("E-mail").fill("gabriel.demo@echoa.local");
    await page.getByLabel("Senha").fill(process.env.ECHOA_DEMO_PASSWORD!);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL(new URL("/", baseUrl).toString());
  }

  const apiPosts: Array<{ path: string; body: string | null }> = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/echoa/") && request.method() === "POST")
      apiPosts.push({ path: url.pathname, body: request.postData() });
  });

  await page.goto("/licoes/speaking-repeat-01");
  await expect(page.getByRole("heading", { name: "Speaking: asking for directions" })).toBeVisible();
  await expect(page.getByText("Você pode praticar em voz alta sem gravar.")).toBeVisible();

  await page.getByRole("button", { name: "Ouvir referência" }).click();
  expect(await page.evaluate(() => (window as unknown as { __speechCalls: unknown[] }).__speechCalls)).toEqual([
    { text: "Could you tell me how to get to the nearest station?", language: "en-US", rate: 0.85 },
  ]);
  expect(await page.evaluate(() => (window as unknown as { __mediaRequests: number }).__mediaRequests)).toBe(0);

  const attemptResponse = page.waitForResponse(response =>
    response.url().includes("/api/echoa/activities/speaking-repeat-01/attempts") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Começar prática" }).click();
  expect((await attemptResponse).status()).toBe(201);

  await page.getByRole("button", { name: "Gravar para me ouvir" }).click();
  const practiceStatus = page.locator(".speaking-panel [role='status']");
  await expect(practiceStatus).toContainText("Gravando somente neste navegador");
  await expect(page.getByRole("button", { name: "Parar gravação" })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __mediaRequests: number }).__mediaRequests)).toBe(1);
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Parar gravação" }).click();
  await expect(practiceStatus).toContainText("Gravação temporária criada neste navegador");

  const recording = page.getByLabel("Minha gravação temporária");
  await expect(recording).toBeVisible();
  const blobUrl = await recording.getAttribute("src");
  expect(blobUrl).toMatch(/^blob:/);
  expect(await page.evaluate(() => (window as unknown as { __tracks: MediaStreamTrack[] }).__tracks
    .every(track => track.readyState === "ended"))).toBe(true);

  const completionResponse = page.waitForResponse(response =>
    response.url().includes("/api/echoa/attempts/") && response.url().endsWith("/complete")
      && response.request().method() === "POST");
  await page.getByRole("button", { name: "Registrar prática" }).click();
  const completion = await completionResponse;
  expect(completion.status()).toBe(200);
  await expect(page.getByText("Sua participação foi registrada sem pontuação de pronúncia.")).toBeVisible();
  await expect(recording).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __revokedUrls: string[] }).__revokedUrls)).toContain(blobUrl);
  expect(apiPosts).toHaveLength(2);
  expect(apiPosts[0]).toMatchObject({ path: "/api/echoa/activities/speaking-repeat-01/attempts", body: JSON.stringify({ dailyPlanItemId: null }) });
  expect(apiPosts[1].path).toMatch(/^\/api\/echoa\/attempts\/.+\/complete$/);
  expect(apiPosts[1].body).toBeNull();
});
