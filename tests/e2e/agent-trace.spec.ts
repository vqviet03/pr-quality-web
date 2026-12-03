import { expect, test } from '@playwright/test';
import { login, reviewedPr } from './helpers';

test('the PR overview shows what the review agents did, step by step', async ({ page }) => {
  const { pr } = await reviewedPr();
  await login(page, 'minh-tran');
  await page.goto(`/quality/${pr.id}`);
  await page.getByTestId('agent-trace-toggle').click();
  const trace = page.getByTestId('agent-trace');
  // Another test may have just started a new review: give it time to finish its steps.
  // (A review run again on the same commit and description reuses the PR reading, so only the reviewer may appear.)
  await expect(trace.locator('[data-role="reviewer"]').first()).toContainText('Reviewer', { timeout: 90_000 });
  const reviewer = trace.locator('[data-role="reviewer"]').first();
  await expect(reviewer.locator('img')).toBeVisible();
  await expect(reviewer.locator('[data-kind="activity"]')).toBeVisible();
  await expect(reviewer.locator('[data-kind="start"]')).toBeVisible();
  await expect(trace.locator('[data-role="reviewer"] [data-kind="done"]').first()).toBeVisible({ timeout: 90_000 });
});

test('PR list shows two main filters and folds the others', async ({ page }) => {
  await login(page, 'minh-tran');
  await page.goto('/quality');
  await expect(page.getByLabel('Trạng thái PR')).toHaveCount(0);
  await page.getByTestId('more-filters').click();
  await expect(page.getByLabel('Trạng thái PR')).toBeVisible();
  // A link with a folded filter set opens the fold.
  await page.goto('/quality?state=open');
  await expect(page.getByLabel('Trạng thái PR')).toBeVisible();
  await expect(page.getByTestId('more-filters')).toContainText('Thu gọn');
});

test('activity shows live tools and only uses percentages for measured work', async ({ page }) => {
  const { pr } = await reviewedPr();
  await login(page, 'minh-tran');
  await page.route('**/v1/agent-runs?*', async route => {
    const createdAt = new Date().toISOString();
    await route.fulfill({ json: { data: [
      { id: 'review', role: 'reviewer', providerName: 'Fixture', model: 'test', createdAt, status: 'Running', steps: [
        { seq: 1, kind: 'activity', name: 'reviewer', detail: '', at: createdAt },
        { seq: 2, kind: 'tool_running', name: 'read_file', detail: '', at: createdAt },
      ] },
      { id: 'run', role: 'runner', providerName: 'runner', createdAt, status: 'Running', steps: [], progress: { completed: 1, total: 4 } },
    ] } });
  });
  await page.goto(`/quality/${pr.id}`);
  await expect(page.getByText('Đang dùng Đọc file')).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Đang xử lý' })).not.toHaveAttribute('aria-valuenow');
  await expect(page.getByRole('progressbar', { name: '1/4 đã xử lý' })).toHaveAttribute('aria-valuenow', '25');
  await page.getByTestId('agent-trace-toggle').click();
  const tool = page.getByTestId('agent-trace').locator('[data-kind="tool_running"]');
  await expect(tool).toContainText('Đọc file');
  await expect(tool).toContainText('Đang thực hiện');
});
