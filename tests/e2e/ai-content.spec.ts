import { expect, test } from '@playwright/test';
import { login, noHorizontalScroll, reviewedPr } from './helpers';

test('renders AI solution Markdown, code and sanitized HTML from a legacy response', async ({ page }) => {
  const { api, pr } = await reviewedPr();
  const findings = (await (await api.get(`/v1/pulls/${pr.id}/findings`)).json()).data.items;
  const finding = findings.find((item: { title: string }) => item.title.startsWith('Log debug'));
  const reply = [
    '## Nguyên nhân',
    '',
    '**Đoạn mã** dùng `count`.',
    '',
    '1. Giữ lựa chọn hiện tại',
    '2. Kiểm tra kết quả',
    '',
    '```html',
    '<strong>HTML mẫu</strong>',
    '```',
    '',
    '```ts',
    `const value = '${'x'.repeat(160)}';`,
    '```',
    '',
    '<table><tbody><tr><td>Ô HTML</td></tr></tbody></table>',
    '<span style="display:none" id="model-content">Văn bản HTML</span>',
    '<iframe src="about:blank">Khung nội dung</iframe>',
  ].join('\n');
  await login(page, 'minh-tran');
  await page.route(`**/v1/findings/${finding.id}/solutions`, async (route) => {
    const rationale = [
      'Giải thích được lặp lại',
      '```json',
      JSON.stringify({ reply, proposal: { changes: [] } }),
      '```',
    ].join('\n');
    await route.fulfill({ json: { data: [{ id: 'solution-a', label: 'A', title: 'Giữ lựa chọn', status: 'Proposed', rationale, scope: [], acceptance: [], comments: 0, author: { kind: 'ai' } }] } });
  });
  await page.goto(`/quality/${pr.id}/findings/${finding.id}?tab=solutions`);
  await expect(page.getByRole('heading', { name: 'Nguyên nhân' })).toBeVisible();
  await expect(page.locator('strong').filter({ hasText: 'Đoạn mã' })).toBeVisible();
  await expect(page.locator('ol li').getByText('Giữ lựa chọn hiện tại')).toBeVisible();
  await expect(page.locator('pre code.language-html')).toHaveText('<strong>HTML mẫu</strong>');
  await expect(page.locator('pre code.language-ts')).toContainText('const value');
  await expect(page.getByRole('cell', { name: 'Ô HTML' })).toBeVisible();
  await expect(page.getByText('Văn bản HTML')).toBeVisible();
  await expect(page.locator('#model-content')).toHaveCount(0);
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.getByText('Giải thích được lặp lại')).toHaveCount(0);
  await noHorizontalScroll(page);
  await api.dispose();
});
