import { expect, test } from "@playwright/test";

const sizes = [[334, 796], [390, 844], [640, 796], [768, 1024], [1024, 1024], [1440, 900]] as const;
const longReply = "Try a complete sentence, then compare the verb form with the example. ".repeat(20);

async function mockTutor(page: import("@playwright/test").Page, reply = longReply) {
  await page.route("**/api/echoa/auth/csrf", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ requestToken: "visual-test-token" }),
  }));
  await page.route("**/api/echoa/tutor/reply", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({
      text: reply, mode: "synthetic-local-dialogue", conversationPersisted: false,
      scenarioId: "cafe-order", nextTurn: 1, completed: false, stateToken: "visual-test-state",
    }),
  }));
}

test("tutor keeps its Echoa identity, message limit and long conversation at all supported widths", async ({ page }) => {
  await mockTutor(page);
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.goto("/tutor");
    await expect(page.getByRole("heading", { name: "Tutor IA" })).toBeVisible();
    await expect(page.getByText("DEMO LOCAL · SEM LLM")).toBeVisible();
    await expect(page.getByText(/Mensagens ficam apenas nesta sessão/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Início" })).toHaveAttribute("href", "/");
    await page.getByRole("button", { name: /No café/ }).click();

    const composer = page.getByLabel("Sua resposta em inglês");
    await expect(composer).toHaveAttribute("maxlength", "1000");
    const send = page.getByRole("button", { name: "Enviar resposta" });
    await expect(send).toBeDisabled();
    await composer.fill("a".repeat(1000));
    await expect(page.getByText("1000/1000 · somente a mensagem atual é processada")).toBeVisible();
    await expect(send).toBeEnabled();
    await composer.focus();
    await page.keyboard.press("Tab");
    await expect(send).toHaveCSS("outline-width", "3px");
    const sendBox = await send.boundingBox();
    expect(sendBox?.width).toBeGreaterThanOrEqual(42);
    expect(sendBox?.height).toBeGreaterThanOrEqual(42);
    await send.click();
    await expect(page.getByText(longReply)).toBeVisible();

    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth, `horizontal overflow at ${width}x${height}`).toBeLessThanOrEqual(dimensions.clientWidth);
    const messages = page.locator(".tutor-messages");
    await expect(messages).toBeVisible();
    expect(await messages.evaluate(element => getComputedStyle(element).overflowY)).toBe("auto");
  }
});

test("tutor explains reduced motion and preserves a draft after a retryable response failure", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  let retryReady = false;
  await page.route("**/api/echoa/auth/csrf", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ requestToken: "retry-test-token" }),
  }));
  await page.route("**/api/echoa/tutor/reply", route => retryReady
    ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
      text: "Good, you used a polite request.", mode: "synthetic-local-dialogue", conversationPersisted: false,
      scenarioId: "cafe-order", nextTurn: 1, completed: false, stateToken: "retry-test-state",
    }) })
    : route.fulfill({ status: 503 }));

  await page.goto("/tutor");
  const scenarioButton = page.getByRole("button", { name: /No café/ });
  await expect(scenarioButton).toHaveCSS("transition-duration", "0s");
  await expect(page.locator(".tutor-messages")).toHaveCSS("scroll-behavior", "auto");
  await scenarioButton.click();
  await page.getByLabel("Sua resposta em inglês").fill("Could I have tea, please?");
  await page.getByRole("button", { name: "Enviar resposta" }).click();
  await expect(page.locator(".tutor-error")).toContainText("Não foi possível responder agora. Tente novamente.");
  await expect(page.getByLabel("Sua resposta em inglês")).toHaveValue("Could I have tea, please?");
  retryReady = true;
  await page.getByRole("button", { name: "Enviar resposta" }).click();
  await expect(page.getByText("Good, you used a polite request.")).toBeVisible();
});
