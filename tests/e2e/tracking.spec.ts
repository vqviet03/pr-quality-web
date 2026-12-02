import { expect, test } from '@playwright/test';
import { login, reviewedPr } from './helpers';

test('PR shows its Git state, can be re-run, and removed from and added back to the tracked list', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'changes shared tracking state');
  const { pr } = await reviewedPr();
  await login(page, 'minh-tran');
  await page.goto('/quality');
  await expect(page.locator(`[data-id="pr-${pr.number}"] [data-pr-state="open"]`)).toBeVisible();
  await page.locator(`[data-id="pr-${pr.number}"]`).click();
  await page.waitForURL(new RegExp(`/quality/${pr.id}$`));
  await page.getByTestId('rerun').click();
  await expect(page.getByText('Đã xếp hàng chạy lại.')).toBeVisible();
  await page.getByTestId('tracking').click();
  await expect(page.getByTestId('untracked-note')).toBeVisible();
  // Not tracked only stops automatic reviews: it stays in the list, and the "tracked" filter leaves it out.
  await page.getByTestId('nav-back').click();
  await page.waitForURL(/\/quality$/);
  await expect(page.locator(`[data-id="pr-${pr.number}"]`)).toContainText('Không theo dõi');
  await page.goto('/quality?tracking=tracked');
  await expect(page.locator(`[data-id="pr-${pr.number}"]`)).toHaveCount(0);
  await page.goto('/quality?tracking=untracked');
  await page.locator(`[data-id="pr-${pr.number}"]`).click();
  await page.getByTestId('tracking').click();
  await expect(page.getByTestId('untracked-note')).toHaveCount(0);
});

test('a deep link without history goes up one level with the back button', async ({ page }) => {
  const { pr } = await reviewedPr();
  await login(page, 'minh-tran');
  await page.goto(`/quality/${pr.id}/findings`);
  await page.getByTestId('nav-back').click();
  await page.waitForURL(new RegExp(`/quality/${pr.id}$`));
});

test('the whole project is scanned from its Scan tab; each issue opens with the same finding features', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one scan per stack');
  const { pr } = await reviewedPr();
  await login(page, 'minh-tran');
  await page.goto(`/projects/${pr.repoId}`);
  await page.getByTestId('scan-repo').click();
  await page.waitForURL(/\/scan$/);
  await page.getByTestId('scan-now').click();
  // Choose what to scan first (defaults: code, whole repository).
  await expect(page.getByTestId('scan-options')).toBeVisible();
  await expect(page.getByTestId('target-code')).toBeChecked();
  await page.getByTestId('scan-start').click();
  const first = page.locator('[data-id^="S-"]').first();
  await expect(first).toBeVisible({ timeout: 90_000 });
  await first.click();
  await expect(page.getByRole('tablist', { name: 'Chi tiết phát hiện' })).toBeVisible();
  // Schedule: weekly on Monday 03:00.
  await page.goto(`/projects/${pr.repoId}/scan`);
  await page.getByTestId('scan-schedule').locator('..').click();
  await page.getByRole('option', { name: 'Hằng tuần' }).click();
  await page.getByTestId('scan-save').click();
  await expect(page.getByTestId('next-run')).toContainText('Lần quét tự động tiếp theo');
});
