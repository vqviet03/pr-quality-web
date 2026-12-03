import { FormControl, InputLabel, MenuItem, Pagination, Select, Stack, Typography } from '@mui/material';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, GlassButton, LoadingState, PageHeader, RowItem, RunStatusChip, Section, StatusChip, formatTime, shortSha } from '@prq/ui';
import { useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';

const TYPES = ['runbox', 'trial', 'run', 'review', 'scan', 'check', 'setup'] as const;
const OUTCOMES = ['running', 'passed', 'failed', 'cancelled', 'ended'] as const;
// Links saved from the old list use run statuses (Queued, Passed…): read them as the matching outcome.
const LEGACY: Record<string, string> = { Queued: 'running', Preparing: 'running', Running: 'running', WaitingInput: 'running', WaitingDecision: 'running', Interrupted: 'running', Passed: 'passed', Failed: 'failed', Error: 'failed', Cancelled: 'cancelled' };
const outcomeOf = (value: string) => ((OUTCOMES as readonly string[]).includes(value) ? value : LEGACY[value] ?? '');
const TONE: Record<string, 'info' | 'success' | 'error' | 'neutral'> = { running: 'info', passed: 'success', failed: 'error', cancelled: 'neutral', ended: 'neutral' };

type Entry = {
  type: string; id: string; repoId: string; repo: string; prNumber?: number | null; commit?: string | null; version?: string | null;
  startedBy: string; byAgent: boolean; machine?: string | null; status: string; outcome: string; detail?: string | null;
  createdAt: string; startedAt?: string | null; endedAt?: string | null; link?: string | null;
};

/** RUN-01 · /runs — every use of the runner: people's Runbox sessions and trials, and runs started by people or agents. */
export function RunList() {
  const [params, setParams] = useSearchParams();
  const tz = useTz();
  const t = useTranslations('runs.list');
  const tc = useTranslations('common');
  const navigate = useNavigate();
  const status = outcomeOf(params.get('status') ?? ''); const repo = params.get('repo') ?? ''; const type = params.get('type') ?? ''; const page = params.get('page') ?? '1';
  const projects = useApi<any[]>('/v1/projects');
  const query = new URLSearchParams({ page });
  if (status) query.set('status', status);
  if (repo) query.set('repoId', repo);
  if (type) query.set('type', type);
  const list = useApi<{ total: number; page: number; pageSize: number; items: Entry[] }>(`/v1/runner-history?${query}`, { refetchInterval: 15_000 });
  const runbox = useApi<any[]>('/v1/runbox');
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); if (k !== 'page') p.delete('page'); setParams(p); };
  const active = (runbox.data ?? []).filter((s) => s.status !== 'Ended');
  const machine = (m?: string | null) => (m ? m.replace(/^cloud-run:/, 'Cloud Run · ') : t('noMachine'));
  return (
    <>
      <PageHeader code="RUN-01" title={t('title')} subtitle={t('subtitle')} actions={<><GlassButton component={RouterLink as any} to="/runs/new">{t('choose')}</GlassButton><GlassButton arrow={false} component={RouterLink as any} to="/activity/runner-pools">{t('pools')}</GlassButton></>} />
      {active.length > 0 && (
        <Section title={t('mySessions')}>
          {active.map((s) => <RowItem key={s.id} onClick={() => navigate(`/runs/${s.id}/preview?tab=test`)} primary={`${s.code}${s.prNumber ? ` · PR #${s.prNumber}` : ''}${s.solutionLabel ? t('solution', { label: s.solutionLabel }) : ''}`} secondary={t('sessionMeta', { version: s.workspaceVersion, minutes: Math.ceil(s.remainingSeconds / 60) })} trailing={<RunStatusChip value={s.status} />} />)}
        </Section>
      )}
      <Section title={tc('filters')}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} useFlexGap flexWrap="wrap">
          <FormControl size="small" sx={{ minWidth: 200 }}><InputLabel id="r-type">{t('type')}</InputLabel>
            <Select labelId="r-type" label={t('type')} value={type} onChange={(e) => set('type', e.target.value)} data-testid="runs-type">
              <MenuItem value="">{tc('all')}</MenuItem>{TYPES.map((k) => <MenuItem key={k} value={k}>{t(`types.${k}`)}</MenuItem>)}
            </Select></FormControl>
          <FormControl size="small" sx={{ minWidth: 220 }}><InputLabel id="r-repo">{tc('repository')}</InputLabel><Select labelId="r-repo" label={tc('repository')} value={repo} onChange={(e) => set('repo', e.target.value)}><MenuItem value="">{tc('all')}</MenuItem>{(projects.data ?? []).map((p) => <MenuItem key={p.repo.id} value={p.repo.id}>{p.repo.fullName}</MenuItem>)}</Select></FormControl>
          <FormControl size="small" sx={{ minWidth: 200 }}><InputLabel id="r-st">{t('outcome')}</InputLabel>
            <Select labelId="r-st" label={t('outcome')} value={status} onChange={(e) => set('status', e.target.value)}>
              <MenuItem value="">{tc('all')}</MenuItem>{OUTCOMES.map((k) => <MenuItem key={k} value={k}>{t(`outcomes.${k}`)}</MenuItem>)}
            </Select></FormControl>
        </Stack>
      </Section>
      {list.error && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.isLoading ? <LoadingState /> : list.data?.items.length === 0 ? <EmptyState title={t('empty')} /> : list.data && (
        <Section title={tc('resultsCount', { count: list.data.total })}>
          {list.data.items.map((r) => (
            <RowItem key={`${r.type}-${r.id}`} dataId={`${r.type}-${r.id}`}
              onClick={r.link ? () => navigate(r.link!) : undefined}
              primary={t('row', { type: t(`types.${r.type}` as any), repo: r.repo, pr: r.prNumber ? ` · #${r.prNumber}` : '', version: r.version ? ` · ${r.version}` : r.commit ? ` · ${shortSha(r.commit)}` : '' })}
              secondary={<>
                {t('meta', { by: r.byAgent && t.has(`agents.${r.type}` as any) ? t(`agents.${r.type}` as any) : r.startedBy, machine: machine(r.machine), start: formatTime(r.startedAt ?? r.createdAt, tz), end: r.endedAt ? t('until', { time: formatTime(r.endedAt, tz) }) : t('running') })}
                {r.outcome === 'failed' && r.detail && <Typography component="span" variant="body2" color="error" sx={{ display: 'block', overflowWrap: 'anywhere' }}>{r.detail}</Typography>}
                {!r.link && (r.type === 'runbox' || r.type === 'trial') && <Typography component="span" variant="caption" color="text.secondary" sx={{ display: 'block' }}>{t('notYours')}</Typography>}
              </>}
              trailing={<StatusChip tone={TONE[r.outcome] ?? 'neutral'} label={t(`outcomes.${r.outcome}` as any)} data-outcome={r.outcome} />} />
          ))}
          {list.data.total > list.data.pageSize && <Pagination page={list.data.page} count={Math.ceil(list.data.total / list.data.pageSize)} onChange={(_, p) => set('page', String(p))} />}
        </Section>
      )}
    </>
  );
}
