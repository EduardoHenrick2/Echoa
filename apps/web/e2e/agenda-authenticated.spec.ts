import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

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

test("@synthetic authenticated Agenda shows the weekly plan and only actionable today's links", async ({ page }) => {
  test.skip(process.env.ECHOA_TEST_AGENDA_FIXTURE !== "1", "run with the isolated Agenda HTTP fixture");
  test.setTimeout(60_000);

  const baseURL = test.info().project.use.baseURL ?? "http://localhost:3001";
  await page.context().addCookies([{
    name: "echoa.auth",
    value: "agenda-synthetic-session",
    url: baseURL,
  }]);

  for (const viewport of [{ width: 334, height: 796 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/agenda");

    await expect(page.getByRole("heading", { name: "Agenda de estudos" })).toBeVisible();
    await expect(page.getByText("PLANO SEMANAL · UTC")).toBeVisible();
    const today = page.locator("[data-today='true']");
    await expect(today).toHaveCount(1);
    await expect(today.getByText("HOJE", { exact: true })).toBeVisible();
    await expect(today.locator("time[aria-current='date']")).toHaveCount(1);
    await expect(today.getByText("1 de 4 concluídas")).toBeVisible();
    await expect(today.getByText("Disponível", { exact: true })).toBeVisible();
    await expect(today.getByText("Em andamento", { exact: true })).toBeVisible();
    await expect(today.getByText("Concluída", { exact: true })).toBeVisible();
    await expect(today.getByText("Pendente", { exact: true })).toBeVisible();

    await expect(page.getByRole("link", { name: "Iniciar Lição disponível" }))
      .toHaveAttribute("href", "/licoes/grammar-simple-past-01?planItemId=agenda-available");
    await expect(page.getByRole("link", { name: "Retomar Leitura em andamento" }))
      .toHaveAttribute("href", "/licoes/reading-park-01?planItemId=agenda-progress");
    await expect(page.getByRole("link", { name: "Iniciar Escuta concluída" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Iniciar Vocabulário pendente" })).toHaveCount(0);
    await expect(page.getByText("Nenhuma atividade foi planejada para este dia.")).toHaveCount(6);

    await expectNoA11yViolations(page, `/agenda · synthetic authenticated week · ${viewport.width}px`);
    await expectNoHorizontalOverflow(page, viewport.width);
  }
});
