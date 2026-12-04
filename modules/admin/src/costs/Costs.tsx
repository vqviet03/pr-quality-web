import {
  Alert, Box, Button, Card, Chip, Collapse, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Pagination,
  Stack, Switch, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, TextField, Tooltip, Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid2';
import { useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, ExternalLink, GlassButton, LoadingState, PageHeader, Section, StatusChip, formatTime } from '@prq/ui';
import { useFormatter, useTranslations } from '@prq/i18n';
import { useAction, useApi, useHas, useTz } from '@prq/api';
import { BudgetMeter, DataTable, ShareBars, StackedBars, type Series } from './charts';

const PROVIDERS = ['anthropic', 'vercel', 'neon', 'gcp', 'github'] as const;
const TABS = ['overview', 'lines', 'usage', 'resources', 'activity', 'connections'] as const;
type Tab = (typeof TABS)[number];

function qs(params: Record<string, string | number | null | undefined>) {
  const s = Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
  return s ? `?${s}` : '';
}

function useMoney() {
  const f = useFormatter();
  return useMemo(() => {
    const usd = (v: number | null | undefined) => {
      const n = Number(v ?? 0);
      if (n !== 0 && Math.abs(n) < 0.01) return `$${n.toFixed(4)}`;
      return '$' + f.number(n, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };
    const num = (v: number | null | undefined, digits = 2) => f.number(Number(v ?? 0), { maximumFractionDigits: digits });
    return { usd, num };
  }, [f]);
}

/** ADM-10 · /admin/costs — what every connected service costs, how much is used, where each account is used, and history. */
export function CostsPage() {
  const t = useTranslations('admin.costs');
  const [params, setParams] = useSearchParams();
  const tab = (TABS.includes(params.get('tab') as Tab) ? params.get('tab') : 'overview') as Tab;
  const today = new Date().toISOString().slice(0, 10);
  const defFrom = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
  const filters = {
    from: params.get('from') ?? defFrom, to: params.get('to') ?? today,
    provider: params.get('provider') ?? '', connectionId: params.get('connectionId') ?? '',
  };
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };
  const connections = useApi<any[]>('/v1/admin/costs/connections');
  return (
    <div data-screen="ADM-10">
      <PageHeader code="ADM-10" title={t('title')} subtitle={t('subtitle')} />
      <Tabs value={tab} onChange={(_, v) => set({ tab: v === 'overview' ? null : v })} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2 }} aria-label={t('tabsLabel')}>
        {TABS.map((k) => <Tab key={k} value={k} label={t(`tab.${k}`)} data-testid={`costs-tab-${k}`} />)}
      </Tabs>
      {tab !== 'connections' && <Filters filters={filters} set={set} connections={connections.data ?? []} />}
      {tab === 'overview' && <Overview filters={filters} set={set} connections={connections.data} />}
      {tab === 'lines' && <Lines filters={filters} />}
      {tab === 'usage' && <Usage filters={filters} />}
      {tab === 'resources' && <Resources filters={filters} />}
      {tab === 'activity' && <Activity filters={filters} />}
      {tab === 'connections' && <Connections />}
    </div>
  );
}

type Filters = { from: string; to: string; provider: string; connectionId: string };

function Filters({ filters, set, connections }: { filters: Filters; set: (p: Record<string, string | null>) => void; connections: any[] }) {
  const t = useTranslations('admin.costs');
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const now = new Date();
  const presets: [string, string, string][] = [
    ['7d', iso(new Date(Date.now() - 6 * 86_400_000)), iso(now)],
    ['30d', iso(new Date(Date.now() - 29 * 86_400_000)), iso(now)],
    ['90d', iso(new Date(Date.now() - 89 * 86_400_000)), iso(now)],
    ['month', iso(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))), iso(now)],
    ['lastMonth', iso(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1))), iso(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0)))],
    ['year', iso(new Date(Date.now() - 364 * 86_400_000)), iso(now)],
  ];
  return (
    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center" sx={{ mb: 2 }}>
      {presets.map(([k, f, to]) => (
        <Chip key={k} label={t(`range.${k}`)} variant={filters.from === f && filters.to === to ? 'filled' : 'outlined'} color={filters.from === f && filters.to === to ? 'primary' : 'default'} onClick={() => set({ from: f, to })} />
      ))}
      <TextField size="small" fullWidth={false} type="date" label={t('from')} value={filters.from} onChange={(e) => set({ from: e.target.value })} InputLabelProps={{ shrink: true }} sx={{ width: 160 }} />
      <TextField size="small" fullWidth={false} type="date" label={t('to')} value={filters.to} onChange={(e) => set({ to: e.target.value })} InputLabelProps={{ shrink: true }} sx={{ width: 160 }} />
      <TextField size="small" fullWidth={false} select label={t('provider')} value={filters.provider} onChange={(e) => set({ provider: e.target.value || null, connectionId: null })} sx={{ minWidth: 160 }}>
        <MenuItem value="">{t('all')}</MenuItem>
        {[...PROVIDERS, 'app'].map((p) => <MenuItem key={p} value={p}>{t(`providers.${p}`)}</MenuItem>)}
      </TextField>
      {connections.length > 1 && (
        <TextField size="small" fullWidth={false} select label={t('connection')} value={filters.connectionId} onChange={(e) => set({ connectionId: e.target.value || null })} sx={{ minWidth: 180 }}>
          <MenuItem value="">{t('all')}</MenuItem>
          {connections.filter((c) => !filters.provider || c.provider === filters.provider).map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
        </TextField>
      )}
    </Stack>
  );
}

