import { Box, Button, FormControl, InputAdornment, InputLabel, MenuItem, Pagination, Select, Stack, TextField, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, GlassButton, FilterBar, LoadingState, PageHeader, PrStateChip, RowItem, RunStatusChip, Section, SeverityChip, StatusChip, formatTime } from '@prq/ui';
import { useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';

const SEV = ['critical', 'high', 'medium', 'low', 'info'] as const;

/** REV-01 · /quality — filters, sort and page live in the URL (shareable); STA-01 loading and STA-02 empty states. */
export function PullList() {
  const [params, setParams] = useSearchParams();
  const tz = useTz();
  const t = useTranslations('quality.list');
  const tc = useTranslations('common');
  const ts = useTranslations('status.run');
  const navigate = useNavigate();
  const get = (k: string, d = '') => params.get(k) ?? d;
  const set = (patch: Record<string, string>) => { const p = new URLSearchParams(params); Object.entries(patch).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k))); if (!('page' in patch)) p.delete('page'); setParams(p); };
  const [q, setQ] = useState(get('q'));
  useEffect(() => { const h = setTimeout(() => { if (q !== get('q')) set({ q }); }, 350); return () => clearTimeout(h); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const projects = useApi<any[]>('/v1/projects');
  const query = new URLSearchParams(Object.fromEntries(['q', 'state', 'author', 'severity', 'review', 'sort', 'dir', 'page', 'pageSize', 'tracking'].filter((k) => params.get(k)).map((k) => [k, params.get(k)!])));
  // Open pull requests by default; merged and closed ones through the state filter.
  if (!params.get('state')) query.set('state', 'open');
  if (!query.has('sort')) query.set('sort', 'created');
  if (!query.has('dir')) query.set('dir', 'desc');
  if (!query.has('pageSize')) query.set('pageSize', '10');
  if (params.get('repo')) query.set('repoId', params.get('repo')!);
  const list = useApi<any>(`/v1/pulls?${query.toString()}`);
  const filtersActive = ['q', 'repo', 'state', 'author', 'severity', 'review', 'tracking'].some((k) => params.get(k));
  return (
    <>
      <PageHeader code="REV-01" title={t('title')} subtitle={t('subtitle')}
        actions={<GlassButton component={RouterLink as any} to="/quality/new">{t('newReview')}</GlassButton>} />
      <Section title={tc('filters')}>
        <FilterBar activeMore={['severity', 'sort', 'state', 'review', 'author', 'tracking'].filter((k) => params.get(k)).length}
          main={<>
          <TextField label={t('search')} value={q} onChange={(e) => setQ(e.target.value)} InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }} />
          <FormControl size="small"><InputLabel id="f-repo">{tc('repository')}</InputLabel>
            <Select labelId="f-repo" label={tc('repository')} value={get('repo')} onChange={(e) => set({ repo: e.target.value })}><MenuItem value="">{tc('all')}</MenuItem>{(projects.data ?? []).map((p) => <MenuItem key={p.repo.id} value={p.repo.id}>{p.repo.fullName}</MenuItem>)}</Select></FormControl>
          </>}
          more={<>
          <FormControl size="small"><InputLabel id="f-sev">{t('hasFindings')}</InputLabel>
            <Select labelId="f-sev" label={t('hasFindings')} value={get('severity')} onChange={(e) => set({ severity: e.target.value })}><MenuItem value="">{t('anySeverity')}</MenuItem>{SEV.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}</Select></FormControl>
          <FormControl size="small"><InputLabel id="f-sort">{t('sort')}</InputLabel>
            <Select labelId="f-sort" label={t('sort')} value={get('sort', 'created')} onChange={(e) => set({ sort: e.target.value })}>
              <MenuItem value="updated">{t('sortUpdated')}</MenuItem><MenuItem value="created">{t('sortCreated')}</MenuItem><MenuItem value="number">{t('sortNumber')}</MenuItem><MenuItem value="findings">{t('sortFindings')}</MenuItem></Select></FormControl>
          <FormControl size="small"><InputLabel id="f-state">{t('prState')}</InputLabel>
            <Select labelId="f-state" label={t('prState')} value={get('state', 'open')} onChange={(e) => set({ state: e.target.value === 'open' ? '' : e.target.value })}><MenuItem value="open">{t('open')}</MenuItem><MenuItem value="merged">{t('merged')}</MenuItem><MenuItem value="closed">{t('closed')}</MenuItem><MenuItem value="all">{tc('all')}</MenuItem></Select></FormControl>
          <FormControl size="small"><InputLabel id="f-review">{t('review')}</InputLabel>
            <Select labelId="f-review" label={t('review')} value={get('review')} onChange={(e) => set({ review: e.target.value })}><MenuItem value="">{tc('all')}</MenuItem>{['Completed', 'Verifying', 'WaitingQuota', 'Stale'].map((v) => <MenuItem key={v} value={v}>{ts(v as any)}</MenuItem>)}<MenuItem value="none">{t('notReviewed')}</MenuItem></Select></FormControl>
          <FormControl size="small"><InputLabel id="f-author">{t('author')}</InputLabel>
            <Select labelId="f-author" label={t('author')} value={get('author')} onChange={(e) => set({ author: e.target.value })}><MenuItem value="">{tc('all')}</MenuItem>{(list.data?.authors ?? []).map((a: string) => <MenuItem key={a} value={a}>@{a}</MenuItem>)}</Select></FormControl>
          <FormControl size="small"><InputLabel id="f-tracking">{t('tracking')}</InputLabel>
            <Select labelId="f-tracking" label={t('tracking')} value={get('tracking')} onChange={(e) => set({ tracking: e.target.value })}><MenuItem value="">{t('trackingAll')}</MenuItem><MenuItem value="tracked">{t('tracked')}</MenuItem><MenuItem value="untracked">{t('untracked')}</MenuItem></Select></FormControl>
          </>}
          extra={filtersActive ? <Button onClick={() => { setQ(''); setParams({}); }}>{t('clear')}</Button> : undefined} />
      </Section>
      {list.error && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.isLoading ? <Box data-screen="STA-01"><LoadingState label={t('loading')} rows={4} /></Box> : list.data?.items.length === 0 ? (
        <Box data-screen="STA-02"><EmptyState title={filtersActive ? t('emptyFiltered') : t('empty')} description={filtersActive ? t('emptyFilteredBody') : t('emptyBody')} action={<GlassButton component={RouterLink as any} to="/projects">{t('openProjects')}</GlassButton>} /></Box>
      ) : list.data && (
        <Section title={tc('resultsCount', { count: list.data.total })}>
          {list.data.total > 0 && (
            <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'stretch', sm: 'center' }} justifyContent="space-between" spacing={1} sx={{ mb: 1 }}>
              <Pagination size="small" page={list.data.page} count={Math.max(1, Math.ceil(list.data.total / list.data.pageSize))} onChange={(_, pg) => set({ page: String(pg) })} />
              <FormControl size="small" sx={{ minWidth: 132 }}>
                <InputLabel id="pr-page-size-top">{t('pageSize')}</InputLabel>
                <Select labelId="pr-page-size-top" label={t('pageSize')} value={String(list.data.pageSize)} onChange={(e) => set({ pageSize: e.target.value })}>
                  {[10, 20, 50, 100].map((n) => <MenuItem key={n} value={String(n)}>{n}</MenuItem>)}
                </Select>
              </FormControl>
            </Stack>
          )}
          {list.data.items.map((p: any) => (
            <RowItem key={p.id} dataId={`pr-${p.number}`} onClick={() => navigate(`/quality/${p.id}`)} primary={p.kind === 'repo_scan' ? t('scanTitle') : `#${p.number} · ${p.title}`}
              secondary={<>
                <span>{p.kind === 'repo_scan' ? t('scanRow', { repo: p.repo, branch: p.headBranch }) : t('row1', { repo: p.repo, name: p.author.name ?? p.author.login, login: p.author.login, head: p.headBranch, base: p.baseBranch })}</span><br />
                <span>{t('row2', { created: formatTime(p.createdAt, tz), updated: formatTime(p.updatedAt, tz) })}</span>
              </>}
              trailing={<>
                {p.kind !== 'repo_scan' && <PrStateChip value={p.state} />}
                {!p.tracked && <StatusChip tone="neutral" label={t('untracked')} />}
                {p.review ? <RunStatusChip value={p.review.stale ? 'Stale' : p.review.status} /> : <StatusChip tone="neutral" label={t('notReviewed')} />}
                {SEV.filter((s) => p.findings[s] > 0).map((s) => <Stack key={s} direction="row" alignItems="center" spacing={0.25}><SeverityChip value={s} /><Typography variant="body2" aria-label={t('count', { count: p.findings[s] })}>×{p.findings[s]}</Typography></Stack>)}
              </>} />
          ))}
          {list.data.total > 0 && (
            <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'stretch', sm: 'center' }} justifyContent="space-between" spacing={1} sx={{ mt: 1 }}>
              <Pagination size="small" page={list.data.page} count={Math.max(1, Math.ceil(list.data.total / list.data.pageSize))} onChange={(_, pg) => set({ page: String(pg) })} />
              <FormControl size="small" sx={{ minWidth: 132 }}>
                <InputLabel id="pr-page-size-bottom">{t('pageSize')}</InputLabel>
                <Select labelId="pr-page-size-bottom" label={t('pageSize')} value={String(list.data.pageSize)} onChange={(e) => set({ pageSize: e.target.value })}>
                  {[10, 20, 50, 100].map((n) => <MenuItem key={n} value={String(n)}>{n}</MenuItem>)}
                </Select>
              </FormControl>
            </Stack>
          )}
        </Section>
      )}
    </>
  );
}
