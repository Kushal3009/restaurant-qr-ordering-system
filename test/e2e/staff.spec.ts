import { test, expect, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { randomUUID, randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const staffCli = fileURLToPath(new URL('../../backend/dist/db/cli.js', import.meta.url));

test('staff approve, cook, serve and settle a table with real permissions', async ({ browser }) => {
  const errors: string[] = [];
  const run = randomUUID().slice(0, 8);
  const dish = 'Kitchen test ' + run;
  const table = String(randomInt(300, 999));
  async function signIn(role: string, width: number) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.on('pageerror', (e) => errors.push(e.message));
    const email = role + '-' + run + '@example.test';
    const result = execFileSync(
      process.execPath,
      [staffCli, 'staff:create', email, role.toUpperCase(), 'Test ' + role],
      { env: { ...process.env, NODE_ENV: 'test' }, encoding: 'utf8' },
    );
    const secret = result.split('shown once): ')[1]?.trim();
    if (!secret) throw new Error('Staff setup did not return a temporary password.');
    const replacement = randomUUID();
    async function login(password: string) {
      await page.locator('input[name=email]').fill(email);
      await page.locator('input[name=password]').fill(password);
      await page.getByRole('button', { name: 'Sign in' }).click();
    }
    await page.goto('/staff/' + role);
    await expect(page).toHaveURL(/staff\/login/);
    await login(secret);
    await expect(page).toHaveURL(/staff\/account/);
    await page.locator('input[name=currentPassword]').fill(secret);
    await page.locator('input[name=newPassword]').fill(replacement);
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText('Password changed.', { exact: false })).toBeVisible();
    await login(replacement);
    await expect(page).toHaveURL(new RegExp('/staff/' + role + '$'));
    await expect(page.getByText('Live', { exact: true })).toBeVisible();
    await expect(page.locator('body')).toBeVisible();
    expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
    return page;
  }
  const admin = await signIn('admin', 1360);
  const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  await button(admin, 'Menu').click();
  await button(admin, 'Add dish').click();
  await admin.getByLabel('Dish name').fill(dish);
  await admin.getByLabel('Category', { exact: true }).fill('Main');
  await admin.getByLabel('Price (₹)').fill('205.50');
  await button(admin, 'Save dish').click();
  const toggle = admin.getByRole('switch', { name: dish + ' available' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  const manager = await signIn('manager', 390);
  await expect(button(manager, 'Staff')).toHaveCount(0);
  // Change settings as an admin while the manager's workspace stays signed in.
  await button(admin, 'Access').click();
  await button(admin, 'Manager').click();
  const creation = admin.getByRole('switch', { name: 'Create orders' });
  await expect(creation).toBeChecked();
  try {
    await creation.click();
    await expect(creation).not.toBeChecked();
    await expect(button(manager, 'New order')).toHaveCount(0);
    await expect(button(manager, 'Menu')).toBeVisible();
    await admin.reload();
    await expect(creation).not.toBeChecked();
  } finally {
    if (!(await creation.isChecked())) await creation.click();
    await expect(creation).toBeChecked();
  }
  await button(manager, 'Refresh orders').click();
  await button(manager, 'New order').click();
  await manager.getByLabel('Table number').fill(table);
  await manager.getByLabel('Find a dish').fill(dish);
  await manager.getByRole('button', { name: new RegExp(dish) }).click();
  await manager.getByLabel(dish + ' note').fill('Sauce aside');
  await manager.getByLabel('Guest request').fill('Extra napkins');
  await manager.getByRole('button', { name: /Send for approval/ }).click();
  const ticket = (page: Page) => page.locator('article').filter({ hasText: dish });
  await expect(ticket(manager)).toContainText('Pending');
  const chef = await signIn('kitchen', 768);
  await expect(button(chef, 'Billing')).toHaveCount(0);
  await expect(ticket(chef)).toHaveCount(0);
  await chef.locator('.filters').getByRole('button', { name: /All/ }).click();
  await expect(ticket(chef)).toContainText('Waiting for approval');
  await expect(ticket(chef)).not.toContainText('₹');
  await expect(ticket(chef).getByRole('button')).toHaveCount(0);
  await ticket(manager).getByRole('button', { name: 'Accept' }).click();
  await button(chef, 'Refresh orders').click();
  await expect(ticket(chef)).toContainText('Sauce aside');
  await expect(ticket(chef)).toContainText('Extra napkins');
  await ticket(chef).getByRole('button', { name: 'Start' }).click();
  await ticket(chef).getByRole('button', { name: 'Ready' }).click();
  await expect(ticket(chef).getByRole('button')).toHaveCount(0);
  await button(manager, 'Refresh orders').click();
  await ticket(manager).getByRole('button', { name: 'Serve' }).click();
  await expect(ticket(manager)).toHaveCount(0);
  await button(manager, 'Billing').click();
  await ticket(manager).getByRole('button', { name: 'Review bill' }).click();
  await expect(manager.getByRole('dialog')).toContainText('205.50');
  await button(manager, 'Finalize bill').click();
  await ticket(manager).getByRole('button', { name: 'Take payment' }).click();
  await manager.getByLabel('Payment received by').selectOption('CASH');
  await manager.getByRole('checkbox').check();
  await button(manager, 'Record payment').click();
  await expect(ticket(manager)).toHaveCount(0);
  await button(manager, 'Paid').click();
  await ticket(manager).getByRole('button', { name: 'View receipt' }).click();
  await expect(manager.getByRole('dialog')).toContainText('Paid at counter · CASH');
  await chef.goto('/staff/admin');
  await expect(chef.getByText('Access restricted')).toBeVisible();
  await button(admin, 'Sign out').click();
  await expect(admin).toHaveURL(/staff\/login/);
  expect(errors).toEqual([]);
});
