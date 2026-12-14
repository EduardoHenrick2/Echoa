import { expect, test, type Browser } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile, readdir, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const demoEmail = "gabriel.demo@echoa.local";
const demoPassword = process.env.ECHOA_DEMO_PASSWORD;

test.describe.configure({ retries: 0 });

async function waitForConfirmationMail(recipient: string) {
  const mailboxPath = join(tmpdir(), "echoa-dev-mail");
  const deadline = Date.now() + 20_000;

  while (Date.now() < deadline) {
    let files: string[] = [];
    try { files = await readdir(mailboxPath); } catch { /* The local mailbox may not exist yet. */ }
    for (const fileName of files) {
      const filePath = join(mailboxPath, fileName);
      try {
        const message = JSON.parse(await readFile(filePath, "utf8")) as {
          recipient?: string; subject?: string; linkOrCode?: string;
        };
        if (message.recipient === recipient && message.subject?.includes("Confirm") && message.linkOrCode?.startsWith("http"))
          return { filePath, confirmationLink: message.linkOrCode };
      } catch { /* Ignore unrelated or incomplete local mailbox files. */ }
    }
    await delay(200);
  }

  throw new Error("Synthetic confirmation email was not written to the local development mail sink.");
}

async function removeConfirmationMail(recipient: string) {
  const mailboxPath = join(tmpdir(), "echoa-dev-mail");
  let files: string[] = [];
  try { files = await readdir(mailboxPath); } catch { return; }
  for (const fileName of files) {
    const filePath = join(mailboxPath, fileName);
    try {
      const message = JSON.parse(await readFile(filePath, "utf8")) as { recipient?: string; subject?: string };
      if (message.recipient === recipient && message.subject?.includes("Confirm"))
        await unlink(filePath).catch(() => undefined);
    } catch { /* Ignore unrelated or incomplete local mailbox files. */ }
  }
}

async function resetSyntheticPassword(page: import("@playwright/test").Page, password: string) {
  const mailboxPath = join(tmpdir(), "echoa-dev-mail");
  let resetFile: string | undefined;

  try {
    await page.goto("/entrar");
    await page.getByRole("button", { name: "Esqueci minha senha" }).click();
    await page.getByLabel("E-mail").fill(demoEmail);
    const forgotResponse = page.waitForResponse(response =>
      response.url().includes("/api/echoa/auth/forgotPassword") && response.request().method() === "POST");
    await page.getByRole("button", { name: "Enviar instruções" }).click();
    expect((await forgotResponse).status()).toBe(200);

    const deadline = Date.now() + 20_000;
    let resetCode: string | undefined;
    while (Date.now() < deadline && !resetCode) {
      let files: string[] = [];
      try { files = await readdir(mailboxPath); } catch { /* The local mailbox may not exist yet. */ }
      for (const fileName of files) {
        const filePath = join(mailboxPath, fileName);
        try {
          const message = JSON.parse(await readFile(filePath, "utf8")) as {
            recipient?: string; subject?: string; linkOrCode?: string;
          };
          if (message.recipient === demoEmail && message.subject?.includes("Reset") && message.linkOrCode && !message.linkOrCode.startsWith("http")) {
            resetCode = message.linkOrCode;
            resetFile = filePath;
            break;
          }
        } catch { /* Ignore unrelated or incomplete local mailbox files. */ }
      }
      if (!resetCode) await delay(200);
    }
    if (!resetCode) throw new Error("Synthetic password reset code was not written to the local development mail sink.");

    await page.getByLabel("Código de recuperação").fill(resetCode);
    await page.getByLabel("Senha", { exact: true }).fill(password);
    const resetResponse = page.waitForResponse(response =>
      response.url().includes("/api/echoa/auth/resetPassword") && response.request().method() === "POST");
    await page.getByRole("button", { name: "Atualizar senha" }).click();
    expect((await resetResponse).status()).toBe(200);
    await expect(page.getByRole("status")).toContainText("Senha atualizada.");
  } finally {
    if (resetFile) await unlink(resetFile).catch(() => undefined);
  }
}

