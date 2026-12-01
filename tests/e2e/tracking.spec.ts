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
  // Back returns to the list; the PR is gone from the tracked list and shown under "untracked".
  await page.getByTestId('nav-back').click();
  await page.waitForURL(/\/quality$/);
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

test('the whole repository can be scanned from the project page', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one scan per stack');
  const { pr } = await reviewedPr();
  await login(page, 'minh-tran');
  await page.goto(`/projects/${pr.repoId}`);
  await page.getByTestId('scan-repo').click();
  await expect(page.getByTestId('scan-queued')).toBeVisible();
  await page.goto('/quality');
  await expect(page.getByText('Quét toàn bộ repository').first()).toBeVisible({ timeout: 90_000 });
});
