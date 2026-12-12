import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const sizes = [[334, 796], [390, 844], [640, 796], [768, 1024], [1024, 1024], [1440, 900]] as const;

test("@authenticated activity session fits six viewports and records the existing CSRF-protected attempt flow", async ({ page, context }) => {
  const baseUrl = test.info().project.use.baseURL ?? "http://localhost:3000";
  const syntheticSession = process.env.ECHOA_TEST_SYNTHETIC === "1";
  test.skip(!process.env.ECHOA_DEMO_PASSWORD && !syntheticSession, "requires the isolated authenticated test fixture");
  if (syntheticSession) {
    await context.addCookies([{ name: "echoa.auth", value: "synthetic-session", url: baseUrl }]);
  } else {
    await page.goto(`${baseUrl}/entrar`);
    await page.getByLabel("E-mail").fill("gabriel.demo@echoa.local");
    await page.getByLabel("Senha").fill(process.env.ECHOA_DEMO_PASSWORD!);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL(new URL("/", baseUrl).toString());
  }

  await page.route("**/api/echoa/auth/csrf", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ requestToken: "activity-test-token" }),
  }));
  let startRequest: { body: unknown; csrf: string | undefined; idempotency: string | undefined } | undefined;
  await page.route("**/api/echoa/activities/listening-coffee-01/attempts", route => {
    startRequest = {
      body: route.request().postDataJSON(),
      csrf: route.request().headers()["x-csrf-token"],
      idempotency: route.request().headers()["idempotency-key"],
    };
    return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ attemptId: "synthetic-attempt", status: "InProgress", score: null }) });
  });
  let answerRequest: { body: unknown; csrf: string | undefined } | undefined;
  await page.route("**/api/echoa/attempts/synthetic-attempt/answer", route => {
    answerRequest = { body: route.request().postDataJSON(), csrf: route.request().headers()["x-csrf-token"] };
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ isCorrect: true, feedback: "Correct. Sam asks for his coffee black, without milk." }) });
  });
  let completeRequest: { csrf: string | undefined } | undefined;
  await page.route("**/api/echoa/attempts/synthetic-attempt/complete", route => {
    completeRequest = { csrf: route.request().headers()["x-csrf-token"] };
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ score: 1 }) });
  });

  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.goto(`${baseUrl}/licoes/listening-coffee-01`);
    await expect(page.getByRole("heading", { name: "Listening: ordering a drink" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "What does Sam want in his coffee?" })).toBeVisible();
    await expect(page.getByText("nenhum áudio seu é enviado")).toBeVisible();
    const dimensions = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
    expect(dimensions.scrollWidth, `horizontal overflow at ${width}x${height}`).toBeLessThanOrEqual(dimensions.clientWidth);
  }

  async function expectAccessible() {
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(results.violations, JSON.stringify(results.violations.map(({ id, impact, description, nodes }) => ({
      id, impact, description, nodes: nodes.map(node => ({ target: node.target, summary: node.failureSummary })),
    })), null, 2)).toEqual([]);
  }

  await expectAccessible();

  await page.getByRole("button", { name: "Iniciar tentativa" }).click();
  await expect(page.getByLabel("Sua resposta")).toBeVisible();
  await expectAccessible();
  expect(startRequest?.body).toEqual({ dailyPlanItemId: null });
  expect(startRequest?.csrf).toBe("activity-test-token");
  expect(startRequest?.idempotency).toMatch(/^[0-9a-f-]{36}$/i);

  await page.getByLabel("Sua resposta").fill("black");
  await page.getByRole("button", { name: "Verificar resposta" }).click();
  await expect(page.getByRole("status")).toContainText("Correct. Sam asks for his coffee black, without milk.");
  await expectAccessible();
  expect(answerRequest).toEqual({ body: { answer: "black" }, csrf: "activity-test-token" });

  await page.getByRole("button", { name: "Finalizar lição" }).click();
  await expect(page.getByRole("status")).toContainText("Tentativa concluída");
  await expectAccessible();
  expect(completeRequest).toEqual({ csrf: "activity-test-token" });
});
