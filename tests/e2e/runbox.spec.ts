import { expect, test } from '@playwright/test';
import { login, noHorizontalScroll, reviewedPr, runboxFinding } from './helpers';

test('Runbox: preview is interactive and unclipped, chat → mock → restart, terminal and HTTP, stop', async ({ page }) => {
  const { pr, api } = await reviewedPr();
  // Runbox opens only for a finding reproduced on screen (and its solutions).
  const finding = await runboxFinding(api, pr.id);
  await login(page, 'minh-tran');
  await page.goto(`/quality/${pr.id}/findings/${finding}?tab=solutions`);
  await page.getByRole('button', { name: 'Mở Runbox' }).first().click();
  await page.waitForURL(/\/runs\/.+\/preview/);
  // The session is a demo frame of the finding: its screen is locked, and a solution shows the fixed code with a Trước / Sau switch.
  const demo = page.getByTestId('runbox-demo');
  await expect(demo).toBeVisible();
  await expect(page.getByTestId('demo-after')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('runbox-route')).toHaveClass(/Mui-disabled/);
  // Interact with the whole screen (the component-only view hides everything around the checked element).
  const whole = page.getByTestId('demo-view-route');
  if (await whole.isVisible()) await whole.click();
  const frame = page.frameLocator('[data-testid=runbox-preview]');
  await frame.locator('[data-testid=add-group]').waitFor({ timeout: 45_000 });
  await expect(async () => {
    await frame.locator('[data-testid=add-group]').click();
    await expect(frame.getByText('Dữ kiện chung').first()).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  const box = (await page.locator('[data-testid=runbox-preview]').boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await noHorizontalScroll(page);

  if (page.viewportSize()!.width < 600) await page.getByRole('button', { name: 'Chat' }).click();
  await page.getByTestId('runbox-chat-input').fill('Thêm mock danh sách rỗng');
  await page.getByTestId('runbox-chat-send').click();
  await expect(page.getByText('Đề xuất mock danh sách nhóm rỗng').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Test & Mock' }).click();
  await page.getByTestId('apply-C-1').click();
  await expect(page.getByText(/Đã áp dụng · v2/)).toBeVisible({ timeout: 40_000 });

  await page.getByRole('tab', { name: 'Kiểm thử' }).click();
  await page.getByRole('button', { name: 'HTTP' }).click();
  await page.getByTestId('http-path').fill('/api/groups');
  await page.getByTestId('http-send').click();
  await expect(page.getByTestId('http-response')).toContainText('v2');
  await page.getByRole('button', { name: 'Terminal' }).click();
  await page.getByTestId('terminal-input').fill('cat mocks/groups.json');
  await page.getByTestId('terminal-input').press('Enter');
  await expect(page.getByTestId('terminal-output')).toContainText('thoát 0');

  await page.getByRole('button', { name: 'Dừng phiên' }).click();
  await expect(page.getByText('Phiên Runbox đã kết thúc')).toBeVisible();
});
