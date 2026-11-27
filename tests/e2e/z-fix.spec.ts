import { expect, test } from '@playwright/test';
import { login, reviewedPr } from './helpers';

test.describe.configure({ mode: 'serial' });

test('fix flow: scope approval → required checks before/after → confirm Git write once', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'writes to Git once per stack; run on desktop only');
  const { pr, api } = await reviewedPr();
  const findings = (await (await api.get(`/v1/pulls/${pr.id}/findings`)).json()).data.items;
  const log = findings.find((f: any) => f.title.startsWith('Log debug'));
  test.skip(!log, 'debug-log finding already fixed on this stack');
  await login(page, 'minh-tran');
  await page.goto(`/quality/${pr.id}/findings/${log.id}?tab=solutions`);
  await page.getByRole('button', { name: 'Duyệt phạm vi' }).first().click();
  await page.getByRole('button', { name: 'Duyệt phạm vi' }).click();
  await page.waitForURL(/\/fixes\/[^/]+$/);
  await page.getByRole('button', { name: 'Chạy kiểm tra bắt buộc' }).click();
  await expect(page.getByRole('button', { name: 'Xác nhận thao tác Git' })).toBeEnabled({ timeout: 120_000 });
  await page.getByRole('button', { name: 'Xác nhận thao tác Git' }).click();
  await expect(page.getByText('Bị khóa: Tổ chức chưa cho phép cập nhật lịch sử nhánh.')).toBeVisible();
  await page.getByRole('checkbox').check();
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('publish-done')).toBeVisible();
  await expect(page.getByTestId('publish')).toBeDisabled();
});
