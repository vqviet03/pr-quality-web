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

test('the whole repository is scanned on its own pages; each issue opens with the same finding features', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one scan per stack');
  const { pr, api } = await reviewedPr();
  await login(page, 'minh-tran');
  await page.goto(`/projects/${pr.repoId}`);
  await page.getByTestId('scan-repo').click();
  await page.waitForURL(new RegExp(`/quality/scans/${pr.repoId}$`));
  await page.getByTestId('scan-now').click();
  // Choose what to scan first (defaults: code, whole repository read in full, with a cost limit and an estimate).
  await expect(page.getByTestId('scan-options')).toBeVisible();
  await expect(page.getByTestId('target-code')).toBeChecked();
  await expect(page.getByTestId('depth-full')).toBeChecked();
  await expect(page.getByTestId('scan-estimate')).toContainText('file');
  await expect(page.getByTestId('scan-max-cost')).toHaveValue(/\d/);
  await page.getByTestId('scan-start').click();
  await expect(page.getByTestId('scan-progress')).toContainText(/Đã đọc \d+\/\d+ file/, { timeout: 90_000 });
  const first = page.locator('[data-id^="S-"]').first();
  await expect(first).toBeVisible({ timeout: 90_000 });
  await first.click();
  // The finding opens inside the scan's pages, not a pull request's.
  await page.waitForURL(new RegExp(`/quality/scans/${pr.repoId}/findings/`));
  await expect(page.getByRole('tablist', { name: 'Chi tiết phát hiện' })).toBeVisible();
  await expect(page.getByRole('tablist', { name: 'Các trang của lượt quét' })).toBeVisible();
  const finding = page.url().split('/').at(-1);
  const { data: scan } = await (await api.get(`/v1/repos/${pr.repoId}/scan`)).json();
  await page.goto(`/quality/${scan.scanId}/findings/${finding}`);
  await page.waitForURL(`**/quality/scans/${pr.repoId}/findings/${finding}`);
  await api.dispose();
  // The old address still works; schedule: weekly on Monday 03:00.
  await page.goto(`/projects/${pr.repoId}/scan`);
  await page.waitForURL(new RegExp(`/quality/scans/${pr.repoId}$`));
  await page.getByRole('combobox', { name: 'Lịch quét', exact: true }).press('ArrowDown');
  await page.getByRole('option', { name: 'Hằng tuần' }).click();
  await page.getByTestId('scan-save').click();
  await expect(page.getByTestId('next-run')).toContainText('Lần quét tự động tiếp theo');
});
