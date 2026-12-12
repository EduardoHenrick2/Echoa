import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectNoA11yViolations(page: Page, viewport: string) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(result.violations, `${viewport}: ${JSON.stringify(result.violations.map(({ id, impact, description, nodes }) => ({
    id, impact, description, nodes: nodes.map(node => ({ target: node.target, summary: node.failureSummary })),
  })), null, 2)}`).toEqual([]);
}

async function expectNoHorizontalOverflow(page: Page, width: number) {
  const dimensions = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(dimensions.scrollWidth, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(dimensions.clientWidth);
}

test("Tutor consent states remain accessible in Firefox and WebKit", async ({ page }) => {
  test.setTimeout(60_000);

  for (const viewport of [{ width: 334, height: 796 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    await page.route("**/api/echoa/progress", route => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ recentEvidence: [
        { skill: "Grammar", difficulty: 1, correct: false, observedAt: "2026-12-10T12:00:00Z" },
        { skill: "Grammar", difficulty: 1, correct: false, observedAt: "2026-12-09T12:00:00Z" },
      ] }),
    }));

    await page.goto("/tutor");
    await expect(page.getByRole("heading", { name: /Tutor IA/ })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Usar meu progresso salvo para sugerir cenário e personalizar o retorno" }))
      .not.toBeChecked();
    await expectNoA11yViolations(page, `/tutor · initial · ${viewport.width}px`);
    await expectNoHorizontalOverflow(page, viewport.width);

    const consent = page.getByRole("checkbox", { name: "Usar meu progresso salvo para sugerir cenário e personalizar o retorno" });
    await consent.check();
    await expect(page.getByRole("status")).toContainText("Os 2 resultados recentes de gramática");
    await expectNoA11yViolations(page, `/tutor · consented progress · ${viewport.width}px`);
    await expectNoHorizontalOverflow(page, viewport.width);
  }
});

test("signed-out entry screens render accessibly across browser engines and responsive widths", async ({ page }) => {
  test.setTimeout(90_000);

  const viewports = [
    { width: 334, height: 796 },
    { width: 390, height: 844 },
    { width: 640, height: 796 },
    { width: 768, height: 1024 },
    { width: 1024, height: 1024 },
    { width: 1440, height: 900 },
  ];

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto("/entrar");
    await expect(page.getByRole("heading", { name: "Que bom ter você de volta" })).toBeVisible();
    await expectNoA11yViolations(page, `/entrar · ${viewport.width}px`);
    await expectNoHorizontalOverflow(page, viewport.width);

    await page.goto("/agenda");

    await expect(page.getByRole("heading", { name: "Agenda de estudos" })).toBeVisible();
    await expect(page.getByText("Entre na sua conta para ver seus planos de estudo.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/entrar");
    await expectNoA11yViolations(page, `/agenda · ${viewport.width}px`);
    await expectNoHorizontalOverflow(page, viewport.width);
  }
});
