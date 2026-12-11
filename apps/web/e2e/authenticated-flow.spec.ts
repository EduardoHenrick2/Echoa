import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

const demoEmail = "gabriel.demo@echoa.local";
const demoPassword = process.env.ECHOA_DEMO_PASSWORD;

test.describe.configure({ retries: 0 });

test("authenticated synthetic learner completes the browser-to-API flow @authenticated", async ({ page, context }) => {
  test.setTimeout(60_000);
  test.skip(!demoPassword, "Set ECHOA_DEMO_PASSWORD after seeding the isolated local integration database.");

  const proxyResponses: Array<{ path: string; status: number }> = [];
  page.on("response", response => {
    const url = new URL(response.url());
    if (url.pathname.startsWith("/api/echoa/"))
      proxyResponses.push({ path: url.pathname, status: response.status() });
  });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/entrar");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Voltar" })).toBeFocused();
  await page.keyboard.press("Tab");
  const email = page.getByLabel("E-mail");
  await expect(email).toBeFocused();
  const emailFocus = await email.evaluate(element => {
    const style = getComputedStyle(element);
    return { keyboardVisible: element.matches(":focus-visible"), outlineWidth: style.outlineWidth };
  });
  expect(emailFocus.keyboardVisible).toBe(true);
  expect(Number.parseFloat(emailFocus.outlineWidth)).toBeGreaterThan(0);
  await page.keyboard.type(demoEmail);
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Senha")).toBeFocused();
  await page.keyboard.type(demoPassword!);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Entrar" })).toBeFocused();
  const loginResponse = page.waitForResponse(response =>
    response.url().includes("/api/echoa/auth/login") && response.request().method() === "POST");
  await page.keyboard.press("Enter");
  expect((await loginResponse).status()).toBe(200);
  await expect(page).toHaveURL("http://localhost:3000/");
  await expect(page.getByText("CONTA DE DEMONSTRAÇÃO")).toBeVisible();
  expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
  const reducedMotionStyles = await page.evaluate(() => {
    const button = document.createElement("button");
    button.className = "primary-button";
    const spinner = document.createElement("span");
    spinner.className = "spinner";
    document.body.append(button, spinner);
    const result = {
      animationName: getComputedStyle(spinner).animationName,
      transitionDuration: getComputedStyle(button).transitionDuration,
    };
    button.remove();
    spinner.remove();
    return result;
  });
  expect(reducedMotionStyles).toEqual({ animationName: "none", transitionDuration: "0s" });

  const authCookie = (await context.cookies("http://localhost:3000"))
    .find(cookie => cookie.name === "echoa.auth");
  expect(authCookie).toBeDefined();
  expect(authCookie?.httpOnly).toBe(true);

  await page.reload();
  await expect(page.getByText("CONTA DE DEMONSTRAÇÃO")).toBeVisible();
  await page.goto("/perfil");
  await expect(page.getByRole("heading", { name: "Perfil e preferências" })).toBeVisible();
  await expect(page.getByLabel("Nome de exibição")).toHaveValue("Gabriel");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Voltar ao início" })).toBeFocused();
  await page.keyboard.press("Tab");
  const displayName = page.getByLabel("Nome de exibição");
  await expect(displayName).toBeFocused();
  const nameFocus = await displayName.evaluate(element => {
    const style = getComputedStyle(element);
    return { keyboardVisible: element.matches(":focus-visible"), outlineWidth: style.outlineWidth };
  });
  expect(nameFocus.keyboardVisible).toBe(true);
  expect(Number.parseFloat(nameFocus.outlineWidth)).toBeGreaterThan(0);
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Idioma da interface")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Idioma de aprendizagem")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Salvar preferências" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toContainText("Preferências salvas.");

  const profile = await page.evaluate(async () => {
    const response = await fetch("/api/echoa/me", { cache: "no-store" });
    return { status: response.status, body: await response.json() };
  });
  expect(profile.status).toBe(200);
  expect(profile.body).toMatchObject({ displayName: "Gabriel", isDemo: true });

  const readProgress = () => page.evaluate(async () => {
    const response = await fetch("/api/echoa/progress", { cache: "no-store" });
    return { status: response.status, body: await response.json() };
  });
  const progressBefore = await readProgress();
  expect(progressBefore.status).toBe(200);

  await page.goto("/");
  const xp = page.locator(".top-stat.xp strong");
  const xpBefore = Number((await xp.textContent())?.replace(/\D/g, ""));
  expect(Number.isFinite(xpBefore)).toBe(true);

  await page.goto("/licoes/grammar-simple-past-01");
  const startAttempt = page.getByRole("button", { name: "Iniciar tentativa" });
  await startAttempt.focus();
  await page.keyboard.press("Enter");
  const answer = page.getByLabel("Sua resposta");
  await answer.focus();
  await page.keyboard.type("went");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toContainText("Correct.");
  await page.getByRole("button", { name: "Finalizar lição" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Tentativa concluída")).toBeVisible();

  const progressAfter = await readProgress();
  expect(progressAfter.status).toBe(200);
  expect(progressAfter.body.totalActivities).toBe(progressBefore.body.totalActivities + 1);
  expect(progressAfter.body.recentEvidence[0]).toMatchObject({ skill: "Grammar", correct: true });

  await page.goto("/");
  await expect(xp).toBeVisible();
  const xpAfter = Number((await xp.textContent())?.replace(/\D/g, ""));
  expect(xpAfter).toBeGreaterThan(xpBefore);

  await page.goto("/perfil");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar uma cópia dos meus dados" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("echoa-data-export.json");
  await expect(page.getByRole("status")).toContainText("Sua cópia de dados foi baixada.");
  const exportPath = await download.path();
  expect(exportPath).toBeTruthy();
  const exported = JSON.parse(await readFile(exportPath!, "utf8"));
  expect(exported.account).toMatchObject({ email: demoEmail, displayName: "Gabriel" });
  expect(exported.learning.attempts).toEqual(expect.arrayContaining([
    expect.objectContaining({ activityCode: "grammar-simple-past-01", status: "Completed" }),
  ]));
  expect(JSON.stringify(exported)).not.toMatch(/"answer"\s*:/i);

  await page.goto("/perfil");
  await page.getByRole("button", { name: "Sair da conta" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  expect((await context.cookies("http://localhost:3000"))
    .some(cookie => cookie.name === "echoa.auth")).toBe(false);

  const unauthenticated = await page.evaluate(async () => {
    const response = await fetch("/api/echoa/me", { cache: "no-store" });
    return response.status;
  });
  expect(unauthenticated).toBe(401);

  await page.getByLabel("E-mail").fill(demoEmail);
  await page.getByLabel("Senha").fill(demoPassword!);
  const secondLogin = page.waitForResponse(response =>
    response.url().includes("/api/echoa/auth/login") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Entrar" }).click();
  expect((await secondLogin).status()).toBe(200);
  await expect(page).toHaveURL("http://localhost:3000/");
  await page.goto("/perfil");
  await page.getByLabel("Confirme sua senha").fill(demoPassword!);
  await page.getByLabel("Entendo que esta ação é permanente.").check();
  const deleteResponse = page.waitForResponse(response =>
    response.url().endsWith("/api/echoa/me") && response.request().method() === "DELETE");
  await page.getByRole("button", { name: "Excluir permanentemente" }).click();
  expect((await deleteResponse).status()).toBe(204);
  await expect(page).toHaveURL(/\/entrar$/);
  expect((await context.cookies("http://localhost:3000"))
    .some(cookie => cookie.name === "echoa.auth")).toBe(false);

  await page.getByLabel("E-mail").fill(demoEmail);
  await page.getByLabel("Senha").fill(demoPassword!);
  const deletedLogin = page.waitForResponse(response =>
    response.url().includes("/api/echoa/auth/login") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Entrar" }).click();
  expect((await deletedLogin).status()).toBe(401);
  await expect(page.getByRole("status")).toContainText("Não foi possível entrar");

  const observedCalls = proxyResponses.map(item => ({
    path: item.path.replace(/[0-9a-f-]{36}/gi, ":id"),
    status: item.status,
  }));
  expect(proxyResponses.some(item => item.path === "/api/echoa/auth/csrf" && item.status === 200), JSON.stringify(observedCalls)).toBe(true);
  expect(proxyResponses.some(item => item.path === "/api/echoa/auth/login" && item.status === 200), JSON.stringify(observedCalls)).toBe(true);
  expect(proxyResponses.some(item => item.path === "/api/echoa/me" && item.status === 200), JSON.stringify(observedCalls)).toBe(true);
  expect(proxyResponses.some(item => item.path === "/api/echoa/progress" && item.status === 200), JSON.stringify(observedCalls)).toBe(true);
  expect(proxyResponses.some(item => /\/api\/echoa\/activities\/[^/]+\/attempts$/.test(item.path) && item.status === 201), JSON.stringify(observedCalls)).toBe(true);
  expect(proxyResponses.some(item => /\/api\/echoa\/attempts\/[^/]+\/answer$/.test(item.path) && item.status === 200), JSON.stringify(observedCalls)).toBe(true);
  expect(proxyResponses.some(item => /\/api\/echoa\/attempts\/[^/]+\/complete$/.test(item.path) && item.status === 200), JSON.stringify(observedCalls)).toBe(true);
  expect(proxyResponses.some(item => item.path === "/api/echoa/me/export" && item.status === 200), JSON.stringify(observedCalls)).toBe(true);
  expect(proxyResponses.some(item => item.path === "/api/echoa/me" && item.status === 204), JSON.stringify(observedCalls)).toBe(true);
  expect(proxyResponses.some(item => item.path === "/api/echoa/me" && item.status === 401), JSON.stringify(observedCalls)).toBe(true);
});
