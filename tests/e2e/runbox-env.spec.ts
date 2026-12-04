import { expect, test } from '@playwright/test';
import { login, noHorizontalScroll, reviewedPr, runboxFinding } from './helpers';

test('Runbox lists places to check: opening one applies route, viewport and mock scenario; mocks are explained', async ({ page }) => {
  const { pr, api } = await reviewedPr();
  // Set the repository's environment up with the AI (the project page's button): commands, mocks, trial run.
  const setup = await api.post(`/v1/repos/${pr.repoId}/runbox-env/setup`, { data: { prId: pr.id } });
  expect(setup.ok() || setup.status() === 409, await setup.text()).toBeTruthy();
  await expect.poll(async () => (await (await api.get(`/v1/repos/${pr.repoId}/runbox-env`)).json()).data.status, { timeout: 120_000 }).toBe('ready');
  const s = (await (await api.post('/v1/runbox', { data: { prId: pr.id, findingId: await runboxFinding(api, pr.id) } })).json()).data;
  await login(page, 'minh-tran');
  await page.goto(`/runs/${s.id}/preview?tab=test&tool=web`);
  const guide = page.getByTestId('runbox-guide');
  await expect(guide.getByText('Chỗ cần xem cho PR này')).toBeVisible();
  const open = guide.locator('[data-testid^=guide-open-]');
  await expect(open.first()).toBeEnabled({ timeout: 60_000 });
  await expect(open).toHaveCount(2);

  // The second place is the phone layout with the empty-list mock: one click applies all of it.
  await guide.getByTestId('guide-open-t2').click();
  await expect(page.getByRole('combobox', { name: 'Viewport' })).toContainText('390', { timeout: 15_000 });
  await page.getByTestId('runbox-tab-data').click();
  const row = page.locator('[data-mock=api-groups]');
  await expect(row).toContainText('GET /api/groups');
  await expect(row).toContainText('public/app.js');
  await expect(row.getByRole('combobox')).toContainText('empty');

  // Switching back to the default response needs no restart.
  await row.getByRole('combobox').click();
  await page.getByRole('option', { name: /Mặc định/ }).click();
  await expect(row.getByRole('combobox')).toContainText('Mặc định');
  await noHorizontalScroll(page);
  await api.post(`/v1/runbox/${s.id}/stop`);
});

test('project page shows the Runbox environment set up for the repository', async ({ page }) => {
  const { pr, api } = await reviewedPr();
  const repoId = pr.repoId;
  await login(page, 'minh-tran');
  await page.goto(`/projects/${repoId}`);
  await expect(page.getByRole('heading', { name: 'Môi trường Runbox' })).toBeVisible();
  await expect(page.getByText('Sẵn sàng').first()).toBeVisible();
  await expect(page.getByText('node server.js').first()).toBeVisible();
  await noHorizontalScroll(page);
});
