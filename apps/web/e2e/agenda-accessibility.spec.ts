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

test("signed-out Agenda has no axe WCAG 2.1 A/AA violations on mobile and desktop", async ({ page }) => {
  for (const viewport of [{ width: 334, height: 796 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/agenda");

    await expect(page.getByRole("heading", { name: "Agenda de estudos" })).toBeVisible();
    await expect(page.getByText("Entre na sua conta para ver seus planos de estudo.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/entrar");
    await expectNoA11yViolations(page, `/agenda · signed out · ${viewport.width}px`);
  }
});
