import { apiAs, REPO, SERVER } from './helpers';

/** Makes sure PR #128 has been reviewed (sends the "opened" webhook through the fake Git server once). */
export default async function globalSetup() {
  const api = await apiAs('minh-tran');
  const items = (await (await api.get('/v1/pulls')).json()).data.items;
  if (!items.length || !items[0].review) await api.post('/v1/dev/fake-git/pr-event', { data: { serverId: SERVER, repo: REPO, number: 128, action: 'opened' } });
  await api.dispose();
}
