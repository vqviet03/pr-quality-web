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

test('asking the AI returns at once and the answer appears while it is written', async ({ page }) => {
  await reviewedPr();
  await login(page, 'minh-tran');
  await page.goto('/ask');
  await page.getByRole('textbox').last().fill('Nhóm câu hỏi được tạo ở đâu?');
  const started = Date.now();
  await page.getByRole('button', { name: 'Hỏi' }).click();
  await expect(page.getByText('Đang trả lời').first()).toBeVisible({ timeout: 5_000 });
  expect(Date.now() - started, 'the request must not wait for the AI').toBeLessThan(5_000);
  await expect(page.getByText(/Kết luận có nguồn|Giả thuyết — cần xác minh/).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Đang trả lời…')).toHaveCount(0);
});
