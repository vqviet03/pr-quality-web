import { expect, test } from '@playwright/test';
import type { Server } from 'node:http';
import { apiAs, login, noHorizontalScroll } from './helpers';
import { startFakeCosts } from './fake-costs';

let fake: Server | null = null;

test.beforeAll(async () => {
  fake = await startFakeCosts().catch(() => null);   // another worker/project may already serve the port
  const api = await apiAs('minh-tran');
  const existing = (await (await api.get('/v1/admin/costs/connections')).json()).data as any[];
  if (!existing.some((c) => c.provider === 'anthropic')) {
    const r = await api.post('/v1/admin/costs/connections', { data: { provider: 'anthropic', name: 'Anthropic', secret: 'sk-ant-admin01-e2e', monthlyBudgetUsd: 10, alertPercent: 50 } });
    expect(r.ok(), await r.text()).toBeTruthy();
    const n = await api.post('/v1/admin/costs/connections', { data: { provider: 'neon', name: 'Neon', secret: 'neon_e2e' } });
    expect(n.ok(), await n.text()).toBeTruthy();
  }
  for (let i = 0; i < 60; i++) {
    const conns = (await (await api.get('/v1/admin/costs/connections')).json()).data as any[];
    if (conns.length && conns.every((c) => c.lastSyncAt)) break;
    await new Promise((r) => setTimeout(r, 1000));
  }
  await api.dispose();
});

test.afterAll(async () => { fake?.close(); });

test('cost overview shows totals, a chart with hover details, budgets and top lists', async ({ page }) => {
  await login(page, 'minh-tran');
  await page.goto('/admin/costs');
  await expect(page.getByRole('heading', { name: 'Chi phí dịch vụ' })).toBeVisible();
  await expect(page.getByText('Chi phí 30 ngày')).toBeVisible();
  const chart = page.getByRole('img', { name: 'Chi phí theo thời gian' });
  await expect(chart).toBeVisible();
  await chart.hover({ position: { x: (await chart.boundingBox())!.width - 30, y: 120 } });
  await expect(page.getByRole('status').filter({ hasText: 'Anthropic' })).toBeVisible();
  await page.getByText('▦ Bảng / Table').click();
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
  test.skip(info.project.name !== 'desktop', 'creates a connection once');
  await login(page, 'minh-tran');
  await page.goto('/admin/costs?tab=connections');
  await page.getByTestId('cost-connect').click();
  await page.getByTestId('cost-provider').locator('..').click();
  await page.getByRole('option', { name: 'Vercel' }).click();
  await expect(page.getByText('Tạo access token Vercel')).toBeVisible();
  await page.getByTestId('cost-secret').fill('vercel_e2e');
  await page.getByTestId('cost-save').click();
  await expect(page.getByTestId('cost-connection-vercel').first()).toBeVisible();
  await expect(page.getByTestId('cost-connection-vercel').first()).toContainText('vq');
});
