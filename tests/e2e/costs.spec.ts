import { expect, test } from '@playwright/test';
import type { Server } from 'node:http';
import { apiAs, login, noHorizontalScroll } from './helpers';
import { startFakeCosts } from './fake-costs';

let fake: Server | null = null;
const created: string[] = [];

test.beforeAll(async () => {
  // Another project (desktop / mobile-390) may already serve the fake on this port; any other start error fails the suite.
  fake = await startFakeCosts().catch((e: NodeJS.ErrnoException) => { if (e.code === 'EADDRINUSE') return null; throw e; });
  const api = await apiAs('minh-tran');
  const existing = (await (await api.get('/v1/admin/costs/connections')).json()).data as any[];
  for (const body of [
    { provider: 'anthropic', name: 'Anthropic e2e', secret: 'sk-ant-admin01-e2e', monthlyBudgetUsd: 10, alertPercent: 50 },
    { provider: 'neon', name: 'Neon e2e', secret: 'neon_e2e' },
  ]) {
    if (existing.some((c) => c.name === body.name)) continue;
    const r = await api.post('/v1/admin/costs/connections', { data: body });
    expect(r.ok(), await r.text()).toBeTruthy();
    created.push((await r.json()).data.id);
  }
  for (let i = 0; i < 60; i++) {
    const conns = (await (await api.get('/v1/admin/costs/connections')).json()).data as any[];
    if (conns.length && conns.every((c) => c.lastSyncAt)) break;
    await new Promise((r) => setTimeout(r, 1000));
  }
  await api.dispose();
});

test.afterAll(async () => {
  // Leave the shared dev database as it was: remove the connections (and their synced data) this file created,
  // found by their e2e names so a test that failed half-way leaves nothing behind either.
  const api = await apiAs('minh-tran');
  const conns = (await (await api.get('/v1/admin/costs/connections')).json()).data as any[];
  for (const id of new Set([...created.splice(0), ...conns.filter((c) => / e2e$/.test(c.name)).map((c) => c.id)])) await api.delete(`/v1/admin/costs/connections/${id}`);
  await api.dispose();
  fake?.close();
});

test('cost overview shows totals, a chart with hover details, budgets and top lists', async ({ page }) => {
  await login(page, 'minh-tran');
  await page.goto('/admin/costs');
  await expect(page.getByRole('heading', { name: 'Chi phí dịch vụ' })).toBeVisible();
  await expect(page.getByText('Chi phí 30 ngày')).toBeVisible();
  const chart = page.getByRole('img', { name: 'Chi phí theo thời gian' });
  await expect(chart).toBeVisible();
  await chart.hover({ position: { x: (await chart.boundingBox())!.width - 30, y: 120 } });
  await expect(page.getByRole('status').filter({ hasText: 'Anthropic' })).toBeVisible();
  await page.getByText('▦ Xem bảng').click();
  await expect(page.getByRole('table', { name: 'Chi phí theo thời gian' })).toBeVisible();
  await expect(page.getByText('Theo tài khoản')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Theo model', exact: true })).toBeVisible();
  await noHorizontalScroll(page);
});

test('cost tabs: charge lines, usage, where used, history and connections', async ({ page }) => {
  await login(page, 'minh-tran');
  await page.goto('/admin/costs?tab=lines');
  await expect(page.getByText('Claude Sonnet 5.5 Usage - Output Tokens').first()).toBeVisible();
  await page.getByTestId('costs-tab-usage').click();
  await expect(page.getByRole('img').first()).toBeVisible();
  await page.getByTestId('costs-tab-resources').click();
  await expect(page.getByText('cqe-prod')).toBeVisible();
  await expect(page.getByText('owner@ees.test').first()).toBeVisible();
  await page.getByTestId('costs-tab-activity').click();
  await expect(page.getByText('start_compute').first()).toBeVisible();
  await page.getByTestId('costs-tab-connections').click();
  await expect(page.getByTestId('cost-connection-anthropic')).toContainText('Ees edu');
  await expect(page.getByTestId('cost-connection-anthropic')).not.toContainText('sk-ant-admin01-e2e');
  await noHorizontalScroll(page);
});

test('connecting an account from the form tests the key first', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'creates and removes one connection; the form layout at 390 px is covered by the tabs test');
  await login(page, 'minh-tran');
  await page.goto('/admin/costs?tab=connections');
  await page.getByTestId('cost-connect').click();
  await page.getByRole('combobox', { name: 'Dịch vụ' }).click();
  await page.getByRole('option', { name: 'Vercel' }).click();
  await expect(page.getByText('Tạo access token Vercel')).toBeVisible();
  await page.getByLabel('Tên hiển thị').fill('Vercel e2e');
  // A wrong token is refused and nothing is saved.
  await page.getByTestId('cost-secret').fill('vercel_wrong');
  await page.getByTestId('cost-save').click();
  await expect(page.locator('[data-error="connection_failed"]')).toBeVisible();   // the API's message, whatever its wording
  await expect(page.getByTestId('cost-connection-vercel')).toHaveCount(0);
  await page.getByTestId('cost-secret').fill('vercel_e2e');
  await page.getByTestId('cost-save').click();
  const card = page.getByTestId('cost-connection-vercel').filter({ hasText: 'Vercel e2e' });
  await expect(card).toHaveCount(1);
  await expect(card).toContainText('Tài khoản: vq');
  await expect(card).not.toContainText('vercel_e2e');
});
