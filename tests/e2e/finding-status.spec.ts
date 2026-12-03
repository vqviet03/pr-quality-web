import { expect, test } from '@playwright/test';
import { login, noHorizontalScroll, reviewedPr } from './helpers';

test('findings are ignored with a reason, leave the unresolved list and come back under their filter', async ({ page }) => {
  const { pr } = await reviewedPr();
  await login(page, 'minh-tran');
  await page.goto(`/quality/${pr.id}/findings`);
  const status = page.getByRole('combobox', { name: 'Trạng thái' });
  await expect(status).toContainText('Chưa giải quyết');
  const rows = page.locator('[data-id^="F-"]');
  await expect(rows.first()).toBeVisible();
  const before = await rows.count();
  const code = (await rows.first().getAttribute('data-id'))!;

  // Ignore one: the reason is required before confirming.
  await page.getByRole('checkbox', { name: `Chọn ${code}` }).check();
  await page.getByRole('button', { name: 'Bỏ qua…' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Bỏ qua' })).toBeDisabled();
  await dialog.getByLabel('Chấp nhận rủi ro').check();
  await dialog.getByLabel('Ghi chú (không bắt buộc)').fill('Chỉ ở môi trường dev.');
  await dialog.getByRole('button', { name: 'Bỏ qua' }).click();
  await expect(dialog).toBeHidden();
  await expect(rows).toHaveCount(before - 1);
  await expect(page.locator(`[data-id="${code}"]`)).toHaveCount(0);

  // Under "Bỏ qua" it shows with its reason; the filter is in the URL.
  await status.click();
  await page.getByRole('option', { name: /^Bỏ qua \(1\)/ }).click();
  await expect(page).toHaveURL(/status=ignored/);
  await expect(page.locator(`[data-id="${code}"]`)).toContainText('Bỏ qua · Chấp nhận rủi ro');
  await page.reload();
  await expect(page.locator(`[data-id="${code}"]`)).toBeVisible();
  await noHorizontalScroll(page);

  // Reopened from its page: the history shows both changes.
  await page.locator(`[data-id="${code}"]`).click();
  await page.getByRole('combobox', { name: 'Trạng thái xử lý' }).click();
  await page.getByRole('option', { name: 'Chưa xử lý' }).click();
  await expect(page.getByTestId('status-history')).toContainText('Chấp nhận rủi ro');
  await expect(page.getByTestId('status-history')).toContainText('Chỉ ở môi trường dev.');
  await page.goto(`/quality/${pr.id}/findings`);
  await expect(rows).toHaveCount(before);
});
