import { expect, test, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const PHOTO = fileURLToPath(new URL('../public/icons/icon-512.png', import.meta.url));

async function enterDemo(page: Page, who: 'Priya' | 'Vikram' | 'Aditi') {
  await page.goto('/login');
  await page.getByRole('link', { name: 'Explore Demo' }).click();
  await page.getByText(`Continue as ${who}`).click();
  await expect(page.getByRole('region', { name: 'Demo mode' })).toBeVisible();
}

test('admin registers a visitor and receives an animated pass', async ({ page, isMobile }) => {
  await enterDemo(page, 'Vikram');
  await page.goto('/app/visitors/new');
  await page.getByRole('button', { name: 'Quick' }).click();
  await page.getByLabel('First name *').fill('Kavita');
  await page.getByLabel('Last name *').fill('Joshi');
  await page.getByLabel('Mobile number *').first().fill('+91 98765 43210');
  await page.getByLabel('Gender *').click();
  await page.getByRole('option', { name: 'Female' }).click();
  await page.getByLabel('Host employee *').click();
  await page.getByRole('option', { name: /Priya Menon/ }).click();
  await page.locator('input[type=file]').setInputFiles(PHOTO);
  await page.getByRole('button', { name: 'Use photo' }).click();
  await page.getByText('The visitor has read and accepts this notice').click();
  await page.getByRole('button', { name: 'Register & generate pass' }).click();

  await expect(page.getByText('Visit request submitted')).toBeVisible();
  await page.getByRole('button', { name: 'Skip animation' }).click();
  // Pending approval → provisional invitation, QR locked
  // (a second, print-only copy of the ticket exists in the DOM)
  await expect(page.getByText('Provisional Invitation').first()).toBeVisible();
  await expect(page.getByText('Activates once approved').first()).toBeVisible();
  if (!isMobile) await expect(page.getByRole('button', { name: 'Download pass' })).toBeVisible();
});

test('host approves a pending visit', async ({ page }) => {
  await enterDemo(page, 'Priya');
  await page.goto('/app/approvals');
  const waiting = page.getByRole('tab', { name: /Waiting/ });
  const before = Number((await waiting.textContent())?.match(/\d+/)?.[0]);
  await page.getByRole('button', { name: 'Approve', exact: true }).first().click();
  await page.getByRole('button', { name: 'Approve visit' }).click();
  await expect(page.getByText(/approved$/).first()).toBeVisible();
  await expect(waiting).toHaveText(new RegExp(`\\(${before - 1}\\)`));
});

test('reception checks a visitor out', async ({ page }) => {
  await enterDemo(page, 'Vikram');
  await page.goto('/app/desk');
  await page.getByRole('button', { name: /On site/ }).click();
  const first = page.locator('button[aria-pressed]').filter({ hasText: 'Checked in' }).first();
  const name = (await first.locator('p').first().textContent())!;
  await first.click();
  await page.getByRole('button', { name: 'Check out', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Check out' }).click();
  await expect(page.getByText(`${name} checked out`)).toBeVisible();
});

test('a walk-in stranger self-registers at the lobby kiosk and the host approves', async ({ page }) => {
  await enterDemo(page, 'Vikram');
  await page.goto('/app/desk');
  await page.getByRole('button', { name: 'Self-registration QR' }).click();
  await page.getByRole('button', { name: 'Open kiosk mode' }).click();

  // The visitor's side — no account involved
  await page.getByRole('button', { name: "I'm a new visitor" }).click();
  await page.getByLabel('First name *').fill('Meena');
  await page.getByLabel('Last name *').fill('Iyer');
  await page.getByLabel('Mobile number *').fill('+91 90000 11223');
  await page.getByRole('button', { name: 'Vendor' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Search for your host').fill('pri');
  await page.getByRole('button', { name: /Priya Menon/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.locator('input[type=file]').setInputFiles(PHOTO);
  await page.getByRole('button', { name: 'Use photo' }).click();
  await page.getByText('I have read and accept this notice').click();
  await page.getByRole('button', { name: 'Get my visitor pass' }).click();
  await page.getByRole('button', { name: 'Skip animation' }).click();
  await expect(page.getByText('Provisional Invitation').first()).toBeVisible();
  await expect(page.getByText(/has been asked to approve your visit/)).toBeVisible();

  // Staff side: the walk-in is in the approval queue, flagged as self-registered
  await page.getByRole('button', { name: /next visitor/ }).click();
  await page.getByRole('button', { name: 'Exit kiosk' }).click();
  await page.goto('/app/approvals');
  const card = page.getByRole('article', { name: 'Meena Iyer' });
  await expect(card.getByText('Self-registered walk-in')).toBeVisible();
  await card.getByRole('button', { name: 'Approve', exact: true }).click();
  await page.getByRole('button', { name: 'Approve visit' }).click();
  await expect(page.getByText('Meena Iyer approved')).toBeVisible();
});

test('a visitor signs themselves out at the entrance kiosk', async ({ page }) => {
  await enterDemo(page, 'Vikram');
  // Phone number of someone currently on site at Pune HQ (demo state is saved to sessionStorage shortly after load)
  await page.waitForFunction(() => !!sessionStorage.getItem('gateflow.demo.v1'));
  const phone = await page.evaluate(() => {
    const w = JSON.parse(sessionStorage.getItem('gateflow.demo.v1')!).workspace;
    const v = w.visits.find((x: { status: string; facilityId: string }) => x.status === 'CHECKED_IN' && x.facilityId === 'fac_pune');
    return (w.visitors.find((x: { id: string }) => x.id === v.visitorId).phone as string).replace(/\D/g, '').slice(-10);
  });
  await page.goto('/visit/NWT/PNQ-HQ?kiosk=1');
  await page.getByRole('button', { name: "I'm leaving" }).click();
  for (const d of phone) await page.getByRole('button', { name: d, exact: true }).click();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByText(/^Goodbye, /)).toBeVisible();
  await page.getByRole('button', { name: /Done/ }).click();
  await expect(page.getByText('How can we help?')).toBeVisible();
});

test('a guest opens workspace and platform screens in one session', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Continue as guest' }).click();
  await expect(page.getByRole('region', { name: 'Demo mode' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  // Full page loads, as when a guest follows a link or reloads
  await page.goto('/platform/organizations');
  await expect(page.getByRole('heading', { name: 'Organizations', exact: true })).toBeVisible();
  await page.goto('/app/users');
  await expect(page.getByRole('heading', { name: 'Users', exact: true })).toBeVisible();
  await page.goto('/platform/roles');
  await expect(page.getByRole('heading', { name: 'Roles & Permissions', exact: true })).toBeVisible();
});

test('role guard: a host cannot open admin pages', async ({ page }) => {
  await enterDemo(page, 'Priya');
  await page.goto('/app/users');
  await expect(page.getByText("You don't have access to this page")).toBeVisible();
});

test('demo reset restores the original data', async ({ page }) => {
  await enterDemo(page, 'Vikram');
  await page.getByRole('button', { name: 'Demo', exact: true }).click();
  await page.getByText('Reset demo data').click();
  await page.getByRole('button', { name: 'Reset data' }).click();
  await expect(page.getByText('Demo data restored')).toBeVisible();
});
