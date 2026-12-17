import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('private signup, stamp, empty workspace, logout and sign-in', async ({ page }, info) => {
  test.skip(!!process.env.PLAYWRIGHT_BASE_URL, 'Create synthetic accounts only on the disposable local server');
  const email = randomUUID() + '@example.org';
  const password = randomUUID();
  await page.goto('/?signin');
  await page.getByRole('button', { name: 'Create a founder account' }).click();
  await page.getByLabel('Founder name').fill('River Logistics');
  await page.getByLabel('Workspace email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create workspace' }).click();
  const stamp = page.getByRole('status', { name: 'FounderOps capabilities verified' });
  if (info.project.name !== 'reduced-motion') await expect(stamp).toBeVisible();
  await expect(stamp).toHaveCount(0);
  await expect(page.getByText('Create your first decision')).toBeVisible();
  await expect(page.getByText(/DentalOps|Aarav Mehta|DEC-01/)).toHaveCount(0);
  const menu = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name: /River Logistics/ }).last().click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByLabel('Workspace email').fill(email);
  await page.getByLabel('Password or passcode').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Create your first decision')).toBeVisible();
});
