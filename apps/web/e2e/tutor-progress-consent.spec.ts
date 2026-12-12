import { expect, test, type Page } from "@playwright/test";

const consentLabel = "Usar meu progresso salvo para sugerir cenário e personalizar o retorno";

async function mockTutorProgress(page: Page) {
  await page.route("**/api/echoa/progress", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ recentEvidence: [
      { skill: "Grammar", difficulty: 1, correct: false, observedAt: "2026-12-10T12:00:00Z" },
      { skill: "Grammar", difficulty: 1, correct: false, observedAt: "2026-12-09T12:00:00Z" },
    ] }),
  }));
  await page.route("**/api/echoa/auth/csrf", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ requestToken: "tutor-consent-token" }),
  }));

  const replyRequests: Record<string, unknown>[] = [];
  await page.route("**/api/echoa/tutor/reply", async route => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    replyRequests.push(body);
    const replyNumber = replyRequests.length;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        text: `Tutor reply ${replyNumber}`,
        mode: "synthetic-local-dialogue",
        conversationPersisted: false,
        scenarioId: body.scenarioId,
        nextTurn: replyNumber,
        completed: false,
        stateToken: `synthetic-state-${replyNumber}`,
      }),
    });
  });
  return replyRequests;
}

test("progress consent can be revoked during a scenario before the next reply", async ({ page }) => {
  const replyRequests = await mockTutorProgress(page);
  await page.goto("/tutor");

  const consent = page.getByRole("checkbox", { name: consentLabel });
  await consent.check();
  await expect(page.getByText(/Os 2 resultados recentes de gramática/)).toBeVisible();
  await page.getByRole("button", { name: /No café/ }).click();
  await expect(consent).toBeChecked();

  await page.getByLabel("Sua resposta em inglês").fill("Could I have tea, please?");
  await page.getByRole("button", { name: "Enviar resposta" }).click();
  await expect(page.getByText("Tutor reply 1")).toBeVisible();
  expect(replyRequests[0].includeMyProgress).toBe(true);

  await consent.uncheck();
  await expect(consent).not.toBeChecked();
  await page.getByLabel("Sua resposta em inglês").fill("To go, please.");
  await page.getByRole("button", { name: "Enviar resposta" }).click();
  await expect(page.getByText("Tutor reply 2")).toBeVisible();
  expect(replyRequests.map(request => request.includeMyProgress)).toEqual([true, false]);
});

test("resetting a scenario clears progress consent for the next practice", async ({ page }) => {
  const replyRequests = await mockTutorProgress(page);
  await page.goto("/tutor");

  const consent = page.getByRole("checkbox", { name: consentLabel });
  await consent.check();
  await expect(page.getByText(/Os 2 resultados recentes de gramática/)).toBeVisible();
  await page.getByRole("button", { name: /No café/ }).click();
  await page.getByRole("button", { name: "Trocar cenário" }).click();
  await expect(consent).not.toBeChecked();

  await page.getByRole("button", { name: /Ontem/ }).click();
  await page.getByLabel("Sua resposta em inglês").fill("I watched a film.");
  await page.getByRole("button", { name: "Enviar resposta" }).click();
  await expect(page.getByText("Tutor reply 1")).toBeVisible();
  expect(replyRequests).toHaveLength(1);
  expect(replyRequests[0].includeMyProgress).toBe(false);
});

test("revoking or resetting during progress lookup aborts the pending read", async ({ page }) => {
  await page.route("**/api/echoa/progress", async route => {
    await new Promise(resolve => setTimeout(resolve, 1500));
    try {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ recentEvidence: [
          { skill: "Grammar", difficulty: 1, correct: false, observedAt: "2026-12-10T12:00:00Z" },
          { skill: "Grammar", difficulty: 1, correct: false, observedAt: "2026-12-09T12:00:00Z" },
        ] }),
      });
    } catch {
      // The browser request was intentionally aborted by consent revocation or reset.
    }
  });
  await page.goto("/tutor");

  const consent = page.getByRole("checkbox", { name: consentLabel });
  const revokedRead = page.waitForEvent("requestfailed", request => request.url().includes("/api/echoa/progress"));
  await consent.check();
  await expect(page.getByRole("status")).toContainText("Consultando seu progresso");
  await expect(consent).toBeEnabled();
  await consent.uncheck();
  await revokedRead;
  await expect(consent).not.toBeChecked();

  const resetRead = page.waitForEvent("requestfailed", request => request.url().includes("/api/echoa/progress"));
  await consent.check();
  await expect(page.getByRole("status")).toContainText("Consultando seu progresso");
  await page.getByRole("button", { name: /No café/ }).click();
  await page.getByRole("button", { name: "Trocar cenário" }).click();
  await resetRead;
  await expect(consent).not.toBeChecked();
  await expect(page.getByText(/Os 2 resultados recentes de gramática/)).toHaveCount(0);
});