function Kpi({ label, value, note, children }: { label: string; value: ReactNode; note?: ReactNode; children?: ReactNode }) {
  return (
    <Card variant="outlined" sx={{ p: 2, height: '100%' }}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Typography sx={{ fontSize: 26, fontWeight: 700, lineHeight: 1.2, mt: 0.5 }}>{value}</Typography>
      {note && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{note}</Typography>}
      {children}
    </Card>
  );
}

function statusTone(s: string): 'success' | 'warn' | 'error' | 'info' | 'neutral' {
  return s === 'ok' || s === 'succeeded' || s === 'success' || s === 'READY' ? 'success'
    : s === 'warning' || s === 'pending' || s === 'syncing' || s === 'running' ? 'warn'
      : s === 'error' || s === 'failed' || s === 'failure' || s === 'ERROR' ? 'error' : 'neutral';
}

function useLabels() {
  const t = useTranslations('admin.costs');
  return useMemo(() => {
    const provider = (p: string) => (t.has(`providers.${p}` as any) ? t(`providers.${p}` as any) : p);
    const seriesLabel = (key: string, groupBy: string) => {
      if (key === 'other') return t('other');
      if (groupBy === 'provider') return provider(key);
      const i = key.indexOf(':');
      return groupBy !== 'model' && groupBy !== 'region' && groupBy !== 'connection' && i > 0 ? `${key.slice(i + 1)} · ${provider(key.slice(0, i))}` : key;
    };
    return { provider, seriesLabel };
  }, [t]);
}

