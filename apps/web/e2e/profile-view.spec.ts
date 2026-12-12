import { expect, test } from "@playwright/test";

const profile = { displayName: "Gabriel", preferredUiLanguage: "pt-BR", learningLanguage: "en" };
const sizes = [[334, 796], [390, 844], [640, 796], [768, 1024], [1024, 1024], [1440, 900]] as const;

async function mockProfile(page: import("@playwright/test").Page) {
  await page.route("**/api/echoa/me", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify(profile),
  }));
}

test("profile settings preserve account controls and fit all supported viewport sizes", async ({ page }) => {
  await mockProfile(page);
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.goto("/perfil");
    await expect(page.getByRole("heading", { name: "Perfil e preferências" })).toBeVisible();
    await expect(page.getByLabel("Nome de exibição")).toHaveValue("Gabriel");
    await expect(page.getByLabel("Idioma da interface")).toHaveValue("pt-BR");
    await expect(page.getByLabel("Idioma de aprendizagem")).toHaveValue("EN");
    await expect(page.getByRole("button", { name: "Baixar uma cópia dos meus dados" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sair da conta" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Excluir conta e dados" })).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth, `horizontal overflow at ${width}x${height}`).toBeLessThanOrEqual(dimensions.clientWidth);
  }
});

test("profile updates display preferences with the existing CSRF-protected contract", async ({ page }) => {
  await page.route("**/api/echoa/me", route => route.request().method() === "PATCH"
    ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...profile, displayName: "Gabi", preferredUiLanguage: "en-US" }) })
    : route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(profile) }));
  await page.route("**/api/echoa/auth/csrf", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ requestToken: "profile-test-token" }),
  }));
  let savedBody: Record<string, string> | undefined;
  let savedCsrf: string | undefined;
  page.on("request", request => {
    if (request.url().endsWith("/api/echoa/me") && request.method() === "PATCH") {
      savedBody = request.postDataJSON() as Record<string, string>;
      savedCsrf = request.headers()["x-csrf-token"];
    }
  });

  await page.goto("/perfil");
  await page.getByLabel("Nome de exibição").fill("Gabi");
  await page.getByLabel("Idioma da interface").selectOption("en-US");
  await page.getByRole("button", { name: "Salvar preferências" }).click();

  await expect(page.getByRole("status")).toContainText("Preferências salvas.");
  expect(savedBody).toEqual({ displayName: "Gabi", preferredUiLanguage: "en-US" });
  expect(savedCsrf).toBe("profile-test-token");
  await expect(page.getByLabel("Nome de exibição")).toHaveValue("Gabi");
});

test("profile downloads the existing learner data export", async ({ page }) => {
  await mockProfile(page);
  await page.route("**/api/echoa/me/export", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ profile, exportedAt: "2026-12-11T00:00:00Z" }),
  }));
  await page.goto("/perfil");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar uma cópia dos meus dados" }).click();
  expect((await download).suggestedFilename()).toBe("echoa-data-export.json");
  await expect(page.getByRole("status")).toContainText("Sua cópia de dados foi baixada.");
});

test("profile protects account deletion behind password and explicit confirmation", async ({ page }) => {
  await mockProfile(page);
  await page.route("**/api/echoa/auth/csrf", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ requestToken: "delete-test-token" }),
  }));
  let deletedBody: { password: string } | undefined;
  let deletedCsrf: string | undefined;
  await page.route("**/api/echoa/me", route => {
    if (route.request().method() !== "DELETE") return route.fallback();
    deletedBody = route.request().postDataJSON() as { password: string };
    deletedCsrf = route.request().headers()["x-csrf-token"];
    return route.fulfill({ status: 204 });
  });

  await page.goto("/perfil");
  const deleteButton = page.getByRole("button", { name: "Excluir permanentemente" });
  await expect(deleteButton).toBeDisabled();
  await page.getByLabel("Confirme sua senha").fill("Correct-Horse-123");
  await expect(deleteButton).toBeDisabled();
  await page.getByLabel("Entendo que esta ação é permanente.").check();
  await expect(deleteButton).toBeEnabled();
  await deleteButton.click();
  await expect(page).toHaveURL(/\/entrar$/);
  expect(deletedBody).toEqual({ password: "Correct-Horse-123" });
  expect(deletedCsrf).toBe("delete-test-token");
});

test("profile sends signed-out learners to sign-in and retries temporary load errors by keyboard", async ({ page }) => {
  await page.route("**/api/echoa/me", route => route.fulfill({ status: 401 }));
  await page.goto("/perfil");
  await expect(page.getByRole("heading", { name: "Perfil e preferências" })).toBeVisible();
  await expect(page.getByText("Entre na sua conta para editar o perfil.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/entrar");
  await expect(page.getByRole("button", { name: /Tentar novamente/ })).toHaveCount(0);

  let requests = 0;
  let recover = false;
  await page.unrouteAll();
  await page.route("**/api/echoa/me", route => {
    requests += 1;
    return recover
      ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(profile) })
      : route.fulfill({ status: 503 });
  });
  await page.goto("/perfil");
  await expect(page.getByText("Não foi possível carregar o perfil.")).toBeVisible();
  const retry = page.getByRole("button", { name: /Tentar novamente/ });
  await retry.focus();
  await expect(retry).toBeFocused();
  recover = true;
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Informações do perfil" })).toBeVisible();
  expect(requests).toBeGreaterThan(1);
});
