import { expect, test } from '@playwright/test';
import { login, reviewedPr, SERVER, REPO } from './helpers';

test('open pages update by themselves when data changes on the server (no reload, no polling)', async ({ page }) => {
  const { api } = await reviewedPr();
  await login(page, 'minh-tran');
  await page.goto('/quality');
  const row = page.getByText('#128', { exact: false }).first();
  await expect(row).toBeVisible();

  const requests: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/v1/pulls')) requests.push(r.url()); });
  await page.waitForTimeout(3000);
  expect(requests, 'no polling while nothing changes').toHaveLength(0);

  const title = `Nhóm câu hỏi (cập nhật ${Date.now() % 10000})`;
  const res = await api.post('/v1/dev/fake-git/edit-pr', { data: { serverId: SERVER, repo: REPO, number: 128, title } });
  expect(res.ok()).toBeTruthy();
  await expect(page.getByText(title).first()).toBeVisible({ timeout: 15_000 });
});
