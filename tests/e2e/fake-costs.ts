import { createServer, type Server } from 'node:http';

/**
 * Fake Anthropic Admin, Vercel and Neon APIs for the cost page. Start the API with
 *   Costs__anthropic__BaseUrl=http://127.0.0.1:5099/anthropic Costs__vercel__BaseUrl=http://127.0.0.1:5099/vercel Costs__neon__BaseUrl=http://127.0.0.1:5099/neon
 */
export const FAKE_COSTS_PORT = Number(process.env.PRQ_COSTS_FAKE_PORT ?? 5099);

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

export function startFakeCosts(): Promise<Server> {
  let neonCalls = 0;
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    const p = url.pathname;
    const json = (o: unknown, status = 200) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (p.startsWith('/anthropic') && req.headers['x-api-key'] !== 'sk-ant-admin01-e2e') return json({ error: { message: 'invalid x-api-key' } }, 401);
    if (p.startsWith('/vercel') && req.headers.authorization !== 'Bearer vercel_e2e') return json({ error: { message: 'Not authorized' } }, 403);
    const an = '/anthropic/v1/organizations';
    const nowMs = Date.now();
    switch (p) {
      case `${an}/me`: return json({ id: 'org_1', name: 'Ees edu' });
      case `${an}/users`: return json({ data: [{ id: 'user_1', email: 'owner@ees.test', name: 'Owner', role: 'admin' }], has_more: false });
      case `${an}/workspaces`: return json({ data: [{ id: 'wrkspc_1', name: 'Prod', created_at: '2026-01-02T00:00:00Z', archived_at: null }], has_more: false });
      case `${an}/api_keys`: return json({ data: [{ id: 'apikey_1', name: 'cqe-prod', status: 'active', created_at: '2026-02-01T00:00:00Z', created_by: { id: 'user_1' }, workspace_id: 'wrkspc_1' }], has_more: false });
      case `${an}/cost_report`:
        return json({
          data: [-6, -5, -4, -3, -2, -1, 0].map((o, i) => ({
            starting_at: `${day(o)}T00:00:00Z`,
            results: [
              { amount: String(40 + i * 12), currency: 'USD', workspace_id: 'wrkspc_1', description: 'Claude Haiku 5.5 Usage - Input Tokens', cost_type: 'tokens', model: 'claude-haiku-5-5' },
              { amount: String(20 + i * 5), currency: 'USD', workspace_id: 'wrkspc_1', description: 'Claude Sonnet 5.5 Usage - Output Tokens', cost_type: 'tokens', model: 'claude-sonnet-5-5' },
            ],
          })),
          has_more: false,
        });
      case `${an}/usage_report/messages`:
        return json({
          data: (url.searchParams.get('bucket_width') === '1h' ? [-3, -2, -1].map((h) => new Date(nowMs + h * 3_600_000).toISOString().slice(0, 13) + ':00:00Z') : [-3, -2, -1].map((o) => `${day(o)}T00:00:00Z`)).map((s, i) => ({
            starting_at: s,
            results: [{ uncached_input_tokens: 40000 + i * 9000, cache_creation: { ephemeral_5m_input_tokens: 2000 }, cache_read_input_tokens: 15000, output_tokens: 6000 + i * 800, api_key_id: 'apikey_1', workspace_id: 'wrkspc_1', model: 'claude-haiku-5-5' }],
          })),
          has_more: false,
        });
      case `${an}/usage_report/claude_code`: return json({ data: [], has_more: false });
      case '/vercel/v2/user': return json({ user: { username: 'vq' } });
      case '/vercel/v10/projects': return json({ projects: [{ id: 'prj_1', name: 'cqe-web', createdAt: nowMs - 9e7, updatedAt: nowMs - 3.6e6, link: { type: 'github', repo: 'pr-quality-web', org: 'vqviet03' } }] });
      case '/vercel/v1/billing/charges':
        res.writeHead(200, { 'content-type': 'application/jsonl' });
        return res.end([-4, -3, -2, -1].map((o) => JSON.stringify({ BilledCost: 0, ListCost: 0.05, ChargePeriodStart: `${day(o)}T00:00:00Z`, ServiceName: 'Fast Data Transfer', ConsumedQuantity: 0.4, ConsumedUnit: 'GB', Tags: { ProjectId: 'prj_1', ProjectName: 'cqe-web' } })).join('\n'));
      case '/vercel/v6/deployments':
        return json({ deployments: [{ uid: 'dpl_1', name: 'cqe-web', projectId: 'prj_1', url: 'cqe-x.vercel.app', created: nowMs - 7.2e6, buildingAt: nowMs - 7.2e6, ready: nowMs - 7.17e6, state: 'READY', target: 'production', creator: { username: 'vq' }, meta: { githubCommitMessage: 'Merge pull request #9', githubCommitRef: 'main' } }], pagination: { next: null } });
      case '/neon/users/me': return json({ email: 'vq@ees.test', plan: 'free' });
      case '/neon/projects': return json({ projects: [{ id: 'proj_1', name: 'prq-identity' }] });
      case '/neon/projects/proj_1':
        neonCalls++;
        return json({ project: { id: 'proj_1', name: 'prq-identity', region_id: 'aws-us-west-2', compute_time_seconds: 3600 * neonCalls, active_time_seconds: 7200 * neonCalls, written_data_bytes: 1e9 * neonCalls, synthetic_storage_size: 4e7, consumption_period_start: `${day(0).slice(0, 8)}01T00:00:00Z` } });
      case '/neon/projects/proj_1/endpoints': return json({ endpoints: [{ id: 'ep-1', host: 'ep-1.us-west-2.aws.neon.tech', type: 'read_write', current_state: 'idle', last_active: new Date(nowMs - 1.8e6).toISOString() }] });
      case '/neon/projects/proj_1/branches': return json({ branches: [{ id: 'br-1', name: 'main', default: true, logical_size: 3e7 }] });
      case '/neon/projects/proj_1/operations': return json({ operations: [{ id: 'op-1', action: 'start_compute', status: 'finished', created_at: new Date(nowMs - 3.6e6).toISOString(), total_duration_ms: 800 }] });
      default: return json({ error: { message: `not found ${p}` } }, 404);
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(FAKE_COSTS_PORT, '127.0.0.1', () => resolve(server));
  });
}
