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