async function verifySecondLearnerIsolation(browser: Browser, firstAttemptId: string) {
  const email = `isolation-${randomUUID()}@echoa.local`;
  const password = `${randomBytes(24).toString("hex")}Aa1!`;
  const context = await browser.newContext({ reducedMotion: "reduce" });
  let confirmationFile: string | undefined;

  try {
    const page = await context.newPage();
    const responses: Array<{ path: string; status: number }> = [];
    page.on("response", response => {
      const url = new URL(response.url());
      if (url.pathname.startsWith("/api/echoa/")) responses.push({ path: url.pathname, status: response.status() });
    });

    await page.goto("/entrar");
    await page.getByRole("button", { name: "Criar conta" }).click();
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Como podemos chamar você?").fill("Synthetic Isolation Learner");
    await page.getByLabel("Senha").fill(password);
    const registerResponse = page.waitForResponse(response =>
      response.url().includes("/api/echoa/auth/register") && response.request().method() === "POST");
    await page.getByRole("button", { name: "Criar conta" }).click();
    expect((await registerResponse).status()).toBe(200);

    const confirmation = await waitForConfirmationMail(email);
    confirmationFile = confirmation.filePath;
    const confirmationResponse = await page.goto(confirmation.confirmationLink);
    expect(confirmationResponse?.status()).toBe(200);
    await unlink(confirmationFile);
    confirmationFile = undefined;

    await page.goto("/entrar");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha").fill(password);
    const loginResponse = page.waitForResponse(response =>
      response.url().includes("/api/echoa/auth/login") && response.request().method() === "POST");
    await page.getByRole("button", { name: "Entrar" }).click();
    expect((await loginResponse).status()).toBe(200);
    await expect(page).toHaveURL("http://localhost:3000/");

    const profile = await page.evaluate(async () => {
      const response = await fetch("/api/echoa/me", { cache: "no-store" });
      return { status: response.status, body: await response.json() };
    });
    expect(profile.status).toBe(200);
    expect(profile.body).toMatchObject({ displayName: "Synthetic Isolation Learner", isDemo: false });

    const progress = await page.evaluate(async () => {
      const response = await fetch("/api/echoa/progress", { cache: "no-store" });
      return { status: response.status, body: await response.json() };
    });
    expect(progress.status).toBe(200);
    expect(progress.body.totalActivities).toBe(0);
    expect(progress.body.recentEvidence).toEqual([]);

    const foreignAttemptStatus = await page.evaluate(async attemptId => {
      const csrfResponse = await fetch("/api/echoa/auth/csrf", { cache: "no-store" });
      const { requestToken } = await csrfResponse.json() as { requestToken: string };
      const response = await fetch(`/api/echoa/attempts/${attemptId}/answer`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": requestToken },
        body: JSON.stringify({ answer: "went" }),
      });
      return response.status;
    }, firstAttemptId);
    expect(foreignAttemptStatus).toBe(404);

    const exportData = await page.evaluate(async () => {
      const response = await fetch("/api/echoa/me/export", { cache: "no-store" });
      return { status: response.status, body: await response.json() };
    });
    expect(exportData.status).toBe(200);
    expect(exportData.body.account.email).toBe(email);
    expect(exportData.body.learning.attempts).toEqual([]);
    expect(exportData.body.learning.evidence).toEqual([]);

    await page.goto("/perfil");
    await page.getByLabel("Confirme sua senha").fill(password);
    await page.getByLabel("Entendo que esta ação é permanente.").check();
    const deleteResponse = page.waitForResponse(response =>
      response.url().endsWith("/api/echoa/me") && response.request().method() === "DELETE");
    await page.getByRole("button", { name: "Excluir permanentemente" }).click();
    expect((await deleteResponse).status()).toBe(204);

    const normalizedCalls = responses.map(item => ({
      path: item.path.replace(/[0-9a-f-]{36}/gi, ":id"),
      status: item.status,
    }));
    expect(responses.some(item => item.path === "/api/echoa/auth/register" && item.status === 200), JSON.stringify(normalizedCalls)).toBe(true);
    expect(responses.some(item => item.path === "/api/echoa/me" && item.status === 200), JSON.stringify(normalizedCalls)).toBe(true);
    expect(responses.some(item => item.path === "/api/echoa/progress" && item.status === 200), JSON.stringify(normalizedCalls)).toBe(true);
    expect(responses.some(item => /\/api\/echoa\/attempts\/[^/]+\/answer$/.test(item.path) && item.status === 404), JSON.stringify(normalizedCalls)).toBe(true);
    expect(responses.some(item => item.path === "/api/echoa/me/export" && item.status === 200), JSON.stringify(normalizedCalls)).toBe(true);
    expect(responses.some(item => item.path === "/api/echoa/me" && item.status === 204), JSON.stringify(normalizedCalls)).toBe(true);
  } finally {
    if (confirmationFile) await unlink(confirmationFile).catch(() => undefined);
    await removeConfirmationMail(email);
    await context.close();
  }
}

