import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('a project launches a mock Runbox from its default branch', async ({ page }) => {
  await login(page, 'minh-tran');
  await page.goto('/projects');
  await page.getByRole('button', { name: /ees-edu\/question-bank/ }).click();
  await page.getByTestId('project-runbox').click();
  await expect(page.getByRole('dialog').getByText('Runbox Environment', { exact: true })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Tạo dữ liệu giả lập' })).toBeChecked();
  await page.getByRole('radio', { name: 'Dùng cấu hình thử nghiệm' }).check();
  await expect(page.getByRole('button', { name: 'Xác nhận và phân tích' })).toBeVisible();
  await page.getByRole('radio', { name: 'Tạo dữ liệu giả lập' }).check();
  await page.getByTestId('project-runbox-confirm').click();
  await expect(page).toHaveURL(/\/runs\/[^/]+\/preview/);
  await expect(page.getByText('Chạy thử nhánh mặc định')).toBeVisible();
  await expect(page.getByText('Sẵn sàng', { exact: true }).first()).toBeVisible({ timeout: 60_000 });
});
