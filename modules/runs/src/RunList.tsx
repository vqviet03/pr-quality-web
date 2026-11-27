import { FormControl, InputLabel, MenuItem, Pagination, Select, Stack } from '@mui/material';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, GlassButton, LoadingState, PageHeader, RowItem, RunStatusChip, Section, formatTime, shortSha } from '@prq/ui';
import { useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';

/** RUN-01 · /runs */
export function RunList() {
  const [params, setParams] = useSearchParams();
  const tz = useTz();
  const t = useTranslations('runs.list');
  const tc = useTranslations('common');
  const ts = useTranslations('status.run');
  const navigate = useNavigate();
  const status = params.get('status') ?? ''; const repo = params.get('repo') ?? ''; const page = params.get('page') ?? '1';
  const projects = useApi<any[]>('/v1/projects');
  const list = useApi<any>(`/v1/runs?page=${page}${status ? `&status=${status}` : ''}${repo ? `&repoId=${repo}` : ''}`, { refetchInterval: 5000 });
  const runbox = useApi<any[]>('/v1/runbox');
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); if (k !== 'page') p.delete('page'); setParams(p); };
  const active = (runbox.data ?? []).filter((s) => s.status !== 'Ended');
  return (
    <>
      <PageHeader code="RUN-01" title={t('title')} subtitle={t('subtitle')} actions={<><GlassButton component={RouterLink as any} to="/runs/new">{t('choose')}</GlassButton><GlassButton arrow={false} component={RouterLink as any} to="/activity/runner-pools">{t('pools')}</GlassButton></>} />
      {active.length > 0 && (
        <Section title={t('mySessions')}>
          {active.map((s) => <RowItem key={s.id} onClick={() => navigate(`/runs/${s.id}/preview?tab=test`)} primary={`${s.code} · PR #${s.prNumber}${s.solutionLabel ? t('solution', { label: s.solutionLabel }) : ''}`} secondary={t('sessionMeta', { version: s.workspaceVersion, minutes: Math.ceil(s.remainingSeconds / 60) })} trailing={<RunStatusChip value={s.status} />} />)}
        </Section>
      )}
      <Section title={tc('filters')}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
          <FormControl size="small" sx={{ minWidth: 220 }}><InputLabel id="r-repo">{tc('repository')}</InputLabel><Select labelId="r-repo" label={tc('repository')} value={repo} onChange={(e) => set('repo', e.target.value)}><MenuItem value="">{tc('all')}</MenuItem>{(projects.data ?? []).map((p) => <MenuItem key={p.repo.id} value={p.repo.id}>{p.repo.fullName}</MenuItem>)}</Select></FormControl>
          <FormControl size="small" sx={{ minWidth: 200 }}><InputLabel id="r-st">{tc('status')}</InputLabel><Select labelId="r-st" label={tc('status')} value={status} onChange={(e) => set('status', e.target.value)}><MenuItem value="">{tc('all')}</MenuItem>{['Queued', 'Running', 'Passed', 'Failed', 'Interrupted', 'Cancelled'].map((s) => <MenuItem key={s} value={s}>{ts(s as any)}</MenuItem>)}</Select></FormControl>
        </Stack>
      </Section>
      {list.error && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.isLoading ? <LoadingState /> : list.data?.items.length === 0 ? <EmptyState title={t('empty')} /> : list.data && (
        <Section title={tc('resultsCount', { count: list.data.total })}>
          {list.data.items.map((r: any) => (
            <RowItem key={r.id} onClick={() => navigate(`/runs/${r.id}`)} primary={t('row', { repo: r.repo, pr: r.prNumber ? ` · #${r.prNumber}` : '', version: r.versionLabel })}
              secondary={`${t('rowMeta', { by: r.triggeredBy, sha: shortSha(r.headSha), time: formatTime(r.createdAt, tz) })}${r.results.length ? t('passedCount', { passed: r.results.filter((x: any) => x.status === 'passed').length, total: r.results.length }) : ''}`} trailing={<RunStatusChip value={r.status} />} />
          ))}
          {list.data.total > list.data.pageSize && <Pagination page={list.data.page} count={Math.ceil(list.data.total / list.data.pageSize)} onChange={(_, p) => set('page', String(p))} />}
        </Section>
      )}
    </>
  );
}
