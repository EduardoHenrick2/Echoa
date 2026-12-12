import { expect, test } from "@playwright/test";

const sizes = [[334, 796], [390, 844], [640, 796], [768, 1024], [1024, 1024], [1440, 900]] as const;

test("agenda keeps its page identity and accessible sign-in state at all supported viewports", async ({ page }) => {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.goto("/agenda");

    await expect(page.getByRole("heading", { name: "Agenda de estudos" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Acesse sua agenda" })).toBeVisible();
    await expect(page.getByText("Entre na sua conta para ver seus planos de estudo.")).toBeVisible();
    await expect(page.getByRole("link", { name: /Entrar/ })).toHaveAttribute("href", "/entrar");
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth, `horizontal overflow at ${width}x${height}`).toBeLessThanOrEqual(dimensions.clientWidth);
  }
});