async function verifyKeyboardRoute(page: import("@playwright/test").Page, path: string, heading?: string, readyText?: string) {
  await page.goto(path);
  if (heading) await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  else await expect(page.locator("main:not(.loading-shell)")).toBeVisible();
  if (readyText) await expect(page.getByText(readyText)).toBeVisible();
  const contrastFindings = await page.evaluate(() => {
    const luminance = (color: string) => {
      const values = color.match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? [];
      if (values.length !== 3) return null;
      const [red, green, blue] = values.map(value => {
        const normalized = value / 255;
        return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    const results: Array<{ text: string; foreground: string; background: string; ratio: number }> = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = node.textContent?.trim();
      const element = node.parentElement;
      const decorativeAncestor = element?.closest('[aria-hidden="true"]');
      if (!text || !element || (decorativeAncestor && !decorativeAncestor.classList.contains("music-cover")) || element.getClientRects().length === 0) continue;
      const style = getComputedStyle(element);
      const foreground = luminance(style.color);
      if (foreground === null) continue;
      let backgroundElement: Element | null = element;
      let backgroundColors = ["rgb(8, 12, 29)"];
      while (backgroundElement) {
        const image = getComputedStyle(backgroundElement).backgroundImage;
        const gradientColors = image.match(/#[\da-f]{3,8}\b|rgba?\([^)]+\)/gi) ?? [];
        if (image !== "none" && gradientColors.length) {
          backgroundColors = gradientColors.map(color => {
            if (color.startsWith("rgb")) return color;
            let value = color.slice(1);
            if (value.length === 3) value = value.split("").map(channel => channel + channel).join("");
            return `rgb(${parseInt(value.slice(0, 2), 16)}, ${parseInt(value.slice(2, 4), 16)}, ${parseInt(value.slice(4, 6), 16)})`;
          });
          break;
        }
        const candidate = getComputedStyle(backgroundElement).backgroundColor;
        const alpha = Number(candidate.match(/rgba?\([^)]*[,/]\s*([\d.]+)\s*\)$/)?.[1] ?? 1);
        if (alpha >= 0.99) { backgroundColors = [candidate]; break; }
        backgroundElement = backgroundElement.parentElement;
      }
      const ratios = backgroundColors.flatMap(color => {
        const background = luminance(color);
        if (background === null) return [];
        const [lighter, darker] = [foreground, background].sort((a, b) => b - a);
        return [(lighter + 0.05) / (darker + 0.05)];
      });
      if (!ratios.length) continue;
      const ratio = Math.min(...ratios);
      const fontSize = Number.parseFloat(style.fontSize);
      const weight = Number.parseInt(style.fontWeight, 10);
      const threshold = fontSize >= 24 || (fontSize >= 18.66 && weight >= 700) ? 3 : 4.5;
      if (ratio < threshold) results.push({ text: text.slice(0, 60), foreground: style.color, background: backgroundColors.join(" | "), ratio: Math.round(ratio * 100) / 100 });
    }
    return results;
  });
  expect(contrastFindings, `${path} should not contain text below the computed contrast threshold`).toEqual([]);
  const tabStopCount = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  )).filter(element => element.tabIndex >= 0 && element.getClientRects().length > 0 && getComputedStyle(element).visibility === "visible").length);
  expect(tabStopCount, `${path} should provide a keyboard entry point`).toBeGreaterThan(0);
  for (let index = 0; index < tabStopCount; index += 1) {
    await page.keyboard.press("Tab");
    const focus = await page.evaluate(() => {
      const element = document.activeElement;
      return {
        tag: element?.tagName,
        keyboardVisible: element instanceof HTMLElement && element.matches(":focus-visible"),
        outlineWidth: element instanceof HTMLElement ? getComputedStyle(element).outlineWidth : "0px",
      };
    });
    expect(focus.tag, `${path} Tab ${index + 1} should reach a control`).not.toBe("BODY");
    expect(focus.keyboardVisible, `${path} Tab ${index + 1} should expose keyboard focus`).toBe(true);
    expect(Number.parseFloat(focus.outlineWidth), `${path} Tab ${index + 1} should have an outline`).toBeGreaterThan(0);
  }
}

