import { expect, test } from './fixtures';

// R14.1 to R14.6, against the test mode's stand-in for Supabase Auth.
test.use({ signedIn: false });

async function signIn(page: import('@playwright/test').Page, email: string, password: string) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('signed out, a page shows the sign-in screen, and after signing in that page opens', async ({ page }) => {
  await page.goto('/deals');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Sections' })).toBeHidden();

  await signIn(page, 'test@example.com', 'test-password');
  await expect(page.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible();
  await expect(page.locator('tbody tr').first()).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/deals');

  // A reload stays signed in.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible();
});

test.describe('a wrong password', () => {
  // The browser logs Supabase's 400.
  test.use({ expectedConsole: [/400/] });

  test('shows its message', async ({ page }) => {
    await page.goto('/');
    await signIn(page, 'test@example.com', 'not-the-password');
    await expect(page.getByText("That email and password don't match. Check them and try again.")).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  });
});

test('blank fields say what is missing', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Enter your email')).toBeVisible();
  await expect(page.getByText('Enter your password')).toBeVisible();
});

test.describe('a session removed in another tab', () => {
  // The next call is refused with 401.
  test.use({ expectedConsole: [/401/] });

  test('shows the sign-in screen at the next action', async ({ page }) => {
    await page.goto('/');
    await signIn(page, 'test@example.com', 'test-password');
    await expect(page.getByRole('navigation', { name: 'Sections' })).toBeVisible();

    const other = await page.context().newPage();
    await other.goto('/');
    await other.evaluate(() => localStorage.removeItem('accountable-session'));
    await other.close();

    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  });
});

test('an API route without a token gets 401', async ({ request }) => {
  const r = await request.get('/api/organizations');
  expect(r.status()).toBe(401);
  expect(await r.json()).toEqual({ detail: 'Sign in to continue' });
});