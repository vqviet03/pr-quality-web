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
  await expect(trace.locator('[data-role="reviewer"]').first()).toContainText('Review code', { timeout: 90_000 });
  await expect(trace.locator('[data-role="reviewer"] [data-kind="start"]').first()).toBeVisible();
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
