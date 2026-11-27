import { expect, test } from '@playwright/test';
import { login, noHorizontalScroll, reviewedPr } from './helpers';

test('PR list → detail → requirements, findings, code diff and evidence', async ({ page }) => {
  const { pr } = await reviewedPr();
  await login(page, 'an-pham');
  await page.goto('/quality?sort=findings');
  await expect(page).toHaveURL(/sort=findings/);
  await page.locator('[data-id="pr-128"]').click();
  await expect(page.getByRole('heading', { name: /#128 · Nhóm câu hỏi/ })).toBeVisible();
  await expect(page.getByText('Chỉ xem')).toBeVisible();
  await page.getByRole('tab', { name: 'Yêu cầu' }).click();
  await expect(page.locator('[data-code="R-3"]')).toContainText(/CI|Lượt chạy/); // CI is reused only on the exact commit it ran on
  await expect(page.locator('[data-code="R-5"]')).toContainText('Cần làm rõ');
  await page.getByRole('tab', { name: /Phát hiện/ }).click();
  await page.locator('[data-id^="F-"]').filter({ has: page.locator('[data-severity="high"]') }).first().click();
  await page.getByRole('tablist', { name: 'Chi tiết phát hiện' }).getByRole('tab', { name: 'Code & diff' }).click();
  await expect(page).toHaveURL(/tab=code/);
  await expect(page.locator('[data-kind="add"]').first()).toBeVisible();
  const findingTabs = page.getByRole('tablist', { name: 'Chi tiết phát hiện' });
  await findingTabs.getByRole('tab', { name: 'Bằng chứng' }).click();
  await expect(page.getByRole('img', { name: /390 px/ }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('tablist', { name: 'Chi tiết phát hiện' }).getByRole('tab', { name: 'Bằng chứng', selected: true })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/tab=code/);
  await noHorizontalScroll(page);
  void pr;
});
