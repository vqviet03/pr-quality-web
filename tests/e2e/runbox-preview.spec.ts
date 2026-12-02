import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('isolated Runbox preview can load assets and call its own app', async ({ page }) => {
  await login(page, 'minh-tran');
  const response = await page.request.get('/v1/pulls');
  const { data } = await response.json();
  const pr = data.items.find((item: { number: number }) => item.number === 128);
  const opened = await page.request.post('/v1/runbox', {
    headers: { 'X-PRQ-CSRF': '1' }, data: { prId: pr.id },
  });
  expect(opened.ok()).toBeTruthy();
  const { data: { id } } = await opened.json();
  try {
    await page.goto(`/runs/${id}/preview?tab=test&tool=web`);
    const iframe = page.getByTestId('runbox-preview');
    await expect(iframe).toHaveAttribute('sandbox', 'allow-scripts allow-forms');
    const app = page.frameLocator('[data-testid=runbox-preview]');
    await app.getByTestId('add-group').click({ timeout: 45_000 });
    await expect(app.getByText('Dữ kiện chung').first()).toBeVisible();
  } finally {
    await page.request.post(`/v1/runbox/${id}/stop`, { headers: { 'X-PRQ-CSRF': '1' } });
  }
});
