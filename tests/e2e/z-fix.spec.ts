import { expect, test } from '@playwright/test';
import { login, noHorizontalScroll, reviewedPr } from './helpers';

test.describe.configure({ mode: 'serial' });

test('changes tab marks the flagged code blocks with the explanation', async ({ page }) => {
  const { pr } = await reviewedPr();
  await login(page, 'minh-tran');
  await page.goto(`/quality/${pr.id}/changes`);
  const note = page.locator('[data-annotation]').first();
  await expect(note).toBeVisible();
  await expect(page.locator('[data-flagged="true"]').first()).toBeVisible();
  await noHorizontalScroll(page);
});

test('fix flow: AI suggestion → discussion → accept → agent check → approve → new branch and PR with edited Git texts, written once', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'writes to Git once per stack; run on desktop only');
  const { pr, api } = await reviewedPr();
  const findings = (await (await api.get(`/v1/pulls/${pr.id}/findings`)).json()).data.items;
  const log = findings.find((f: any) => f.title.startsWith('Log debug'));
  test.skip(!log, 'debug-log finding already fixed on this stack');
  await login(page, 'minh-tran');
  await page.goto(`/quality/${pr.id}/findings/${log.id}?tab=solutions`);
  await expect(page.getByTestId('open-solution-A')).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('open-solution-A').click();
  await page.waitForURL(/\/fixes\/[^/]+$/);
  // Shared thread: the comment is visible to everyone who can read the repository.
  await page.getByTestId('comment-input').fill('Đã kiểm tra trên màn hình hẹp.');
  await page.getByRole('button', { name: 'Gửi' }).click();
  await expect(page.getByTestId('solution-thread')).toContainText('Đã kiểm tra trên màn hình hẹp.');
  await page.getByTestId('accept').click();
  await expect(page.getByTestId('accepted')).toContainText('Minh Trần');
  // The agent checks the fix in place of a tester (only the affected screen, with screenshots); a person approves the result.
  await expect(page.getByTestId('to-publish')).toBeDisabled();
  await page.getByTestId('check-start').click();
  await expect(page.getByTestId('check-approve')).toBeVisible({ timeout: 180_000 });
  await expect(page.getByTestId('check-result')).toContainText('Màn hình');
  // Proof with the same data: the problem shows on the old code (red) and is gone on the fix (green).
  await expect(page.getByTestId('repro-case').first()).toContainText('Dữ liệu dùng');
  await expect(page.getByTestId('side-before').first()).toContainText('Lỗi xuất hiện');
  await expect(page.getByTestId('side-after').first()).toContainText('Hết lỗi');
  await page.getByTestId('check-approve').click();
  await expect(page.getByTestId('to-publish')).toBeEnabled();
  await page.getByTestId('to-publish').click();
  await expect(page.getByText('Bị khóa: Tổ chức chưa cho phép cập nhật lịch sử nhánh.')).toBeVisible();
  // A pull request's fix defaults to a commit on it; here a new branch and PR, each Git text confirmed in turn.
  await expect(page.getByTestId('action-commit')).toBeChecked();
  await page.getByTestId('action-new_branch_pr').check();
  await page.getByTestId('git-branch').fill(`fix/remove-debug-log-${Date.now()}`);
  await page.getByTestId('git-next').click();
  await page.getByTestId('git-next').click();
  await page.getByTestId('git-pr-title').fill('Remove debug log');
  await page.getByRole('checkbox', { name: /Tôi đã xem diff/ }).check();
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('publish-done')).toContainText('PR #');
  await expect(page.getByTestId('publish')).toBeDisabled();
});
