import { expect, test } from './fixtures';

// The phone layout (docs/changes/mobile-responsive/): at 390px the navigation
// is a bottom bar, panels stack, tables and the pipeline scroll inside their
// own area, and the page itself never scrolls sideways. Above the breakpoint
// the desktop sidebar is back.
const PHONE = { width: 390, height: 844 };

async function sidewaysScroll(page: import('@playwright/test').Page) {
  // Tables and the board scroll inside their own area, and their content counts
  // toward documentElement.scrollWidth, so measure the page body itself: it
  // must not be wider than the screen.
  return page.evaluate(() => document.body.scrollWidth - document.documentElement.clientWidth);
}

test.describe('at phone width', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(PHONE);
  });

  test('the dashboard stacks and does not scroll sideways', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Your menu' })).toBeVisible();
    await expect(page.getByTestId('funnel-chart')).toBeVisible();
    expect(await sidewaysScroll(page), 'the dashboard scrolls sideways').toBeLessThanOrEqual(0);
  });

  test('the funnel figures sit right of the chart, one row per stage', async ({ page }) => {
    await page.goto('/');
    const chart = page.getByTestId('funnel-chart');
    await expect(chart).toBeVisible();
    const figures = page.locator('section[aria-label="Sales funnel"] ol li');
    await expect(figures).toHaveCount(5);
    const chartBox = await chart.boundingBox();
    const firstBox = await figures.first().boundingBox();
    const lastBox = await figures.last().boundingBox();
    expect(chartBox && firstBox && lastBox).toBeTruthy();
    // Beside the chart, not in a list under it, and spread over its height.
    expect(firstBox!.x).toBeGreaterThan(chartBox!.x + chartBox!.width - 1);
    expect(Math.abs(firstBox!.y - chartBox!.y)).toBeLessThan(60);
    expect(lastBox!.y + lastBox!.height).toBeLessThanOrEqual(chartBox!.y + chartBox!.height + 1);
  });

  test('every funnel stage label fits inside its band', async ({ page }) => {
    for (const width of [360, 390, 430]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');
      const chart = page.getByTestId('funnel-chart');
      await expect(chart).toBeVisible();
      const labels = await chart.evaluate((el) => {
        const bands = [...el.querySelectorAll('path')]
          .map((p) => p.getBoundingClientRect())
          .filter((r) => r.width > 20 && r.height > 20);
        return [...el.querySelectorAll('text')].map((t, i) => {
          // A band narrows toward the next stage, so the width available
          // to its centred label is the average of the two band widths.
          const middleWidth = (bands[i].width + (bands[i + 1]?.width ?? bands[i].width)) / 2;
          return {
            name: t.textContent,
            textWidth: t.getBoundingClientRect().width,
            middleWidth,
          };
        });
      });
      expect(labels).toHaveLength(5);
      for (const label of labels) {
        expect(
          label.textWidth,
          `"${label.name}" spills outside its funnel band at ${width}px`,
        ).toBeLessThanOrEqual(label.middleWidth - 2);
      }
    }
  });

  test('navigation is a bottom bar and reaches every section', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Sections' });
    await expect(nav).toBeVisible();
    const box = await nav.boundingBox();
    expect(box, 'the navigation has a box').not.toBeNull();
    // The bar sits in the bottom quarter of the phone screen.
    expect(box!.y).toBeGreaterThan(PHONE.height * 0.75);

    await nav.getByRole('link', { name: 'Contacts' }).click();
    await expect(page.getByRole('heading', { name: 'Contacts' })).toBeVisible();
    expect(await sidewaysScroll(page), 'contacts scrolls sideways').toBeLessThanOrEqual(0);
  });

  test('a table scrolls inside its panel, not the page', async ({ page }) => {
    await page.goto('/deals');
    await expect(page.getByRole('table')).toBeVisible();
    expect(await sidewaysScroll(page), 'deals scrolls sideways').toBeLessThanOrEqual(0);
  });

  test('the pipeline shows one column at a time and scrolls to the next', async ({ page }) => {
    await page.goto('/pipeline');
    const newColumn = page.getByRole('region', { name: 'New column' });
    await expect(newColumn.locator('[data-deal-id]').first()).toBeVisible();
    expect(await sidewaysScroll(page), 'the pipeline page scrolls sideways').toBeLessThanOrEqual(0);

    const qualified = page.getByRole('region', { name: 'Qualified column' });
    await qualified.scrollIntoViewIfNeeded();
    await expect(qualified.locator('[data-deal-id]').first()).toBeVisible();
  });

  test('a card drags by touch without selecting its text', async ({ page }) => {
    await page.goto('/pipeline');
    const card = page.locator('[data-deal-id]').first();
    await expect(card).toBeVisible();
    await expect(page.getByText('Drag a card by its grip')).toBeVisible();
    const styles = await card.evaluate((el) => {
      const handle = el.querySelector('[data-testid="drag-handle"]')!;
      const cardStyle = getComputedStyle(el);
      const handleStyle = getComputedStyle(handle);
      return {
        userSelect: cardStyle.userSelect,
        cardTouchAction: cardStyle.touchAction,
        handleTouchAction: handleStyle.touchAction,
        handleWidth: handle.getBoundingClientRect().width,
      };
    });
    expect(styles.userSelect).toBe('none');
    expect(styles.cardTouchAction).toBe('pan-y');
    expect(styles.handleTouchAction).toBe('none');
    expect(styles.handleWidth).toBeGreaterThanOrEqual(44);
  });

  test('Light theme is light on a dark-mode phone and survives a reload', async ({ page }) => {
    // The phone itself is in dark mode, as on the user's preview test: an
    // explicit Light choice must still paint light, not follow the device.
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    const body = page.locator('body');
    const background = () => body.evaluate((el) => getComputedStyle(el).backgroundColor);
    const choose = async (theme: 'Light' | 'Dark' | 'System') => {
      await page.getByRole('button', { name: 'Your menu' }).click();
      await page.getByRole('menuitemradio', { name: theme }).click();
      await page.keyboard.press('Escape');
    };

    await choose('Dark');
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
    await expect.poll(background).toBe('rgb(4, 35, 46)');

    await choose('Light');
    await expect(page.locator('html')).not.toHaveAttribute('data-mode');
    // The meta tag names Light alone, so the phone browser must not force-darken it.
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light');
    await expect.poll(background).toBe('rgb(240, 244, 245)');
    expect(await body.evaluate((el) => getComputedStyle(el).color)).toBe('rgb(7, 59, 76)');

    await page.reload();
    await expect(page.locator('html')).not.toHaveAttribute('data-mode');
    await expect.poll(background).toBe('rgb(240, 244, 245)');

    await choose('System');
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
    await expect.poll(background).toBe('rgb(4, 35, 46)');
  });

  test('a form dialog fits the screen', async ({ page }) => {
    await page.goto('/contacts');
    await page.getByRole('button', { name: /Add contact/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const box = await dialog.boundingBox();
    expect(box, 'the dialog has a box').not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(PHONE.width);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(PHONE.height);
  });
});

test('at desktop width the sidebar layout is retained', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Sections' });
  await expect(nav).toBeVisible();
  const box = await nav.boundingBox();
  expect(box, 'the navigation has a box').not.toBeNull();
  // The sidebar navigation sits at the left, near the top, not at the bottom.
  expect(box!.x).toBeLessThan(300);
  expect(box!.y).toBeLessThan(450);
  await expect(page.getByText('Every customer, every deal.')).toBeVisible();
});