function bucketLabelFn(granularity: string, locale = 'vi') {
  return (b: string) => {
    const d = new Date(b.length === 10 ? b + 'T00:00:00Z' : b);
    if (granularity === 'month') return d.toLocaleDateString(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' });
    if (granularity === 'hour') return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
    return d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', timeZone: 'UTC' });
  };
}

function Overview({ filters, set, connections }: { filters: Filters; set: (p: Record<string, string | null>) => void; connections?: any[] }) {
  const t = useTranslations('admin.costs');
  const { usd, num } = useMoney();
  const { provider, seriesLabel } = useLabels();
  const tz = useTz();
  const [groupBy, setGroupBy] = useState('provider');
  const [granularity, setGranularity] = useState('');
  const q = useApi<any>(`/v1/admin/costs/overview${qs({ ...filters, groupBy, granularity })}`);
  const ack = useAction<string>('post', (id) => `/v1/admin/costs/alerts/${id}/ack`, ['/v1/admin/costs']);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data;
  const series: Series[] = d.series.map((s: any) => ({ key: s.key, label: seriesLabel(s.key, d.groupBy), values: s.values }));
  const mtd = d.monthToDate;
  return (
    <>
      {connections && connections.length === 0 && (
        <Alert severity="info" sx={{ mb: 2 }} action={<Button onClick={() => set({ tab: 'connections' })}>{t('connectFirstAction')}</Button>}>{t('connectFirst')}</Alert>
      )}
      {d.alerts.map((a: any) => (
        <Alert key={a.id} severity={a.percent >= 100 ? 'error' : 'warning'} sx={{ mb: 1 }} action={<Button onClick={() => ack.mutate(a.id)}>{t('ack')}</Button>}>
          {t('alert', { name: d.connections.find((c: any) => c.id === a.connectionId)?.name ?? '', pct: a.percent, spent: usd(a.spentUsd), budget: usd(a.budgetUsd), month: a.month })}
        </Alert>
      ))}
      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Kpi label={t('kpi.range', { days: d.totals.days })} value={usd(d.totals.costUsd)}
            note={d.totals.changePct === null ? t('kpi.noPrevious') : t('kpi.change', { pct: (d.totals.changePct > 0 ? '+' : '') + num(d.totals.changePct, 1), prev: usd(d.totals.previousCostUsd) })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Kpi label={t('kpi.credits')} value={usd(d.totals.creditsUsd)} note={t('kpi.gross', { gross: usd(d.totals.grossUsd), avg: usd(d.totals.dailyAverageUsd) })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Kpi label={t('kpi.month')} value={usd(mtd.costUsd)} note={mtd.budgetUsd ? t('kpi.forecastBudget', { forecast: usd(mtd.forecastUsd), budget: usd(mtd.budgetUsd) }) : t('kpi.forecast', { forecast: usd(mtd.forecastUsd) })}>
            {mtd.budgetUsd ? <BudgetMeter spent={mtd.costUsd} budget={mtd.budgetUsd} forecast={mtd.forecastUsd} /> : null}
          </Kpi>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Kpi label={t('kpi.app')} value={usd(d.app.costUsd)}
            note={d.app.anthropicActualUsd === null ? t('kpi.appCalls', { calls: num(d.app.calls, 0) }) : t('kpi.appVsActual', { calls: num(d.app.calls, 0), actual: usd(d.app.anthropicActualUsd) })} />
        </Grid>
      </Grid>

      <Section title={t('chart.title')} actions={
        <Stack direction="row" spacing={1}>
          <TextField size="small" fullWidth={false} select label={t('chart.groupBy')} value={groupBy} onChange={(e) => setGroupBy(e.target.value)} sx={{ minWidth: 150 }}>
            {['provider', 'connection', 'service', 'resource', 'model', 'sku', 'region'].map((g) => <MenuItem key={g} value={g}>{t(`group.${g}`)}</MenuItem>)}
          </TextField>
          <TextField size="small" fullWidth={false} select label={t('chart.granularity')} value={granularity || d.granularity} onChange={(e) => setGranularity(e.target.value)} sx={{ minWidth: 120 }}>
            {['day', 'week', 'month'].map((g) => <MenuItem key={g} value={g}>{t(`gran.${g}`)}</MenuItem>)}
          </TextField>
        </Stack>
      }>
        <StackedBars title={t('chart.title')} buckets={d.buckets} series={series} format={usd} bucketLabel={bucketLabelFn(d.granularity)} fixedColors={d.groupBy === 'provider'} empty={t('chart.empty')} />
      </Section>

      {d.connections.length > 0 && (
        <Section title={t('byConnection')}>
          <Grid container spacing={2}>
            {d.connections.map((c: any) => (
              <Grid key={c.id} size={{ xs: 12, sm: 6, lg: 4 }}>
                <Card variant="outlined" sx={{ p: 2, cursor: 'pointer' }} onClick={() => set({ provider: c.provider, connectionId: c.id })}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography sx={{ fontWeight: 700, flex: 1 }}>{c.name}</Typography>
                    <StatusChip tone={statusTone(c.status)} label={t(`status.${c.status}` as any)} />
                  </Stack>
                  <Typography variant="caption" color="text.secondary">{provider(c.provider)} · {c.lastSyncAt ? t('syncedAt', { time: formatTime(c.lastSyncAt, tz) }) : t('neverSynced')}</Typography>
                  <Stack direction="row" spacing={2} sx={{ mt: 1 }}>
                    <Box><Typography variant="caption" color="text.secondary">{t('mtd')}</Typography><Typography sx={{ fontWeight: 700 }}>{usd(c.mtdCostUsd)}</Typography></Box>
                    <Box><Typography variant="caption" color="text.secondary">{t('forecast')}</Typography><Typography>{usd(c.forecastUsd)}</Typography></Box>
                    {c.mtdCreditsUsd > 0 && <Box><Typography variant="caption" color="text.secondary">{t('credits')}</Typography><Typography>{usd(c.mtdCreditsUsd)}</Typography></Box>}
                  </Stack>
                  {c.monthlyBudgetUsd ? <><BudgetMeter spent={c.mtdCostUsd} budget={c.monthlyBudgetUsd} forecast={c.forecastUsd} /><Typography variant="caption" color="text.secondary">{t('budgetUse', { pct: num(c.budgetPct, 1), budget: usd(c.monthlyBudgetUsd) })}</Typography></> : null}
                  {c.lastError && <Typography variant="caption" color="error.main" sx={{ display: 'block', mt: 0.5 }}>{c.lastError}</Typography>}
                </Card>
              </Grid>
            ))}
          </Grid>
        </Section>
      )}

      <Grid container spacing={2}>
        {(['services', 'resources', 'models', 'skus', 'regions'] as const).map((k) => d.top[k].length > 0 && (
          <Grid key={k} size={{ xs: 12, md: 6 }}>
            <Section title={t(`top.${k}`)}>
              <ShareBars format={usd} items={d.top[k].map((x: any) => ({
                key: x.key, label: x.key, value: Number(x.costUsd),
                note: <>{provider(x.provider)}{x.creditsUsd > 0 ? ` · ${t('creditsNote', { gross: usd(x.grossUsd), credits: usd(x.creditsUsd) })}` : ''}{x.quantity > 0 && x.unit ? ` · ${num(x.quantity)} ${x.unit}` : ''}</>,
              }))} />
            </Section>
          </Grid>
        ))}
        {d.app.byModel.length > 0 && (
          <Grid size={{ xs: 12, md: 6 }}>
            <Section title={t('top.app')}>
              <ShareBars format={usd} items={d.app.byModel.map((x: any) => ({ key: x.model, label: x.model, value: Number(x.costUsd), note: t('calls', { n: num(x.calls, 0) }) }))} />
            </Section>
          </Grid>
        )}
      </Grid>
    </>
  );
}

function Lines({ filters }: { filters: Filters }) {
  const t = useTranslations('admin.costs');
  const { usd, num } = useMoney();
  const { provider } = useLabels();
  const [service, setService] = useState('');
  const [model, setModel] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('day');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const params = { ...filters, service, model, q: search, sort };
  const q = useApi<any>(`/v1/admin/costs/lines${qs({ ...params, page })}`);
  return (
    <Section title={t('lines.title')} actions={<Button href={`/v1/admin/costs/lines${qs({ ...params, format: 'csv' })}`} download>{t('lines.csv')}</Button>}>
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mb: 2 }}>
        <TextField size="small" fullWidth={false} label={t('lines.search')} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} sx={{ minWidth: 200 }} />
        <TextField size="small" fullWidth={false} select label={t('lines.service')} value={service} onChange={(e) => { setService(e.target.value); setPage(1); }} sx={{ minWidth: 180 }}>
          <MenuItem value="">{t('all')}</MenuItem>
          {(q.data?.facets.services ?? []).map((s: string) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
        <TextField size="small" fullWidth={false} select label={t('lines.model')} value={model} onChange={(e) => { setModel(e.target.value); setPage(1); }} sx={{ minWidth: 160 }}>
          <MenuItem value="">{t('all')}</MenuItem>
          {(q.data?.facets.models ?? []).map((s: string) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
        <TextField size="small" fullWidth={false} select label={t('lines.sort')} value={sort} onChange={(e) => setSort(e.target.value)} sx={{ minWidth: 140 }}>
          {['day', 'cost', 'quantity', 'service'].map((s) => <MenuItem key={s} value={s}>{t(`lines.sortBy.${s}`)}</MenuItem>)}
        </TextField>
      </Stack>
      {q.isLoading ? <LoadingState /> : q.error ? <ErrorState error={q.error} /> : (
        <>
          <Typography variant="body2" sx={{ mb: 1 }}>{t('lines.summary', { n: num(q.data.total, 0), cost: usd(q.data.costUsd), gross: usd(q.data.grossUsd), credits: usd(q.data.creditsUsd) })}</Typography>
          {q.data.total === 0 ? <EmptyState title={t('lines.empty')} /> : (
            <Box sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead><TableRow>
                  <TableCell>{t('col.day')}</TableCell><TableCell>{t('col.service')}</TableCell><TableCell>{t('col.sku')}</TableCell><TableCell>{t('col.resource')}</TableCell>
                  <TableCell align="right">{t('col.quantity')}</TableCell><TableCell align="right">{t('col.gross')}</TableCell><TableCell align="right">{t('col.credits')}</TableCell><TableCell align="right">{t('col.cost')}</TableCell>
                </TableRow></TableHead>
                <TableBody>
                  {q.data.items.map((l: any) => [
                    <TableRow key={l.id} hover sx={{ cursor: 'pointer' }} onClick={() => setOpen(open === l.id ? null : l.id)}>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{l.day}</TableCell>
                      <TableCell>{l.service}<Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{provider(l.provider)}</Typography></TableCell>
                      <TableCell>{l.sku}{l.model ? <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{l.model}</Typography> : null}</TableCell>
                      <TableCell>{l.resourceName ?? l.resourceId ?? '—'}{l.region ? <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{l.region}</Typography> : null}</TableCell>
                      <TableCell align="right">{l.quantity ? `${num(l.quantity)} ${l.unit ?? ''}` : '—'}</TableCell>
                      <TableCell align="right">{usd(l.grossUsd)}</TableCell>
                      <TableCell align="right">{l.creditsUsd ? usd(l.creditsUsd) : '—'}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>{usd(l.costUsd)}{l.currency !== 'USD' ? <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{num(l.costOriginal)} {l.currency}</Typography> : null}</TableCell>
                    </TableRow>,
                    open === l.id && <TableRow key={l.id + '-d'}><TableCell colSpan={8}><Box component="pre" sx={{ m: 0, fontSize: 12, whiteSpace: 'pre-wrap' }}>{JSON.stringify({ resourceType: l.resourceType, resourceId: l.resourceId, ...l.dimensions }, null, 2)}</Box></TableCell></TableRow>,
                  ])}
                </TableBody>
              </Table>
            </Box>
          )}
          {q.data.total > q.data.pageSize && <Pagination sx={{ mt: 2 }} page={page} count={Math.ceil(q.data.total / q.data.pageSize)} onChange={(_, p) => setPage(p)} />}
        </>
      )}
    </Section>
  );
}

function Usage({ filters }: { filters: Filters }) {
  const t = useTranslations('admin.costs');
  const { num } = useMoney();
  const { provider } = useLabels();
  const [metric, setMetric] = useState('');
  const [granularity, setGranularity] = useState('day');
  const [groupBy, setGroupBy] = useState('model');
  const q = useApi<any>(`/v1/admin/costs/usage${qs({ ...filters, metric, granularity, groupBy })}`);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data;
  const metricLabel = (m: string) => (t.has(`metric.${m}` as any) ? t(`metric.${m}` as any) : (m.charAt(0).toUpperCase() + m.slice(1)).replace(/_/g, ' '));
  const fmt = (v: number) => `${num(v, v < 10 ? 2 : 0)}${d.unit ? ' ' + d.unit : ''}`;
  return (
    <>
      <Section title={t('usage.title')} actions={
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          <TextField size="small" fullWidth={false} select label={t('usage.metric')} value={d.metric ?? ''} onChange={(e) => setMetric(e.target.value)} sx={{ minWidth: 220 }}>
            {d.metrics.map((m: any) => <MenuItem key={m.provider + m.metric} value={m.metric}>{provider(m.provider)} · {metricLabel(m.metric)} ({m.unit})</MenuItem>)}
          </TextField>
          <TextField size="small" fullWidth={false} select label={t('chart.groupBy')} value={groupBy} onChange={(e) => setGroupBy(e.target.value)} sx={{ minWidth: 140 }}>
            {['model', 'resource', 'service', 'provider'].map((g) => <MenuItem key={g} value={g}>{t(`group.${g}`)}</MenuItem>)}
          </TextField>
          <TextField size="small" fullWidth={false} select label={t('chart.granularity')} value={granularity} onChange={(e) => setGranularity(e.target.value)} sx={{ minWidth: 140 }}>
            <MenuItem value="day">{t('gran.day')}</MenuItem><MenuItem value="hour">{t('gran.hour48')}</MenuItem>
          </TextField>
        </Stack>
      }>
        {d.gauge && <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('usage.gauge')}</Typography>}
        {d.metrics.length === 0 ? <EmptyState title={t('usage.empty')} /> : (
          <StackedBars title={metricLabel(d.metric ?? '')} buckets={d.buckets} series={foldSeries(d.series, t('other'))} format={fmt} bucketLabel={bucketLabelFn(d.granularity)} empty={t('usage.empty')} />
        )}
        {d.series.length > 0 && (
          <Box sx={{ mt: 2 }}>
            <ShareBars format={fmt} items={d.series.map((s: any) => ({ key: s.key, label: s.key, value: Number(s.total) }))} />
          </Box>
        )}
      </Section>
      {d.app.length > 0 && (
        <Section title={t('usage.app')}>
          <DataTable title={t('usage.app')} head={[t('col.model'), t('col.calls'), t('col.input'), t('col.output'), t('col.cacheRead'), t('col.cacheWrite')]}
            rows={d.app.map((m: any) => [m.model, num(m.calls, 0), num(m.input, 0), num(m.output, 0), num(m.cacheRead, 0), num(m.cacheWrite, 0)])} />
        </Section>
      )}
    </>
  );
}

/** At most eight colored series; the rest are summed into one neutral "other" series. */
function foldSeries(series: { key: string; values: number[] }[], otherLabel: string): Series[] {
  const shown = series.slice(0, 8).map((s) => ({ key: s.key, label: s.key, values: s.values }));
  if (series.length <= 8) return shown;
  const rest = series.slice(8);
  return [...shown, { key: 'other', label: otherLabel, values: rest[0].values.map((_, i) => rest.reduce((a, s) => a + (s.values[i] ?? 0), 0)) }];
}

function Resources({ filters }: { filters: Filters }) {
  const t = useTranslations('admin.costs');
  const { usd, num } = useMoney();
  const { provider } = useLabels();
  const tz = useTz();
  const [kind, setKind] = useState('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const q = useApi<any>(`/v1/admin/costs/resources${qs({ provider: filters.provider, connectionId: filters.connectionId, kind, q: search })}`);
  const kindLabel = (k: string) => (t.has(`kind.${k}` as any) ? t(`kind.${k}` as any) : k);
  return (
    <Section title={t('resources.title')}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{t('resources.hint')}</Typography>
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mb: 2 }}>
        <TextField size="small" fullWidth={false} label={t('lines.search')} value={search} onChange={(e) => setSearch(e.target.value)} sx={{ minWidth: 200 }} />
        <Chip label={t('all')} color={kind === '' ? 'primary' : 'default'} variant={kind === '' ? 'filled' : 'outlined'} onClick={() => setKind('')} />
        {(q.data?.kinds ?? []).map((k: any) => (
          <Chip key={k.provider + k.kind} label={`${kindLabel(k.kind)} · ${provider(k.provider)} (${k.count})`} color={kind === k.kind ? 'primary' : 'default'} variant={kind === k.kind ? 'filled' : 'outlined'} onClick={() => setKind(kind === k.kind ? '' : k.kind)} />
        ))}
      </Stack>
      {q.isLoading ? <LoadingState /> : q.error ? <ErrorState error={q.error} /> : q.data.items.length === 0 ? <EmptyState title={t('resources.empty')} /> : (
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead><TableRow>
              <TableCell>{t('col.name')}</TableCell><TableCell>{t('col.kind')}</TableCell><TableCell>{t('col.status')}</TableCell><TableCell>{t('col.createdBy')}</TableCell>
              <TableCell>{t('col.lastUsed')}</TableCell><TableCell align="right">{t('col.mtd')}</TableCell><TableCell>{t('col.usage30d')}</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {q.data.items.map((r: any) => [
                <TableRow key={r.id} hover sx={{ cursor: 'pointer' }} onClick={() => setOpen(open === r.id ? null : r.id)}>
                  <TableCell>
                    {r.url ? <ExternalLink href={r.url}>{r.name}</ExternalLink> : r.name}
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{[r.parent, r.connection].filter(Boolean).join(' · ')}</Typography>
                  </TableCell>
                  <TableCell>{kindLabel(r.kind)}<Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{provider(r.provider)}</Typography></TableCell>
                  <TableCell>{r.status ? <StatusChip tone={statusTone(r.status)} label={r.status} /> : '—'}</TableCell>
                  <TableCell>{r.createdBy ?? '—'}{r.createdAt ? <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{formatTime(r.createdAt, tz)}</Typography> : null}</TableCell>
                  <TableCell>
                    {r.lastUsedAt ? formatTime(r.lastUsedAt, tz) : t('resources.never')}
                    {r.idle !== null && r.idle >= 30 && <Typography variant="caption" color="warning.main" sx={{ display: 'block' }}>{t('resources.idle', { days: r.idle })}</Typography>}
                  </TableCell>
                  <TableCell align="right">{r.mtdCostUsd || r.mtdGrossUsd ? usd(r.mtdCostUsd) : '—'}</TableCell>
                  <TableCell>{r.usage30d.slice(0, 3).map((u: any) => <Typography key={u.metric} variant="caption" sx={{ display: 'block' }}>{t.has(`metric.${u.metric}` as any) ? t(`metric.${u.metric}` as any) : u.metric}: {num(u.value)} {u.unit}</Typography>)}</TableCell>
                </TableRow>,
                open === r.id && <TableRow key={r.id + '-d'}><TableCell colSpan={7}><Box component="pre" sx={{ m: 0, fontSize: 12, whiteSpace: 'pre-wrap' }}>{JSON.stringify({ id: r.externalId, firstSeen: r.firstSeenAt, lastSeen: r.lastSeenAt, ...r.details }, null, 2)}</Box></TableCell></TableRow>,
              ])}
            </TableBody>
          </Table>
        </Box>
      )}
    </Section>
  );
}

const ACTIVITY_KINDS = ['deployment', 'workflow_run', 'db_operation', 'claude_code', 'ai_call', 'sync', 'alert'];

function Activity({ filters }: { filters: Filters }) {
  const t = useTranslations('admin.costs');
  const { usd, num } = useMoney();
  const { provider } = useLabels();
  const tz = useTz();
  const [kind, setKind] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const q = useApi<any>(`/v1/admin/costs/activity${qs({ ...filters, kind, q: search, page })}`);
  const dur = (ms: number | null) => (ms === null || ms === undefined ? '' : ms < 1000 ? t('dur.ms', { v: ms }) : ms < 60_000 ? t('dur.s', { v: num(ms / 1000, 1) }) : t('dur.min', { v: num(ms / 60_000, 1) }));
  return (
    <Section title={t('activity.title')}>
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mb: 2 }}>
        <TextField size="small" fullWidth={false} label={t('lines.search')} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} sx={{ minWidth: 200 }} />
        <Chip label={t('all')} color={kind === '' ? 'primary' : 'default'} variant={kind === '' ? 'filled' : 'outlined'} onClick={() => { setKind(''); setPage(1); }} />
        {ACTIVITY_KINDS.map((k) => <Chip key={k} label={t(`activityKind.${k}`)} color={kind === k ? 'primary' : 'default'} variant={kind === k ? 'filled' : 'outlined'} onClick={() => { setKind(kind === k ? '' : k); setPage(1); }} />)}
      </Stack>
      {q.isLoading ? <LoadingState /> : q.error ? <ErrorState error={q.error} /> : q.data.items.length === 0 ? <EmptyState title={t('activity.empty')} /> : (
        <>
          <Stack spacing={0}>
            {q.data.items.map((a: any) => (
              <Box key={a.kind + a.id} sx={{ borderBottom: 1, borderColor: 'divider', py: 1 }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} onClick={() => setOpen(open === a.id ? null : a.id)} sx={{ cursor: 'pointer' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ width: 150, flexShrink: 0 }}>{formatTime(a.at, tz)}</Typography>
                  <Chip size="small" variant="outlined" label={t(`activityKind.${a.kind}` as any)} sx={{ flexShrink: 0 }} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>{activityTitle(a, t)}</Typography>
                    <Typography variant="caption" color="text.secondary">{[a.provider ? provider(a.provider) : null, a.connection, a.resource, a.actor].filter(Boolean).join(' · ')}</Typography>
                  </Box>
                  {a.status && <StatusChip tone={statusTone(a.status)} label={a.status} />}
                  <Typography variant="body2" sx={{ minWidth: 70, textAlign: 'right' }}>{dur(a.durationMs)}</Typography>
                  <Typography variant="body2" sx={{ minWidth: 80, textAlign: 'right', fontWeight: 600 }}>{a.costUsd !== null && a.costUsd !== undefined ? usd(a.costUsd) : ''}</Typography>
                  {a.url && <ExternalLink href={a.url}>{t('open')}</ExternalLink>}
                </Stack>
                <Collapse in={open === a.id}><Box component="pre" sx={{ m: 0, mt: 1, fontSize: 12, whiteSpace: 'pre-wrap' }}>{JSON.stringify(a.details, null, 2)}</Box></Collapse>
              </Box>
            ))}
          </Stack>
          {q.data.total > q.data.pageSize && <Pagination sx={{ mt: 2 }} page={page} count={Math.ceil(q.data.total / q.data.pageSize)} onChange={(_, p) => setPage(p)} />}
        </>
      )}
    </Section>
  );
}

