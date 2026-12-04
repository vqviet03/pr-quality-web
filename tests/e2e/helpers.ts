import { expect, type Page, request } from '@playwright/test';

export const BASE = process.env.PRQ_WEB ?? 'http://localhost:5173';
export const SERVER = '0f4f2c1e-0000-4000-8000-0000000000a1';
export const REPO = 'ees-edu/question-bank';

/** GitHub sign-in through /login and the fake Git server consent page. */
export async function login(page: Page, user: string) {
  await page.goto('/login');
  await page.getByTestId('github-login').click();
  await page.locator(`a[data-login="${user}"]`).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login') && !u.pathname.startsWith('/dev'));
}

/** API client signed in as a fake Git user (used to arrange data). */
export async function apiAs(user: string) {
  const ctx = await request.newContext({ baseURL: BASE, extraHTTPHeaders: { 'X-PRQ-CSRF': '1' } });
  const start = await ctx.get(`/v1/auth/github/start?serverId=${SERVER}&returnUrl=/`, { maxRedirects: 0 });
  const consent = await (await ctx.get(new URL(start.headers().location!).pathname + new URL(start.headers().location!).search)).text();
  const href = consent.match(new RegExp(`data-login='${user}'[^>]*href='([^']*)'`))![1].replace(/&amp;/g, '&');
  const auth = new URL(start.headers().location!);
  const approve = await ctx.get(auth.pathname.replace(/authorize$/, '') + href, { maxRedirects: 0 });
  const cb = new URL(approve.headers().location!);
  await ctx.get(cb.pathname + cb.search, { maxRedirects: 0 });
  return ctx;
}

export async function reviewedPr(user = 'minh-tran') {
  const api = await apiAs(user);
  const wait = async () => {
    for (let i = 0; i < 120; i++) {
      const items = (await (await api.get('/v1/pulls')).json()).data.items;
      // The seeded PR (#128); fix tests may open more PRs, which then come first in the list.
      const pr = items.find((p: any) => p.number === 128) ?? items[items.length - 1];
      if (pr?.review?.status === 'Completed') return pr;
      await new Promise((r) => setTimeout(r, 1000));
    }
    throw new Error('review did not complete');
  };
  return { api, pr: await wait() };
}

export async function noHorizontalScroll(page: Page) {
  const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(sw, 'page must not scroll horizontally').toBeLessThanOrEqual(iw);
}

/** A finding of the PR reproduced on screen: Runbox opens only for such findings and their solutions. */
export async function runboxFinding(api: { get: (url: string) => Promise<any> }, prId: string): Promise<string> {
  for (let i = 0; i < 120; i++) {
    const ids: string[] = (await (await api.get(`/v1/runbox/eligible?prId=${prId}`)).json()).data.findingIds;
    if (ids.length > 0) return ids[0];
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('no finding was reproduced on screen');
}
