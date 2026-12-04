import { expect, test } from '@playwright/test';
import { login, runboxFinding } from './helpers';

test('isolated Runbox preview recovers without realtime and can call its app', async ({ page }) => {
  await login(page, 'minh-tran');
  const response = await page.request.get('/v1/pulls');
  const { data } = await response.json();
  const pr = data.items.find((item: { number: number }) => item.number === 128);
  const opened = await page.request.post('/v1/runbox', {
    headers: { 'X-PRQ-CSRF': '1' }, data: { prId: pr.id, findingId: await runboxFinding(page.request, pr.id) },
  });
  expect(opened.ok()).toBeTruthy();
  const { data: { id } } = await opened.json();
  try {
    await page.route(`**/v1/runbox/${id}/events?**`, (route) => route.abort());
    await page.route(new RegExp(`/v1/runbox/${id}$`), async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      json.data.session.status = 'Starting';
      json.data.session.lastSeq = 0;
      await route.fulfill({ response, json });
    }, { times: 1 });
    await page.goto(`/runs/${id}/preview?tab=test&tool=web`);
    await expect(page.locator('[data-screen="STA-06"]')).toBeVisible();
    const iframe = page.getByTestId('runbox-preview');
    await expect(iframe).toHaveAttribute('sandbox', 'allow-scripts allow-forms');
    const app = page.frameLocator('[data-testid=runbox-preview]');
    await app.getByTestId('add-group').click({ timeout: 45_000 });
    await expect(app.getByText('Dữ kiện chung').first()).toBeVisible();
  } finally {
    await page.request.post(`/v1/runbox/${id}/stop`, { headers: { 'X-PRQ-CSRF': '1' } });
  }
});
