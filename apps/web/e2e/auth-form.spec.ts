import { expect, test } from "@playwright/test";

const sizes = [[334, 796], [390, 844], [640, 796], [768, 1024], [1024, 1024], [1440, 900]] as const;

async function mockCsrf(page: import("@playwright/test").Page) {
  await page.route("**/api/echoa/auth/csrf", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ requestToken: "auth-test-token" }),
  }));
}

test("sign-in view fits all supported viewport sizes and exposes keyboard-accessible account options", async ({ page }) => {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.goto("/entrar");
    await expect(page.getByRole("heading", { name: "Que bom ter você de volta" })).toBeVisible();
    await expect(page.getByLabel("E-mail")).toBeVisible();
    await expect(page.getByLabel("Senha")).not.toHaveAttribute("minlength");
    await expect(page.getByRole("button", { name: "Criar conta" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Esqueci minha senha" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Quem somos" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Como a Echoa funciona" })).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth, `horizontal overflow at ${width}x${height}`).toBeLessThanOrEqual(dimensions.clientWidth);
  }
});

test("registration submits the existing CSRF-protected payload and retains the local-mail notice", async ({ page }) => {
  await mockCsrf(page);
  let submitted: Record<string, string> | undefined;
  let csrf: string | undefined;
  await page.route("**/api/echoa/auth/register", route => {
    submitted = route.request().postDataJSON() as Record<string, string>;
    csrf = route.request().headers()["x-csrf-token"];
    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });

  await page.goto("/entrar");
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();
  await expect(page.getByLabel("Senha")).toHaveAttribute("minlength", "8");
  await page.getByLabel("E-mail").fill("student@example.test");
  await page.getByLabel("Como podemos chamar você?").fill("Estudante");
  await page.getByLabel("Senha").fill("Long-Test-Password-42");
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();

  await expect(page.getByRole("status")).toContainText("Seus dados foram recebidos");
  expect(submitted).toEqual({ email: "student@example.test", password: "Long-Test-Password-42", displayName: "Estudante", preferredUiLanguage: "pt-BR" });
  expect(csrf).toBe("auth-test-token");
  await expect(page.getByRole("status")).toContainText("echoa-dev-mail");
});

test("password recovery advances through reset code and returns to sign-in", async ({ page }) => {
  await mockCsrf(page);
  const requests: Array<{ url: string; body: Record<string, string>; csrf: string | undefined }> = [];
  for (const endpoint of ["forgotPassword", "resetPassword"]) {
    await page.route(`**/api/echoa/auth/${endpoint}`, route => {
      requests.push({ url: route.request().url(), body: route.request().postDataJSON() as Record<string, string>, csrf: route.request().headers()["x-csrf-token"] });
      return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    });
  }

  await page.goto("/entrar");
  await page.getByRole("button", { name: "Esqueci minha senha" }).click();
  await page.getByLabel("E-mail").fill("student@example.test");
  await page.getByRole("button", { name: "Enviar instruções" }).click();
  await expect(page.getByRole("heading", { name: "Defina uma nova senha" })).toBeVisible();
  await expect(page.getByLabel("Senha")).toHaveAttribute("minlength", "8");
  await page.getByLabel("Código de recuperação").fill("test-reset-code");
  await page.getByLabel("Senha").fill("New-Test-Password-43");
  await page.getByRole("button", { name: "Atualizar senha" }).click();

  await expect(page.getByRole("heading", { name: "Que bom ter você de volta" })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Senha atualizada");
  expect(requests.map(item => item.body)).toEqual([
    { email: "student@example.test" },
    { email: "student@example.test", resetCode: "test-reset-code", newPassword: "New-Test-Password-43" },
  ]);
  expect(requests.every(item => item.csrf === "auth-test-token")).toBe(true);
});

test("sign-in reports a generic credential failure without dropping the form", async ({ page }) => {
  await mockCsrf(page);
  await page.route("**/api/echoa/auth/login**", route => route.fulfill({ status: 401 }));
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill("student@example.test");
  await page.getByLabel("Senha").fill("Wrong-Test-Password-42");
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page.getByRole("status")).toHaveText("Não foi possível entrar. Confira seus dados e se o e-mail está confirmado.");
  await expect(page.getByLabel("E-mail")).toHaveValue("student@example.test");
  await expect(page.getByLabel("Senha")).toHaveValue("Wrong-Test-Password-42");
});

test("disabled hosted auth reports unavailability instead of a local API hint", async ({ page }) => {
  await page.route("**/api/echoa/auth/csrf", route => route.fulfill({ status: 404 }));
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill("student@example.test");
  await page.getByLabel("Senha").fill("Short1!");
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page.getByRole("status")).toHaveText("A autenticação está desativada ou indisponível no momento.");
  await expect(page.getByRole("status")).not.toContainText("API local");
});

test("real network failure reports a connection error distinct from disabled auth", async ({ page }) => {
  await page.route("**/api/echoa/auth/csrf", route => route.abort());
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill("student@example.test");
  await page.getByLabel("Senha").fill("Short1!");
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page.getByRole("status")).toHaveText("Não foi possível conectar à Echoa. Verifique sua conexão e tente novamente.");
});

test("direct registration without email confirmation returns to sign-in with confirmation message", async ({ page }) => {
  await mockCsrf(page);
  await page.route("**/api/echoa/auth/register", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ emailConfirmationRequired: false }),
  }));

  await page.goto("/entrar");
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();
  await page.getByLabel("E-mail").fill("direct@example.test");
  await page.getByLabel("Como podemos chamar você?").fill("Direto");
  await page.getByLabel("Senha").fill("Direct-Test-Pass-42");
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Que bom ter você de volta" })).toBeVisible();
  await expect(page.getByLabel("E-mail")).toHaveValue("direct@example.test");
  await expect(page.getByLabel("Senha")).toHaveValue("");
  await expect(page.getByRole("status")).toHaveText("Solicitação recebida. Se este e-mail ainda não tinha conta, você já pode entrar; se já existia cadastro, use sua senha atual ou recupere o acesso.");
});

test("sign-in reports temporary lockout when Identity returns LockedOut", async ({ page }) => {
  await mockCsrf(page);
  await page.route("**/api/echoa/auth/login**", route => route.fulfill({
    status: 401,
    contentType: "application/json",
    body: JSON.stringify({ detail: "LockedOut" }),
  }));

  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill("student@example.test");
  await page.getByLabel("Senha").fill("Wrong-Test-Password-42");
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page.getByRole("status")).toHaveText("Muitas tentativas incorretas. Por segurança, aguarde 15 minutos e tente novamente.");
});

test("password recovery without SMTP explains that email recovery is not configured", async ({ page }) => {
  await mockCsrf(page);
  await page.route("**/api/echoa/auth/forgotPassword", route => route.fulfill({
    status: 503,
    contentType: "application/json",
    body: JSON.stringify({ error: "email_delivery_not_configured" }),
  }));

  await page.goto("/entrar");
  await page.getByRole("button", { name: "Esqueci minha senha" }).click();
  await page.getByLabel("E-mail").fill("student@example.test");
  await page.getByRole("button", { name: "Enviar instruções" }).click();

  await expect(page.getByRole("status")).toHaveText("A recuperação de senha por e-mail ainda não está configurada neste ambiente.");
});