function activityTitle(a: any, t: ReturnType<typeof useTranslations>) {
  if (a.kind === 'sync') return t('activity.sync', { trigger: t.has(`trigger.${a.title}` as any) ? t(`trigger.${a.title}` as any) : a.title });
  if (a.kind === 'alert') return t('activity.alert', { pct: a.title, month: a.resource ?? '' });
  if (a.kind === 'ai_call') return t('activity.aiCall', { role: a.title, model: a.details?.model ?? '', input: a.details?.inputTokens ?? 0, output: a.details?.outputTokens ?? 0 });
  return a.title;
}

const SETTING_PROVIDERS: Record<string, { key: string; required?: boolean; select?: string[] }[]> = {
  anthropic: [], neon: [{ key: 'orgId' }], vercel: [{ key: 'teamId' }],
  gcp: [{ key: 'billingTable', required: true }, { key: 'queryProject' }, { key: 'resourceProjects' }, { key: 'regions' }],
  github: [{ key: 'account', required: true }, { key: 'accountType', select: ['user', 'org'] }, { key: 'repos' }],
};

function Connections() {
  const t = useTranslations('admin.costs');
  const tz = useTz();
  const { usd } = useMoney();
  const { provider } = useLabels();
  const canManage = useHas('costs.connections.manage');
  const q = useApi<any[]>('/v1/admin/costs/connections');
  const sync = useAction<string>('post', (id) => `/v1/admin/costs/connections/${id}/sync`, ['/v1/admin/costs']);
  const test = useAction<string, any>('post', (id) => `/v1/admin/costs/connections/${id}/test`, ['/v1/admin/costs/connections']);
  const toggle = useAction<{ id: string; enabled: boolean }>('put', (b) => `/v1/admin/costs/connections/${b.id}`, ['/v1/admin/costs']);
  const remove = useAction<string>('delete', (id) => `/v1/admin/costs/connections/${id}`, ['/v1/admin/costs']);
  const [form, setForm] = useState<{ mode: 'new' | 'edit'; conn?: any } | null>(null);
  const [runsOf, setRunsOf] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<any | null>(null);
  const [testResult, setTestResult] = useState<Record<string, any>>({});
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <>
      <Section title={t('conn.title')} actions={canManage && <GlassButton onClick={() => setForm({ mode: 'new' })} data-testid="cost-connect">{t('conn.add')}</GlassButton>}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t('conn.hint')}</Typography>
        {q.data!.length === 0 && <EmptyState title={t('conn.empty')} description={t('conn.emptyBody')} />}
        <Stack spacing={1.5}>
          {q.data!.map((c) => (
            <Card key={c.id} variant="outlined" sx={{ p: 2 }} data-testid={`cost-connection-${c.provider}`}>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography sx={{ fontWeight: 700 }}>{c.name}</Typography>
                    <Chip size="small" label={provider(c.provider)} />
                    <StatusChip tone={c.enabled ? statusTone(c.status) : 'neutral'} label={c.enabled ? t(`status.${c.status}` as any) : t('status.disabled')} />
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    {Object.entries(c.account ?? {}).filter(([k]) => !['organizationId'].includes(k)).map(([k, v]) => `${t.has(`account.${k}` as any) ? t(`account.${k}` as any) : k}: ${v}`).join(' · ')}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    {c.lastSyncAt ? t('syncedAt', { time: formatTime(c.lastSyncAt, tz) }) : t('neverSynced')}
                    {c.nextSyncAt ? ` · ${t('nextSync', { time: formatTime(c.nextSyncAt, tz) })}` : ''}
                    {c.dataFrom ? ` · ${t('dataRange', { from: c.dataFrom, to: c.dataTo })}` : ''}
                    {` · ${t('every', { h: c.syncIntervalHours })}`}
                    {c.secret ? ` · ${t('secretHint', { hint: c.secret.hint || '•••' })}` : c.provider === 'gcp' ? ` · ${t('vmAccount')}` : ''}
                    {c.monthlyBudgetUsd ? ` · ${t('budget', { v: usd(c.monthlyBudgetUsd) })}` : ''}
                  </Typography>
                  {c.lastError && <Alert severity="error" sx={{ mt: 1 }}>{c.lastError}</Alert>}
                  {c.warnings?.length > 0 && <Alert severity="warning" sx={{ mt: 1 }}>{c.warnings.map((w: string) => <div key={w}>{w}</div>)}</Alert>}
                  {testResult[c.id] && <Alert severity={testResult[c.id].ok ? 'success' : 'error'} sx={{ mt: 1 }}>{testResult[c.id].ok ? t('conn.testOk') : testResult[c.id].error}</Alert>}
                </Box>
                {canManage && (
                  <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap">
                    <Button size="small" disabled={sync.isPending || c.status === 'syncing'} onClick={() => sync.mutate(c.id)}>{t('conn.syncNow')}</Button>
                    <Button size="small" disabled={test.isPending} onClick={() => test.mutate(c.id, { onSuccess: (r: any) => setTestResult((x) => ({ ...x, [c.id]: r })) })}>{t('conn.test')}</Button>
                    <Button size="small" onClick={() => setForm({ mode: 'edit', conn: c })}>{t('conn.edit')}</Button>
                    <FormControlLabel control={<Switch size="small" checked={c.enabled} onChange={(e) => toggle.mutate({ id: c.id, enabled: e.target.checked })} />} label={t('conn.enabled')} />
                    <Button size="small" color="error" onClick={() => setConfirm(c)}>{t('conn.delete')}</Button>
                  </Stack>
                )}
              </Stack>
              <Button size="small" sx={{ mt: 1 }} onClick={() => setRunsOf(runsOf === c.id ? null : c.id)}>{runsOf === c.id ? t('conn.hideRuns') : t('conn.runs')}</Button>
              {runsOf === c.id && <Runs id={c.id} />}
            </Card>
          ))}
        </Stack>
        {[sync, toggle, remove].map((a, i) => a.error && <ErrorState key={i} error={a.error} />)}
      </Section>
      {form && <ConnectionForm mode={form.mode} conn={form.conn} onClose={() => setForm(null)} />}
      <Dialog open={!!confirm} onClose={() => setConfirm(null)}>
        <DialogTitle>{t('conn.deleteTitle', { name: confirm?.name ?? '' })}</DialogTitle>
        <DialogContent><Typography>{t('conn.deleteBody')}</Typography></DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(null)}>{t('cancel')}</Button>
          <Button color="error" onClick={() => remove.mutate(confirm.id, { onSuccess: () => setConfirm(null) })}>{t('conn.delete')}</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

