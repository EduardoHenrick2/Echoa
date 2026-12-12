import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const consentLabel = "Usar meu progresso salvo para sugerir cenário e personalizar o retorno";

async function expectNoA11yViolations(page: Page, state: string) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(result.violations, `${state}: ${JSON.stringify(result.violations.map(({ id, impact, description, nodes }) => ({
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

test("Tutor initial and consented progress states meet axe WCAG 2.1 A/AA", async ({ page }) => {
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
    const consent = page.getByRole("checkbox", { name: consentLabel });
    await expect(consent).not.toBeChecked();
    await expect(page.getByRole("status")).toContainText("Opcional");
    await expectNoA11yViolations(page, `/tutor · initial · ${viewport.width}px`);
    await expectNoHorizontalOverflow(page, viewport.width);

    await consent.check();
    await expect(page.getByRole("status")).toContainText("Os 2 resultados recentes de gramática");
    await expect(page.getByRole("button", { name: /Ontem.*Sugestão/ })).toBeVisible();
    await expectNoA11yViolations(page, `/tutor · consented progress · ${viewport.width}px`);
    await expectNoHorizontalOverflow(page, viewport.width);
  }
});
