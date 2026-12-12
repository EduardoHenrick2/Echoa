import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const activity = {
  code: "grammar-simple-past-01", version: "1", skill: "Grammar", difficulty: 1,
  title: "Simple Past", introduction: "Choose the correct past form.",
  question: "Complete: Yesterday I ___ home.", practiceOnly: false,
};
const card = {
  id: "b1c2d3e4-f567-4890-a123-4567890abcde", term: "take part", meaning: "participar",
  dueDate: "2026-12-11", intervalDays: 1, repetitionCount: 0, easeFactor: 2.5,
};
const track = {
  code: "morning-steps-01", title: "Morning Steps", artist: "Echoa Original Demo",
  description: "A short original verse about starting a new day.", tempoBpm: 88,
  activityCode: "music-morning-steps-01",
  exercise: { question: "Morning ___ is on the window.", gapWord: "light", choices: ["light", "night", "flight", "street"] },
  lyrics: [{ position: 1, text: "Morning light is on the window" }],
  vocabulary: [{ term: "lace", meaning: "amarrar (cadarços)", example: "I lace my shoes." }],
  rights: { audioRights: "Browser generated", lyricsRights: "Original" },
};
const progress = {
  language: "en", windowStart: "2026-10-19", generatedAt: "2026-12-11T12:00:00Z",
  totalActivities: 0, historyCapped: false,
  skills: ["Listening", "Speaking", "Reading", "Writing", "Grammar", "Vocabulary"]
    .map(skill => ({ skill, value: null, confidence: null, evidenceCount: 0, updatedAt: null })),
  weeklyActivity: Array.from({ length: 8 }, (_, index) => ({
    weekStart: new Date(Date.UTC(2026, 9, 19 + index * 7)).toISOString().slice(0, 10), activities: 0,
  })),
  recentEvidence: [],
};

async function expectNoA11yViolations(page: Page, routeName: string) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(result.violations, `${routeName}: ${JSON.stringify(result.violations.map(({ id, impact, description, nodes }) => ({
    id, impact, description, nodes: nodes.map(node => ({ target: node.target, summary: node.failureSummary })),
  })), null, 2)}`).toEqual([]);
}

