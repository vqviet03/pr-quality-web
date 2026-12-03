import { expect, test } from '@playwright/test';
import { login, noHorizontalScroll } from './helpers';

test.describe('English browser', () => {
  test.use({ locale: 'en-US' });

  test('starts in English when the browser is not Vietnamese', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign in to PR Quality' })).toBeVisible();
    await expect(page.getByTestId('github-login')).toHaveText(/Continue with GitHub/);
  });
});

test('language switch flips every label and is remembered', async ({ page }) => {
  await login(page, 'minh-tran');
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await page.getByTestId('locale-switch').first().click();
  await expect(page.getByTestId('locale-switch').first()).toHaveText('EN');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.goto('/admin/health');
  await expect(page.getByRole('heading', { name: 'System health' })).toBeVisible();
  await expect(page.getByText('Runner VM (Runbox)')).toBeVisible();
  await expect(page.getByText(/No dedicated runner VM is enabled/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'System health' })).toBeVisible();
  await noHorizontalScroll(page);
  await page.getByTestId('locale-switch').first().click();
  await expect(page.getByRole('heading', { name: 'Tình trạng hệ thống' })).toBeVisible();
});