test("authenticated synthetic learner completes the browser-to-API flow @authenticated", async ({ page, context, browser }) => {
  test.setTimeout(90_000);
  test.skip(!demoPassword, "Set ECHOA_DEMO_PASSWORD after seeding the isolated local integration database.");

  const proxyResponses: Array<{ path: string; status: number }> = [];
  page.on("response", response => {
    const url = new URL(response.url());
    if (url.pathname.startsWith("/api/echoa/"))
      proxyResponses.push({ path: url.pathname, status: response.status() });
  });

  await resetSyntheticPassword(page, demoPassword!);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/entrar");
  await expect(page.getByRole("heading", { name: "Que bom ter você de volta" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Voltar" })).toBeVisible();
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
  const footerContrast = await page.locator(".page-footer > span").first().evaluate(element => {
    const channels = (value: string) => value.match(/[\d.]+/g)!.slice(0, 3).map(Number).map(channel => {
      const normalized = channel / 255;
      return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
    });
    const luminance = (value: string) => {
      const [red, green, blue] = channels(value);
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    const foreground = getComputedStyle(element).color;
    const background = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
    const hex = background.replace("#", "");
    const backgroundRgb = `rgb(${parseInt(hex.slice(0, 2), 16)}, ${parseInt(hex.slice(2, 4), 16)}, ${parseInt(hex.slice(4, 6), 16)})`;
    const [lighter, darker] = [luminance(foreground), luminance(backgroundRgb)].sort((a, b) => b - a);
    return (lighter + 0.05) / (darker + 0.05);
  });
  expect(footerContrast).toBeGreaterThanOrEqual(4.5);
  for (const [path, heading] of [
    ["/", "Continue evoluindo"],
    ["/agenda", "Agenda de estudos"],
    ["/evolucao", "Sua evolução"],
    ["/metas", "Metas de aprendizagem"],
    ["/vocabulario", "Vocabulário"],
    ["/musicas", "Música"],
    ["/conquistas", "Conquistas"],
    ["/tutor", "Tutor IA"],
    ["/perfil", "Perfil e preferências"],
    ["/licoes", "Lições"],
    ["/licoes/grammar-simple-past-01", "Simple Past: irregular verbs"],
    ["/musicas/morning-steps-01", "Morning Steps"],
  ]) {
    await verifyKeyboardRoute(page, path, heading);
    if (path === "/agenda") {
      const dashboardResponse = await page.evaluate(async () => {
        const response = await fetch("/api/echoa/dashboard", { cache: "no-store" });
        return { status: response.status, body: await response.json() };
      });
      expect(dashboardResponse.status).toBe(200);
      const dashboard = dashboardResponse.body as {
        planDate: string;
        dailyPlan: Array<{ id: string; title: string; activityCode: string | null; status: string }>;
      };
      const weekActivities = dashboard.dailyPlan.filter(item => item.activityCode !== null);
      expect(weekActivities.length).toBeGreaterThan(0);

      for (const [width, height] of [[334, 796], [1440, 900]]) {
        await page.setViewportSize({ width, height });
        await page.goto("/agenda");
        const today = page.locator("[data-today='true']");
        await expect(today.locator("time[aria-current='date']")).toHaveAttribute("datetime", dashboard.planDate);
        await expect(today.locator("li")).toHaveCount(weekActivities.length);

        const completedCount = weekActivities.filter(item => item.status === "Completed").length;
        await expect(today.getByText(`${completedCount} de ${weekActivities.length} concluídas`)).toBeVisible();
        for (const item of weekActivities) {
          const actionable = item.status === "Available" || item.status === "InProgress";
          const action = item.status === "InProgress" ? "Retomar" : "Iniciar";
          const link = today.getByRole("link", { name: `${action} ${item.title}`, exact: true });
          if (actionable) {
            await expect(link).toHaveAttribute("href",
              `/licoes/${encodeURIComponent(item.activityCode!)}?planItemId=${encodeURIComponent(item.id)}`);
          } else {
            await expect(link).toHaveCount(0);
          }
        }

        const dimensions = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        expect(dimensions.scrollWidth, `Agenda horizontal overflow at ${width}px`)
          .toBeLessThanOrEqual(dimensions.clientWidth);
      }
    }
  }
  // Headless Linux does not always provide an installed speech engine. Keep the
  // player UI and audio controls real, and make only the browser voice deterministic.
  await page.evaluate(() => {
    let pending: number | undefined;
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        cancel() { window.clearTimeout(pending); },
        speak(utterance: SpeechSynthesisUtterance) {
          pending = window.setTimeout(() => utterance.onend?.(
            new Event("end") as SpeechSynthesisEvent,
          ), 3_000);
        },
      },
    });
  });
  const playTrack = page.getByRole("button", { name: "Ouvir faixa" });
  await playTrack.focus();
  await page.keyboard.press("Enter");
  const stopTrack = page.getByRole("button", { name: "Parar" });
  await expect(stopTrack).toBeFocused();
  await expect(page.locator("[data-lyrics]")).toHaveAttribute("aria-live", "polite");
  await expect(page.locator('[data-lyrics] [data-active="true"]')).toBeVisible();
  await page.keyboard.press("Enter");
  const stoppedTrack = page.getByRole("button", { name: "Ouvir faixa" });
  await expect(stoppedTrack).toBeFocused();
  await expect(page.locator('[data-lyrics] [data-active="true"]')).toHaveCount(0);
  await page.addInitScript(() => {
    const browserSynthesis = window.speechSynthesis;
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        cancel: () => browserSynthesis.cancel(),
        speak: (utterance: SpeechSynthesisUtterance) => queueMicrotask(() => {
          utterance.onerror?.(Object.assign(new Event("error"), { error: "synthesis-failed" }) as SpeechSynthesisErrorEvent);
        }),
      },
    });
  });
  await page.goto("/musicas/morning-steps-01");
  const failedTrackPlay = page.getByRole("button", { name: "Ouvir faixa" });
  await failedTrackPlay.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("main").getByRole("alert")).toContainText("A voz do navegador não conseguiu reproduzir a faixa.");
  await expect(failedTrackPlay).toBeEnabled();
  const anonymousContext = await browser.newContext();
  try {
    const anonymousPage = await anonymousContext.newPage();
    await verifyKeyboardRoute(anonymousPage, "/", "Entre na sua conta");
    await verifyKeyboardRoute(anonymousPage, "/entrar", "Que bom ter você de volta");
    await verifyKeyboardRoute(anonymousPage, "/agenda", "Agenda de estudos", "Entre na sua conta para ver seus planos de estudo.");
    await verifyKeyboardRoute(anonymousPage, "/evolucao", "Sua evolução", "Entre na sua conta para ver sua evolução.");
    await verifyKeyboardRoute(anonymousPage, "/metas", "Metas de aprendizagem", "Entre na sua conta para ver suas metas.");
    await verifyKeyboardRoute(anonymousPage, "/licoes", "Lições", "Entre na sua conta para abrir as lições.");
  } finally {
    await anonymousContext.close();
  }
  await page.goto("/");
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
  await expect(page.getByRole("link", { name: "Echoa" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Início" })).toBeFocused();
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
  const attemptCreatedResponse = page.waitForResponse(response =>
    response.url().includes("/api/echoa/activities/grammar-simple-past-01/attempts") && response.request().method() === "POST");
  await startAttempt.focus();
  await page.keyboard.press("Enter");
  const attemptCreated = await attemptCreatedResponse;
  expect(attemptCreated.status()).toBe(201);
  const createdAttempt = await attemptCreated.json() as { attemptId: string };
  expect(createdAttempt.attemptId).toMatch(/^[0-9a-f-]{36}$/i);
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

  await verifySecondLearnerIsolation(browser, createdAttempt.attemptId);
  const progressAfterIsolation = await readProgress();
  expect(progressAfterIsolation.status).toBe(200);
  expect(progressAfterIsolation.body.totalActivities).toBe(progressAfter.body.totalActivities);

  await page.goto("/");
  await expect(page.getByText("CONTA DE DEMONSTRAÇÃO")).toBeVisible();
  await expect(xp).toBeVisible();
  const xpAfter = Number((await xp.textContent())?.replace(/\D/g, ""));
  expect(xpAfter).toBeGreaterThan(xpBefore);

  await page.addInitScript(() => {
    Object.defineProperty(window, "__mediaRequestCount", { value: 0, writable: true });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: async () => {
        const state = window as unknown as { __mediaRequestCount: number };
        state.__mediaRequestCount += 1;
        throw new DOMException("Synthetic permission denial", "NotAllowedError");
      } },
    });
  });
  await page.goto("/licoes/speaking-repeat-01");
  await expect(page.getByRole("heading", { name: "Speaking: asking for directions" })).toBeVisible();
  await page.getByRole("button", { name: "Ouvir referência" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".exercise-error[role='alert']")).toContainText("A voz de referência não conseguiu reproduzir a frase.");
  const startSpeaking = page.waitForResponse(response =>
    response.url().includes("/api/echoa/activities/speaking-repeat-01/attempts") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Começar prática" }).click();
  expect((await startSpeaking).status()).toBe(201);
  const record = page.getByRole("button", { name: "Gravar para me ouvir" });
  await record.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toContainText("O microfone não foi liberado.");
  expect(await page.evaluate(() => (window as unknown as { __mediaRequestCount: number }).__mediaRequestCount)).toBe(1);
  await expect(record).toBeEnabled();
  await page.getByRole("button", { name: "Registrar prática" }).click();
  await expect(page.getByText("Prática concluída")).toBeVisible();

  const responsiveRoutes = [
    ["/", "Continue evoluindo"],
    ["/agenda", "Agenda de estudos"],
    ["/evolucao", "Sua evolução"],
    ["/metas", "Metas de aprendizagem"],
    ["/vocabulario", "Vocabulário"],
    ["/musicas", "Música"],
    ["/conquistas", "Conquistas"],
    ["/tutor", "Tutor IA"],
    ["/perfil", "Perfil e preferências"],
    ["/licoes", "Lições"],
    ["/licoes/grammar-simple-past-01", "Simple Past: irregular verbs"],
    ["/musicas/morning-steps-01", "Morning Steps"],
  ];
  for (const width of [334, 640, 768, 1024]) {
    await page.setViewportSize({ width, height: width < 700 ? 796 : 1024 });
    for (const [path, heading] of responsiveRoutes) {
      await verifyKeyboardRoute(page, path, heading);
      const overflowsHorizontally = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflowsHorizontally, `${path} should fit the ${width}px viewport`).toBe(false);
    }
  }
  await page.setViewportSize({ width: 1280, height: 900 });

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
