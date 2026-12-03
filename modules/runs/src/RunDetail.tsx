import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { AgentTrace, ErrorState, GlassButton, KeyValue, LoadingState, LogView, PageHeader, RunStatusChip, Section, StatusChip, formatTime, shortSha } from '@prq/ui';
import { api, useAction, useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';

const running = (s?: string) => s === 'Queued' || s === 'Preparing' || s === 'Running';

/** RUN-03 · /runs/:id (+ STA-03 interrupted) */
export function RunDetail() {
  const { id } = useParams();
  const tz = useTz();
  const navigate = useNavigate();
  const t = useTranslations('runs.detail');
  const ts = useTranslations('status.run');
  const q = useApi<any>(`/v1/runs/${id}`, { refetchInterval: q => running((q.state.data as any)?.run?.status) ? 2000 : false });
  const retry = useAction<any, any>('post', `/v1/runs/${id}/retry`, ['/v1/runs']);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <><PageHeader code="RUN-03" title={t('title')} /><ErrorState error={q.error} /></>;
  const { run, artifacts, job } = q.data;
  return (
    <>
      <PageHeader code="RUN-03" title={t('heading', { repo: run.repo, pr: run.prNumber ? ` #${run.prNumber}` : '' })} subtitle={t('subtitle', { version: run.versionLabel, sha: shortSha(run.headSha) })}
        meta={<RunStatusChip value={run.status} />}
        actions={<><GlassButton component={RouterLink as any} to={`/runs/${id}/logs`}>{t('viewLogs')}</GlassButton>{run.prId && <GlassButton arrow={false} component={RouterLink as any} to={`/quality/${run.prId}/evidence`}>{t('prEvidence')}</GlassButton>}</>} />
      {run.status === 'Interrupted' && (
        <Alert severity="warning" sx={{ mb: 2, borderRadius: 1 }} data-screen="STA-03" action={<Button color="inherit" disabled={retry.isPending} onClick={() => retry.mutate({}, { onSuccess: (r) => navigate(`/runs/${r.id}`) })}>{t('rerun')}</Button>}>
          {t('interrupted', { error: run.error ?? t('runnerLost') })}{job && job.status !== 'Failed' ? t('autoRetry', { attempt: job.attempt, max: job.maxAttempts }) : t('noRetry')}
        </Alert>
      )}
      <Section title={t('info')}>
        <KeyValue items={[[t('trigger'), run.triggeredBy], [t('created'), formatTime(run.createdAt, tz)], [t('startEnd'), `${formatTime(run.startedAt, tz)} → ${formatTime(run.endedAt, tz)}`], [t('runner'), run.runnerId ?? '—'], [t('job'), job ? `${t('jobValue', { status: ts.has(job.status as any) ? ts(job.status as any) : job.status, attempt: job.attempt, max: job.maxAttempts })}${job.waitReason ? ` · ${job.waitReason}` : ''}` : '—']]} />
      </Section>
      <AgentTrace subject={`run:${id}`} pendingRole={running(run.status) ? 'runner' : undefined} />
      <Section title={t('results')}>
        {run.results.length === 0 && <Typography color="text.secondary">{running(run.status) ? t('running') : t('noResults')}</Typography>}
        {run.results.map((r: any) => (
          <Box key={r.scenarioId} sx={(t) => ({ border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, p: 1.5, mb: 1 })}>
            <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap"><Typography variant="subtitle1">{r.name}</Typography><StatusChip tone="neutral" label={r.kind} /><RunStatusChip value={r.status} /><Typography variant="caption" color="text.secondary">{r.durationMs} ms</Typography></Stack>
            {r.steps.map((s: any, i: number) => <Typography key={i} variant="body2" sx={{ color: s.status === 'passed' ? 'success.main' : 'error.main' }}>{s.status === 'passed' ? '✓' : '✗'} {s.name}{s.error ? ` — ${s.error}` : ''}</Typography>)}
          </Box>
        ))}
      </Section>
      <Section title={t('artifacts')}>
        {artifacts.length === 0 ? <Typography color="text.secondary">{t('noArtifacts')}</Typography> : (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fill, minmax(260px, 1fr))' }, gap: 1.5 }}>
            {artifacts.map((a: any) => (
              <Box key={a.id} sx={{ minWidth: 0 }}>
                {a.kind === 'screenshot' && a.url && <Box component="img" src={api.url(a.url)} alt={a.name} loading="lazy" sx={(t) => ({ width: '100%', border: `1px solid ${t.palette.prq.line}`, borderRadius: 1 })} />}
                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{a.name}</Typography>
                {a.url && <Button size="small" href={api.url(a.url)} target="_blank">{a.kind === 'trace' ? t('trace') : t('open')}</Button>}
              </Box>
            ))}
          </Box>
        )}
      </Section>
    </>
  );
}

/** RUN-04 · /runs/:id/logs — Browser, stdout, stderr and HTTP separated; jump to errors, warnings, leftover debug logs. */
export function RunLogs() {
  const { id } = useParams();
  const t = useTranslations('runs.detail');
  const q = useApi<any>(`/v1/runs/${id}/logs`);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <>
      <PageHeader code="RUN-04" title={t('logs')} subtitle={t('version', { version: q.data.versionLabel })} actions={<GlassButton component={RouterLink as any} to={`/runs/${id}`}>{t('back')}</GlassButton>} />
      <AgentTrace subject={`run:${id}`} defaultOpen />
      <Section><LogView lines={q.data.lines.map((l: any) => ({ ...l, version: q.data.versionLabel }))} height={560} /></Section>
    </>
  );
}