function Runs({ id }: { id: string }) {
  const t = useTranslations('admin.costs');
  const tz = useTz();
  const q = useApi<any[]>(`/v1/admin/costs/connections/${id}/runs`);
  if (q.isLoading) return <LoadingState rows={1} />;
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <DataTable title={t('conn.runs')} head={[t('col.time'), t('col.trigger'), t('col.status'), t('col.range'), t('col.counts'), t('col.duration')]}
      rows={q.data!.map((r) => [
        formatTime(r.startedAt, tz), t.has(`trigger.${r.trigger}` as any) ? t(`trigger.${r.trigger}` as any) : r.trigger,
        <Tooltip key="s" title={[r.error, ...(r.warnings ?? [])].filter(Boolean).join('\n')}><span><StatusChip tone={statusTone(r.status)} label={r.status} /></span></Tooltip>,
        `${r.rangeFrom} → ${r.rangeTo}`, t('counts', { c: r.costLines, u: r.usageLines, r: r.resources, a: r.activities }),
        r.durationMs !== null ? `${(r.durationMs / 1000).toFixed(1)} s` : '…',
      ])} />
  );
}

function ConnectionForm({ mode, conn, onClose }: { mode: 'new' | 'edit'; conn?: any; onClose: () => void }) {
  const t = useTranslations('admin.costs');
  const [prov, setProv] = useState<string>(conn?.provider ?? 'anthropic');
  const [name, setName] = useState<string>(conn?.name ?? '');
  const [secret, setSecret] = useState('');
  const [settings, setSettings] = useState<Record<string, string>>(conn?.settings ?? {});
  const [budget, setBudget] = useState<string>(conn?.monthlyBudgetUsd?.toString() ?? '');
  const [alertPct, setAlertPct] = useState<string>(String(conn?.alertPercent ?? 80));
  const [interval, setIntervalH] = useState<string>(String(conn?.syncIntervalHours ?? 12));
  const [backfill, setBackfill] = useState<string>(String(conn?.backfillDays ?? 30));
  const [showHelp, setShowHelp] = useState(true);
  const create = useAction<any>('post', '/v1/admin/costs/connections', ['/v1/admin/costs']);
  const update = useAction<any>('put', `/v1/admin/costs/connections/${conn?.id}`, ['/v1/admin/costs']);
  const action = mode === 'new' ? create : update;
  const fields = SETTING_PROVIDERS[prov] ?? [];
  const secretRequired = mode === 'new' && prov !== 'gcp';
  const submit = () => {
    const body: any = {
      name: name || t(`providers.${prov}` as any), settings, syncIntervalHours: Number(interval), backfillDays: Number(backfill), alertPercent: Number(alertPct),
      ...(budget === '' ? { clearBudget: true } : { monthlyBudgetUsd: Number(budget) }),
      ...(secret ? { secret } : {}),
    };
    if (mode === 'new') body.provider = prov;
    action.mutate(body, { onSuccess: onClose });
  };
  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{mode === 'new' ? t('conn.add') : t('conn.editTitle', { name: conn.name })}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {mode === 'new' && (
            <TextField select label={t('provider')} value={prov} onChange={(e) => { setProv(e.target.value); setSettings({}); }} inputProps={{ 'data-testid': 'cost-provider' }}>
              {PROVIDERS.map((p) => <MenuItem key={p} value={p}>{t(`providers.${p}`)}</MenuItem>)}
            </TextField>
          )}
          <Box>
            <Button size="small" onClick={() => setShowHelp((v) => !v)}>{showHelp ? t('conn.hideHelp') : t('conn.showHelp')}</Button>
            <Collapse in={showHelp}>
              <Alert severity="info" sx={{ mt: 1, '& ol': { pl: 2.5, my: 0.5 } }}>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>{t(`help.${prov}.title` as any)}</Typography>
                <ol>{Object.values(t.raw(`help.${prov}.steps` as any) as Record<string, string>).map((s, i) => <li key={i}><Typography variant="body2">{s}</Typography></li>)}</ol>
                <Typography variant="caption">{t(`help.${prov}.note` as any)}</Typography>
              </Alert>
            </Collapse>
          </Box>
          <TextField label={t('conn.name')} value={name} placeholder={t(`providers.${prov}` as any)} onChange={(e) => setName(e.target.value)} />
          <TextField label={t(`secretLabel.${prov}` as any)} type={prov === 'gcp' ? 'text' : 'password'} multiline={prov === 'gcp'} minRows={prov === 'gcp' ? 3 : undefined} autoComplete="new-password"
            value={secret} onChange={(e) => setSecret(e.target.value)} required={secretRequired} inputProps={{ 'data-testid': 'cost-secret' }}
            helperText={mode === 'edit' ? t('conn.keepSecret') : prov === 'gcp' ? t('conn.gcpSecret') : t('conn.secretStored')} />
          {fields.map((f) => f.select ? (
            <TextField key={f.key} select label={t(`setting.${prov}.${f.key}` as any)} value={settings[f.key] ?? f.select[0]} onChange={(e) => setSettings({ ...settings, [f.key]: e.target.value })}>
              {f.select.map((o) => <MenuItem key={o} value={o}>{t(`setting.option.${o}` as any)}</MenuItem>)}
            </TextField>
          ) : (
            <TextField key={f.key} label={t(`setting.${prov}.${f.key}` as any)} required={f.required} value={settings[f.key] ?? ''} onChange={(e) => setSettings({ ...settings, [f.key]: e.target.value })}
              helperText={t.has(`settingHelp.${prov}.${f.key}` as any) ? t(`settingHelp.${prov}.${f.key}` as any) : undefined} inputProps={{ 'data-testid': `cost-setting-${f.key}` }} />
          ))}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <TextField label={t('conn.budget')} type="number" value={budget} onChange={(e) => setBudget(e.target.value)} helperText={t('conn.budgetHelp')} sx={{ flex: 1 }} />
            <TextField label={t('conn.alertPct')} type="number" value={alertPct} onChange={(e) => setAlertPct(e.target.value)} sx={{ flex: 1 }} />
            <TextField label={t('conn.interval')} type="number" value={interval} onChange={(e) => setIntervalH(e.target.value)} helperText={t('conn.intervalHelp')} sx={{ flex: 1 }} />
            {mode === 'new' && <TextField label={t('conn.backfill')} type="number" value={backfill} onChange={(e) => setBackfill(e.target.value)} sx={{ flex: 1 }} />}
          </Stack>
          {action.error && <ErrorState error={action.error} />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('cancel')}</Button>
        <GlassButton disabled={action.isPending || (secretRequired && !secret) || fields.some((f) => f.required && !settings[f.key])} onClick={submit} data-testid="cost-save">
          {action.isPending ? t('conn.testing') : mode === 'new' ? t('conn.connect') : t('conn.save')}
        </GlassButton>
      </DialogActions>
    </Dialog>
  );
}
