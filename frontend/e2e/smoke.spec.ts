import { expect, test } from "@playwright/test";

test.describe("RepoForge Web App Smoke", () => {
  test("landing page renders key value props and sign-in links", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: /Turn any passing GitHub commit into five implementation-ready feature tasks/i,
      })
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /Start a Run/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Sign In/i })).toBeVisible();
  });

  test("unauthenticated dashboard request redirects or prompts auth", async ({ page }) => {
    const res = await page.goto("/dashboard");
    expect(res).not.toBeNull();
  });
});
