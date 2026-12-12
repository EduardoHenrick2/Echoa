import { expect, test } from "@playwright/test";

const goals = {
  weekStartsAt: "2026-12-07",
  dailyMinutesTarget: 30,
  weeklyActiveDaysTarget: 4,
  dailyMinutesCompleted: 15,
  weeklyActiveDaysCompleted: 2,
  activeDays: ["2026-12-08", "2026-12-10"],
};

const sizes = [[334, 796], [390, 844], [640, 796], [768, 1024], [1024, 1024], [1440, 900]] as const;

test("goals dashboard fits all supported viewports and exposes the current targets accessibly", async ({ page }) => {
  await page.route("**/api/echoa/goals", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify(goals),
  }));

  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.goto("/metas");

    await expect(page.getByRole("heading", { name: "Metas de aprendizagem" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sua meta semanal" })).toBeVisible();
    await expect(page.getByRole("progressbar", { name: "Minutos estudados hoje" })).toHaveAttribute("aria-valuetext", "15 de 30 minutos");
    await expect(page.getByRole("progressbar", { name: "Dias ativos nesta semana" })).toHaveAttribute("aria-valuetext", "2 de 4 dias");
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth, `horizontal overflow at ${width}x${height}`).toBeLessThanOrEqual(dimensions.clientWidth);
  }
});

test("goals save both values with a CSRF token and update the visible form state", async ({ page }) => {
  await page.route("**/api/echoa/goals", route => route.request().method() === "PUT"
    ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ dailyMinutesTarget: 45, weeklyActiveDaysTarget: 5 }) })
    : route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(goals) }));
  await page.route("**/api/echoa/auth/csrf", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ requestToken: "goals-test-token" }),
  }));
  let savedBody: Record<string, number> | undefined;
  let savedCsrf: string | undefined;
  page.on("request", request => {
    if (request.url().endsWith("/api/echoa/goals") && request.method() === "PUT") {
      savedBody = request.postDataJSON() as Record<string, number>;
      savedCsrf = request.headers()["x-csrf-token"];
    }
  });

  await page.goto("/metas");
  await page.getByLabel("Minutos de estudo por dia").selectOption("45");
  await page.getByLabel("Dias ativos por semana").selectOption("5");
  await page.getByRole("button", { name: "Salvar metas" }).click();

  await expect(page.getByRole("status")).toContainText("Suas metas foram salvas.");
  expect(savedBody).toEqual({ dailyMinutesTarget: 45, weeklyActiveDaysTarget: 5 });
  expect(savedCsrf).toBe("goals-test-token");
  await expect(page.getByRole("progressbar", { name: "Minutos estudados hoje" })).toHaveAttribute("aria-valuetext", "15 de 45 minutos");
});

test("goals distinguish signed-out learners from recoverable load failures", async ({ page }) => {
  await page.route("**/api/echoa/goals", route => route.fulfill({ status: 401 }));
  await page.goto("/metas");
  await expect(page.getByRole("heading", { name: "Metas de aprendizagem" })).toBeVisible();
  await expect(page.locator(".goals-load-error [role=alert]")).toHaveText("Entre na sua conta para ver suas metas.");
  await expect(page.getByRole("link", { name: /Entrar/ })).toHaveAttribute("href", "/entrar");
  await expect(page.getByRole("button", { name: /Tentar novamente/ })).toHaveCount(0);
});

test("goals retries a temporary load error from the keyboard", async ({ page }) => {
  let requests = 0;
  let recover = false;
  await page.route("**/api/echoa/goals", route => {
    requests += 1;
    return recover
      ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(goals) })
      : route.fulfill({ status: 503 });
  });

  await page.goto("/metas");
  await expect(page.getByRole("heading", { name: "Metas de aprendizagem" })).toBeVisible();
  await expect(page.locator(".goals-load-error [role=alert]")).toHaveText("Não foi possível carregar suas metas.");
  const initialRequests = requests;
  const retry = page.getByRole("button", { name: /Tentar novamente/ });
  await retry.focus();
  await expect(retry).toBeFocused();
  recover = true;
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Sua meta semanal" })).toBeVisible();
  expect(requests).toBeGreaterThan(initialRequests);
});

test("goals distinguish zero progress and unset targets without showing false progress bars", async ({ page }) => {
  await page.route("**/api/echoa/goals", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ ...goals, dailyMinutesTarget: null, weeklyActiveDaysTarget: null, dailyMinutesCompleted: 0, weeklyActiveDaysCompleted: 0, activeDays: [] }),
  }));
  await page.goto("/metas");

  await expect(page.getByText("Salve uma meta diária acima para acompanhar o progresso aqui.")).toBeVisible();
  await expect(page.getByText("Salve uma meta de dias ativos acima para acompanhar o progresso aqui.")).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveCount(0);
});
