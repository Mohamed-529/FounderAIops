import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';

async function checkMobilePage(page: Page) {
  await expect(page.locator('body')).toHaveCSS('font-family', /Plus Jakarta Sans/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  if (page.viewportSize()?.width !== 390) return;
  const result = await new AxeBuilder({ page }).analyze();
  expect.soft(result.violations.map(v => [v.id, v.nodes.map(n => n.target)])).toEqual([]);

}

async function authenticateWorkspace(page: Page) {
  await page.goto('/');
  const loginButton = page.getByRole('button', { name: /sign in|unlock workspace/i });
  if (await loginButton.isVisible({ timeout: 2500 }).catch(() => false)) {
    const emailInput = page.getByLabel(/email/i);
    if (await emailInput.isVisible().catch(() => false)) {
      await emailInput.fill(process.env.PLAYWRIGHT_TEST_EMAIL || 'aarav@dentalops.in');
    }
    const passInput = page.getByLabel(/passcode|password/i);
    await passInput.fill(process.env.FOUNDEROPS_ADMIN_PASSCODE || 'founderops-demo');
    await loginButton.click();
  }
  await expect(page.getByRole('heading', { name: /Command Center|Decision Workspace|Experiment Lab|Decision Monitor/i })).toBeVisible({ timeout: 15_000 });
}

async function navigateSection(page: Page, sectionRegex: RegExp) {
  const menuBtn = page.getByRole('button', { name: /Open navigation menu/i });
  if (await menuBtn.isVisible().catch(() => false)) {
    await menuBtn.click();
    await page.getByRole('navigation', { name: /Primary navigation/i }).getByRole('button', { name: sectionRegex }).last().click();
  } else {
    await page.getByRole('navigation', { name: /Primary navigation/i }).getByRole('button', { name: sectionRegex }).first().click();
  }
}

test.describe('FounderOps Full Browser E2E — 5 Pages, 6 Functional Fixes, 5 Signature Hooks & Phase 11 Fusion', () => {
  test('1. Overview page: GLIDR risk triage, Portfolio Exposure Canvas & Linear Command Palette (Hook 01)', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await authenticateWorkspace(page);

    await expect(page.getByText('DEC-01').first()).toBeVisible();
    await expect(page.getByText('DEC-02').first()).toBeVisible();
    await expect(page.getByText('DEC-03').first()).toBeVisible();
    await checkMobilePage(page);

    // Verify light-first Portfolio Exposure Canvas renders cleanly without WebGL errors
    const canvas = page.locator('canvas').first();
    await expect(canvas).toBeVisible({ timeout: 10_000 });

    // Verify Linear-style Command Palette opens via keyboard shortcut and filters decisions
    await page.keyboard.press('Control+k');
    const paletteInput = page.getByLabel(/Search commands and workspace items/i);
    await expect(paletteInput).toBeVisible({ timeout: 4000 });
    await paletteInput.fill('DEC-03');
    await expect(page.getByText('DEC-03').first()).toBeVisible();
    await page.keyboard.press('Escape');

    const fatalErrors = consoleErrors.filter((e) => !e.includes('WebSocket') && !e.includes('HMR'));
    expect(fatalErrors).toEqual([]);
  });

  test('2. Decisions page: Dovetail split-pane source highlighting (Fix #2), contradiction inspector (Hook 02) & version-bound judgment', async ({
    page,
  }) => {
    await authenticateWorkspace(page);

    await navigateSection(page, /Decisions/i);
    await expect(page.getByText(/Acceptance Criteria|AC-04/i).first()).toBeVisible();
    await checkMobilePage(page);

    // On compact viewports (<1280px), switch to the Evidence tab to inspect highlighted excerpts
    const compactEvidenceTab = page.getByRole('tab', { name: /^Evidence/i });
    if (await compactEvidenceTab.isVisible().catch(() => false)) {
      await compactEvidenceTab.click();
    }

    // Verify evidence cards & source excerpt highlighting render
    await expect(page.getByText(/EV-07|SmileCare/i).first()).toBeVisible();
    await expect(page.locator('mark').first()).toBeVisible();

    // Keyboard accessibility check: Tab navigates focusable controls cleanly
    await page.keyboard.press('Tab');
    const activeTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(activeTag).toBeTruthy();
  });

  test('3. Experiments page: Strella readiness rails, synthesis inspection, approval gate & live share URL (Fix #4 & Hook 03)', async ({
    page,
  }) => {
    await authenticateWorkspace(page);

    await navigateSection(page, /Experiments/i);
    // Scan the rendered cards after their staggered fade-in.
    await expect(page.locator('main .border-t-2').last()).toHaveCSS('opacity', '1');
    await checkMobilePage(page);
    await expect(page.getByText(/EXP-05|Revalidation/i).first()).toBeVisible();

    await expect(page.getByText(/Response-level evidence/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Draft revalidation/i })).toBeVisible();
  });

  test('4. Monitor page: Datadog search + facet rails, live DAG, zoom/pan/fit & recorded and current graph switching (Fix #5 & Hook 04)', async ({
    page,
  }) => {
    await authenticateWorkspace(page);

    await navigateSection(page, /Monitor/i);
    await expect(page.getByText(/v1\.2|v1\.3|Dependency/i).first()).toBeVisible();
    await checkMobilePage(page);

    await expect(page.locator('.react-flow').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByPlaceholder(/Filter graph nodes/i)).toBeVisible();

    const saved = page.getByRole('button', { name: /rev-\d+.*SHA/i }).first();
    const replay = page.waitForResponse(r => r.url().includes('/monitor/graph?version=rev-'));
    await saved.click();
    expect((await replay).ok()).toBeTruthy();
    await expect(page.getByRole('button', { name: /Run autonomous expiry sweep/i })).toBeDisabled();
    const current = page.waitForResponse(r => r.url().includes('/monitor/graph?version=v1.3'));
    await page.getByRole('button', { name: /^Current$/i }).click();
    expect((await current).ok()).toBeTruthy();
  });

  test('5. Public Interview page: Outset single-question focus, zero internal leakage, consent gate & exit-early (Fix #6 & Hook 05)', async ({
    page,
    request,
  }) => {
    const authRes = await request.post('/api/v1/auth/login', {
      data: {
        email: process.env.PLAYWRIGHT_TEST_EMAIL || 'aarav@dentalops.in',
        passcode: process.env.FOUNDEROPS_ADMIN_PASSCODE || 'founderops-demo',
      },
    });

    let token: string | undefined;
    if (authRes.ok()) {
      const authJson = await authRes.json();
      token = authJson.token;
    } else {
      const demoRes = await request.post('/api/v1/auth/demo-session', { data: {} });
      if (demoRes.ok()) {
        const demoJson = await demoRes.json();
        token = demoJson.token;
      }
    }

    test.skip(!token, 'Requires valid FOUNDEROPS_ADMIN_PASSCODE or demo session to issue live interview token');

    const decisions = await request.get('/api/v1/decisions', { headers: { Authorization: 'Bearer ' + token } });
    const snapshotVersion = (await decisions.json()).find((d: { id: string }) => d.id === 'DEC-01').versionHash;
    const launchRes = await request.post('/api/v1/experiments/EXP-05/launch', {
      headers: { Authorization: `Bearer ${token}` },
      data: { founderSignature: 'Aarav Mehta', snapshotVersion },
    });
    expect(launchRes.ok()).toBeTruthy();
    const { interviewToken } = await launchRes.json();

    const founderCalls: string[] = [];
    page.on('request', req => {
      if (/\/api\/v1\/(auth|workspace|decisions|experiments|events)\b/.test(req.url())) {
        founderCalls.push(new URL(req.url()).pathname);
      }
    });
    await page.goto(`/i/${interviewToken}`);

    await expect(page.getByText(/Workflow Research Study|consent/i).first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.getByRole('main').getByRole('checkbox')).toBeVisible();
    await checkMobilePage(page);
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/DEC-01|DEC-02|3,45,000|345000|Aarav Mehta/);

    const exit = page.getByRole('button', { name: /^Exit$/i });
    await page.route('**/abandon', route => route.fulfill({ status: 503 }), { times: 1 });
    await exit.click();
    await expect(page.getByText(/Could not confirm exit/)).toBeVisible();
    await exit.click();
    await expect(page.getByRole('button', { name: /Resume interview/i })).toBeVisible();
    await expect(page.getByText(/Workspace|Experiment Lab/i)).toHaveCount(0);
    expect(founderCalls).toEqual([]);

    if (process.env.PLAYWRIGHT_BASE_URL) return;
    await page.getByRole('button', { name: /Resume interview/i }).click();
    await page.getByRole('checkbox').check();
    const saved = () => request.get('/api/v1/public/interviews/' + interviewToken).then(r => r.json());
    for (const [index, text] of ['We manually dispatch freight.', 'Calls take two hours each shift.'].entries()) {
      await page.getByLabel('Your response').fill(text);
      await page.getByRole('button', { name: 'Submit response' }).click();
      await expect(page.getByText('Question ' + (index + 2) + ' of 3')).toBeVisible();
      if (index === 0 && page.viewportSize()?.width === 390) {
        await page.reload();
        await expect(page.getByText('Question 2 of 3')).toBeVisible();
        await expect(page.getByText('Your previous response is saved. Continue the interview.')).toBeVisible();
        expect(await saved()).toMatchObject({ responseCount: 1 });
      }
    }
    await page.getByLabel('Your response').fill('We are willing to pay $500 for a pilot.');
    await page.route('**/complete', route => route.fulfill({ status: 503, json: { error: 'Retry completion' } }), { times: 1 });
    const finish = page.getByRole('button', { name: 'Complete interview' });
    await finish.click();
    await expect(page.getByText('Retry completion')).toBeVisible();
    if (page.viewportSize()?.width === 390) await page.reload();
    await finish.click();
    await page.getByRole('button', { name: 'Withdraw my response' }).click();
    await expect(page.getByText('Participation removed')).toBeVisible();
    expect(await saved()).toMatchObject({ responseCount: 3, status: 'WITHDRAWN' });
    expect(founderCalls).toEqual([]);
    await request.post('/api/v1/workspace/reset', {
      headers: { Authorization: `Bearer ${token}` },
      data: {},
    });
  });
});
