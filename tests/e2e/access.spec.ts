import { expect, test } from '@playwright/test';
import { login, noHorizontalScroll, reviewedPr } from './helpers';

test('login page shows one GitHub button and a small manager link; manager page shows only the password form', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByTestId('github-login')).toBeVisible();
  await expect(page.getByTestId('server-select')).toHaveCount(0);
  await expect(page.getByTestId('manager-password')).toHaveCount(0);
  await page.getByTestId('manager-link').click();
  await expect(page).toHaveURL(/\/login\/manager/);
  await expect(page.getByTestId('manager-password')).toBeVisible();
  await expect(page.getByTestId('github-login')).toHaveCount(0);
  await noHorizontalScroll(page);
});

test('manager password login reaches admin but needs a Git link for repositories', async ({ page }) => {
  await page.goto('/login/manager');
  await page.getByTestId('manager-username').fill('quanly');
  await page.getByTestId('manager-password').fill(process.env.PRQ_MANAGER_PASSWORD ?? 'Quanly-dev-2026!');
  await page.getByTestId('manager-submit').click();
  await page.waitForURL((u) => u.pathname === '/');
  await expect(page.getByText('Chưa liên kết GitHub')).toBeVisible();
  await page.goto('/admin/organizations');
  await expect(page.getByRole('heading', { name: 'Tổ chức và thành viên' })).toBeVisible();
});

test('deep links: owner opens PR, outsider sees ACL-03 without PR content', async ({ page }) => {
  const { pr } = await reviewedPr();
  await login(page, 'khoa-le');
  await page.goto(`/quality/${pr.id}`);
  await expect(page.locator('[data-screen="ACL-03"]')).toBeVisible();
  await expect(page.getByText('Nhóm câu hỏi')).toHaveCount(0);
  await page.goto('/admin');
  await expect(page.locator('[data-screen="STA-04"]')).toBeVisible();
  await noHorizontalScroll(page);
});

test('unauthenticated deep link returns to the page after login', async ({ page }) => {
  const { pr } = await reviewedPr();
  await page.goto(`/quality/${pr.id}/requirements`);
  await page.waitForURL(/\/login\?returnUrl=/);
  await page.getByTestId('github-login').click();
  await page.locator('a[data-login="an-pham"]').click();
  await page.waitForURL(new RegExp(`/quality/${pr.id}/requirements`));
  await expect(page.locator('[data-code="R-2"]')).toContainText('Không đạt');
});

test('staff set a secret in the portal; the value is never shown back', async ({ page }) => {
  await login(page, 'minh-tran');
  await page.goto('/admin/secrets');
  await expect(page.getByRole('heading', { name: 'Khóa bí mật' })).toBeVisible();
  const row = page.locator('code', { hasText: 'fakegit-webhook' });
  await expect(row).toBeVisible();
  await page.locator('#secret-new-name').fill('demo-e2e-key');
  await page.locator('#secret-new-value').fill('super-secret-value-9876');
  await page.getByRole('button', { name: 'Lưu' }).last().click();
  await expect(page.locator('code', { hasText: 'demo-e2e-key' })).toBeVisible();
  await expect(page.getByText('…9876')).toBeVisible();
  await expect(page.getByText('super-secret-value-9876')).toHaveCount(0);
  await noHorizontalScroll(page);
});

test('staff pick AI models per task with presets and see the monthly estimate', async ({ page }) => {
  await login(page, 'minh-tran');
  await page.goto('/admin/providers');
  await expect(page.getByRole('heading', { name: 'Nhà cung cấp AI' })).toBeVisible();
  const claude = page.getByRole('region', { name: 'Claude (Anthropic)' });
  await expect(claude.getByText('Review code')).toBeVisible();
  await claude.getByRole('button', { name: /Tiết kiệm/ }).click();
  await expect(claude.getByRole('button', { name: /Tiết kiệm/ })).toHaveAttribute('aria-pressed', 'true');
  const total = claude.getByRole('row', { name: /Tổng ước tính/ });
  const economy = await total.innerText();
  await claude.getByRole('button', { name: /Chất lượng/ }).click();
  await expect(claude.getByRole('button', { name: /Chất lượng/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(total).not.toHaveText(economy);
  await expect(claude.locator('input[value="claude-opus-5-5"]').first()).toBeVisible();
  await claude.getByRole('button', { name: /Lưu Claude/ }).click();
  await expect(page.getByText('Đã lưu.')).toBeVisible();
  await page.reload();
  await expect(claude.getByRole('button', { name: /Chất lượng/ })).toHaveAttribute('aria-pressed', 'true');
  await noHorizontalScroll(page);
  // Back to the default for the other tests.
  await claude.getByRole('button', { name: /Tiết kiệm/ }).click();
  await claude.getByRole('button', { name: /Lưu Claude/ }).click();
  await expect(page.getByText('Đã lưu.')).toBeVisible();
});

test('staff add Google Gemini as a provider with its own models, presets and key', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'adds one provider');
  await login(page, 'minh-tran');
  await page.goto('/admin/providers');
  await page.getByRole('button', { name: 'Thêm nhà cung cấp' }).click();
  const added = page.locator('section').filter({ has: page.getByTestId(/provider-kind-/) }).last();
  await added.getByRole('combobox').first().click();
  await page.getByRole('option', { name: 'Google (Gemini)' }).click();
  await expect(added.getByText(/Google AI Studio/)).toBeVisible();
  await expect(added.locator('input[value="gemini-3.1-flash-lite"]').first()).toBeVisible();
  // Switching kind applies that kind's economy preset and its usual secret name.
  await expect(added.getByRole('button', { name: /Tiết kiệm/ })).toHaveAttribute('aria-pressed', 'true');
  await added.getByText('Nâng cao: giá, API key, dữ liệu được gửi').click();
  await expect(added.locator('input[value="gemini-api-key"]')).toBeVisible();
  await added.getByRole('button', { name: /Cân bằng/ }).click();
  await expect(added.locator('input[value="gemini-3.8-flash"]').first()).toBeVisible();
  await expect(added.getByRole('button', { name: /Cân bằng/ })).toHaveAttribute('aria-pressed', 'true');
  await noHorizontalScroll(page);
});

test('staff set how much code a review may send besides the diff', async ({ page }) => {
  await login(page, 'minh-tran');
  await page.goto('/admin/providers');
  const section = page.getByRole('region', { name: 'Ngữ cảnh khi review' });
  await expect(section.locator('#ctx-tokens')).toHaveValue('20000');
  await section.locator('#ctx-tokens').fill('15000');
  await section.getByRole('button', { name: 'Lưu cài đặt ngữ cảnh' }).click();
  await expect(section.getByText('Đã lưu.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('region', { name: 'Ngữ cảnh khi review' }).locator('#ctx-tokens')).toHaveValue('15000');
  await page.getByRole('region', { name: 'Ngữ cảnh khi review' }).locator('#ctx-tokens').fill('20000');
  await page.getByRole('region', { name: 'Ngữ cảnh khi review' }).getByRole('button', { name: 'Lưu cài đặt ngữ cảnh' }).click();
  await expect(page.getByRole('region', { name: 'Ngữ cảnh khi review' }).getByText('Đã lưu.')).toBeVisible();
  await noHorizontalScroll(page);
});
