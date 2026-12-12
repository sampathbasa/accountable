import { expect, test } from './fixtures';

// For the eye check against docs/mockups/2-stage-colors and docs/spec.md 2.1, in both modes.
// Saved in test-results/screenshots/.
for (const mode of ['light', 'dark'] as const) {
  for (const size of [
    { width: 1440, height: 900 },
    { width: 1280, height: 800 },
  ]) {
    test(`dashboard and pipeline at ${size.width}Ã—${size.height} in ${mode} mode`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto('/');
      await page.evaluate((saved) => localStorage.setItem('accountable-mode', saved), mode);
      await page.reload();
      await expect(page.getByRole('button', { name: 'Your menu' })).toBeVisible();
      await expect(page.getByRole('combobox', { name: /Search organizations, contacts and deals/ })).toBeVisible();

      await expect(page.getByTestId('funnel-chart').locator('.recharts-funnel-trapezoid')).toHaveCount(5);
      await page.screenshot({ path: `test-results/screenshots/dashboard-${mode}-${size.width}.png`, fullPage: true });
      const page1 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(page1, 'the dashboard scrolls sideways').toBeLessThanOrEqual(0);

      await page.goto('/pipeline');
      await expect(page.getByRole('region', { name: 'New column' }).locator('[data-deal-id]').first()).toBeVisible();
      await page.screenshot({ path: `test-results/screenshots/pipeline-${mode}-${size.width}.png`, fullPage: true });
      const page2 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(page2, 'the pipeline page scrolls sideways (only the board may)').toBeLessThanOrEqual(0);
    });
  }
}

test.describe('the sign-in screen', () => {
  test.use({ signedIn: false });

  test('in light mode', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await page.screenshot({ path: 'test-results/screenshots/sign-in-light.png', fullPage: true });
  });
});

test('the open user menu in light mode', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Your menu' }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.screenshot({ path: 'test-results/screenshots/menu-light.png' });
});