test("public and learner-facing views have no axe WCAG 2.1 A/AA violations in representative states", async ({ page }) => {
  await page.setViewportSize({ width: 334, height: 796 });

  await page.goto("/entrar");
  await expect(page.getByRole("heading", { name: "Que bom ter você de volta" })).toBeVisible();
  await expectNoA11yViolations(page, "/entrar · mobile");

  await page.route("**/api/echoa/auth/csrf", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ requestToken: "accessibility-token" }),
  }));
  await page.route("**/api/echoa/auth/register", route => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
  await page.route("**/api/echoa/auth/forgotPassword", route => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
  await page.route("**/api/echoa/auth/resetPassword", route => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
  await page.route("**/api/echoa/auth/login**", route => route.fulfill({ status: 401 }));
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();
  await expect(page.getByLabel("Como podemos chamar você?")).toBeVisible();
  await expectNoA11yViolations(page, "/entrar · registration");

  await page.getByRole("button", { name: "Voltar ao login" }).click();
  await page.getByRole("button", { name: "Esqueci minha senha" }).click();
  await expect(page.getByRole("heading", { name: "Recupere o acesso" })).toBeVisible();
  await expectNoA11yViolations(page, "/entrar · recovery request");
  await page.getByLabel("E-mail").fill("student@example.test");
  await page.getByRole("button", { name: "Enviar instruções" }).click();
  await expect(page.getByRole("heading", { name: "Defina uma nova senha" })).toBeVisible();
  await expectNoA11yViolations(page, "/entrar · set new password");
  await page.getByLabel("Código de recuperação").fill("synthetic-reset-code");
  await page.getByLabel("Senha").fill("New-Test-Password-43");
  await page.getByRole("button", { name: "Atualizar senha" }).click();
  await expect(page.getByRole("status")).toContainText("Senha atualizada");
  await expectNoA11yViolations(page, "/entrar · password reset confirmation");
  await page.getByLabel("Senha").fill("Wrong-Test-Password-42");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("status")).toContainText("Não foi possível entrar");
  await expectNoA11yViolations(page, "/entrar · login error");

  await page.goto("/");
  const dashboardHeading = page.getByRole("heading", { level: 1 });
  await expect(dashboardHeading).toBeVisible();
  const dashboardTitle = await dashboardHeading.innerText();
  if (dashboardTitle === "Continue evoluindo") {
    await expect(page.getByText("PRÉVIA ILUSTRATIVA")).toBeVisible();
    await expectNoA11yViolations(page, "/ · labeled development preview");
  } else {
    await expect(dashboardHeading).toHaveText(/^(Entre na sua conta|Seu painel está indisponível)$/);
    await expectNoA11yViolations(page, "/ · signed out");
  }

  await page.route("**/api/echoa/activities", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([activity]) }));
  await page.goto("/licoes");
  await expect(page.getByRole("heading", { name: "Simple Past" })).toBeVisible();
  await expectNoA11yViolations(page, "/licoes · populated");

  await page.route("**/api/echoa/vocabulary/reviews", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ cards: [card] }) }));
  await page.goto("/vocabulario");
  await expect(page.getByRole("heading", { name: "take part" })).toBeVisible();
  await expectNoA11yViolations(page, "/vocabulario · due card");

  await page.route("**/api/echoa/music/catalog", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([track]) }));
  await page.goto("/musicas");
  await expect(page.getByRole("heading", { name: "Morning Steps" })).toBeVisible();
  await expectNoA11yViolations(page, "/musicas · catalog");

  await page.route("**/api/echoa/music/tracks/morning-steps-01", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({
      ...track, rights: { audioRights: "Browser generated", lyricsRights: "Original", translationRights: "None", aiProcessingAllowed: false, sourceKind: "Browser generated" },
    }),
  }));
  await page.goto("/musicas/morning-steps-01");
  await expect(page.getByRole("heading", { name: "Morning Steps" })).toBeVisible();
  await expectNoA11yViolations(page, "/musicas/[trackCode] · original study track");

  await page.route("**/api/echoa/progress", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(progress) }));
  await page.goto("/evolucao");
  await expect(page.getByRole("heading", { name: "Sua evolução" })).toBeVisible();
  await expectNoA11yViolations(page, "/evolucao · no evidence");

  await page.route("**/api/echoa/goals", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ weekStartsAt: "2026-12-07", dailyMinutesTarget: 30, weeklyActiveDaysTarget: 4, dailyMinutesCompleted: 15, weeklyActiveDaysCompleted: 2, activeDays: ["2026-12-08", "2026-12-10"] }),
  }));
  await page.goto("/metas");
  await expect(page.getByRole("heading", { name: "Metas de aprendizagem" })).toBeVisible();
  await expectNoA11yViolations(page, "/metas · populated");

  await page.route("**/api/echoa/achievements", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify([{ code: "first-activity", name: "Primeiro passo", description: "Conclua sua primeira atividade avaliada.", earnedAt: "2026-12-08T13:00:00Z" }, { code: "three-day-streak", name: "Ritmo constante", description: "Pratique em três dias consecutivos.", earnedAt: null }]),
  }));
  await page.goto("/conquistas");
  await expect(page.getByRole("heading", { name: "Conquistas" })).toBeVisible();
  await expectNoA11yViolations(page, "/conquistas · earned and pending");

  await page.route("**/api/echoa/me", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ displayName: "Gabriel", preferredUiLanguage: "pt-BR", learningLanguage: "en" }),
  }));
  await page.goto("/perfil");
  await expect(page.getByRole("heading", { name: "Perfil e preferências" })).toBeVisible();
  await expectNoA11yViolations(page, "/perfil · loaded");
});
