import { expect, test } from '@playwright/test';
import { login, reviewedPr } from './helpers';

test('repo admin gives a custom role without AI to a developer; the developer loses AI actions, then gets Git defaults back', async ({ page, browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'changes shared access settings');
  const { pr } = await reviewedPr();
  await login(page, 'minh-tran');
  await page.goto(`/projects/${pr.repoId}/access`);
  await expect(page.locator('[data-role="developer"]')).toBeVisible();
  const name = `Sửa tay ${Date.now() % 100000}`;
  await page.getByTestId('new-role').fill(name);
  await page.getByRole('button', { name: 'Thêm vai trò' }).click();
  const row = page.locator(`[data-role="${name}"]`);
  await expect(row).toBeVisible();
  await row.getByRole('checkbox', { name: `${name} · Sửa code` }).click();
  await expect(row.getByRole('checkbox', { name: `${name} · Sửa code` })).toBeChecked();
  await row.getByRole('checkbox', { name: `${name} · Hỏi AI` }).click();
  await expect(row.getByRole('checkbox', { name: `${name} · Hỏi AI` })).not.toBeChecked();
  const dev = page.locator('[data-member="linh-nguyen"]');
  await dev.getByRole('combobox').click();
  await page.getByRole('option', { name }).click();
  await page.getByTestId('save-assignments').click();
  await expect(page.getByRole('status')).toHaveText('Đã lưu.');

  const other = await browser.newPage();
  await login(other, 'linh-nguyen');
  await other.goto(`/projects/${pr.repoId}/access`);
  const mine = other.getByTestId('my-actions');
  await expect(mine).toContainText('Sửa code');
  await expect(mine).not.toContainText('Hỏi AI');

  // Back to Git defaults.
  await dev.getByRole('combobox').click();
  await page.getByRole('option', { name: 'Theo quyền Git' }).click();
  await page.getByTestId('save-assignments').click();
  await other.reload();
  await expect(other.getByTestId('my-actions')).toContainText('Hỏi AI');
});
