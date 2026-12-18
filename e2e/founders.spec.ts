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
  const panel = page.locator('summary').filter({hasText:'Market research'});
  await panel.click();
  await page.getByLabel(/Business objective/).fill('Validate refrigerated freight software in London');
  await page.getByRole('button',{name:'Start research'}).click();
  await expect(page.getByText(/Research blocked .*Gemini is not configured/)).toBeVisible();
  await panel.click();
  const menu = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('button', { name: /River Logistics/ }).last().click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByLabel('Workspace email').fill(email);
  await page.getByLabel('Password or passcode').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Create your first decision')).toBeVisible();
});

test('fresh judge context opens the isolated fixture workspace', async ({ page }) => {
  test.skip(!!process.env.PLAYWRIGHT_BASE_URL, 'Only use the local judge credential on loopback');
  await page.goto('/?signin');
  await page.getByLabel('Workspace email').fill('judge@founderops.invalid');
  await page.getByLabel('Password or passcode').fill(process.env.LOCAL_JUDGE_KEY!);
  const login = page.waitForResponse(r => r.url().endsWith('/api/v1/auth/login'));
  await page.getByRole('button', { name: 'Sign in' }).click();
  expect((await (await login).json()).user.workspaceId).toBe('ws-judge');
  await expect(page.getByText('DEC-01').first()).toBeVisible();
  await expect(page.getByRole('status', { name: 'FounderOps capabilities verified' })).toHaveCount(0);
  const menu = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menu.isVisible()) await menu.click();
  else await page.locator('aside').first().hover();
  await expect(page.getByText('Judge sandbox').last()).toBeVisible();
  await expect(page.getByText('Demo Judge').last()).toBeVisible();
});

test('one-click login enters workspace cleanly on /?signin', async ({ page }, info) => {
  await page.goto('/?signin');
  await expect(page.getByRole('button', { name: 'Create a founder account' })).toBeVisible();
  const quickBtn = page.getByRole('button', { name: 'One-click login' });
  await expect(quickBtn).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await quickBtn.click();
  const stamp = page.getByRole('status', { name: 'FounderOps capabilities verified' });
  if (info.project.name !== 'reduced-motion') await expect(stamp).toBeVisible();
  await expect(stamp).toHaveCount(0);
  await expect(page.getByRole('heading', { name: /Command Center/i })).toBeVisible();
  await expect(page.getByText('DEC-01').first()).toBeVisible();

  // Verify 64px collapsed -> 240px hover-expand overlay -> 64px auto-collapse on desktop
  if ((page.viewportSize()?.width ?? 0) >= 1024) {
    const aside = page.locator('aside').first();
    const main = page.locator('main').first();
    const collapsedAside = await aside.boundingBox();
    const mainBefore = await main.boundingBox();
    expect(Math.round(collapsedAside!.width)).toBe(64);
    await aside.hover();
    await expect.poll(async () => Math.round((await aside.boundingBox())!.width)).toBe(240);
    const mainDuring = await main.boundingBox();
    expect(Math.round(mainDuring!.x)).toBe(Math.round(mainBefore!.x));
    await page.mouse.move(700, 300);
    await expect.poll(async () => Math.round((await aside.boundingBox())!.width)).toBe(64);
  }

  // Navigate to Decisions and test manual Add evidence form
  const menu = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menu.isVisible().catch(() => false)) {
    await menu.click();
    await page.getByRole('navigation', { name: /Primary navigation/i }).getByRole('button', { name: /Decisions/i }).last().click();
  } else {
    await page.getByRole('navigation', { name: /Primary navigation/i }).getByRole('button', { name: /Decisions/i }).first().click();
  }
  await expect(page.getByText(/Acceptance Criteria|AC-04/i).first()).toBeVisible();
  const compactEvidenceTab = page.getByRole('tab', { name: /^Evidence/i });
  if (await compactEvidenceTab.isVisible().catch(() => false)) {
    await compactEvidenceTab.click();
  }
  await page.getByRole('button', { name: 'Add evidence' }).click();
  await page.getByLabel('Evidence title').fill('SmileBridge Clinic Pilot Call');
  await page.getByLabel('Source transcript / document text').fill('Founder confirmed we spend 90 minutes daily and commit to a paid pilot next week.');
  await page.getByLabel('Verbatim quote / excerpt').fill('commit to a paid pilot next week');
  await page.getByRole('button', { name: /Verify & add evidence/i }).click();
  await expect(page.getByText('SmileBridge Clinic Pilot Call').first()).toBeVisible();
});
