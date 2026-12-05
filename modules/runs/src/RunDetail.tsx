import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { AgentTrace, ErrorState, GlassButton, KeyValue, LoadingState, LogView, PageHeader, RunStatusChip, Section, StatusChip, VisualEvidenceDetails, VmTerminal, formatTime, shortSha, terminalFromRunLogs } from '@prq/ui';
import { api, useAction, useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { TrialInputs } from './runbox/TrialInputs';
import { RetryDecisionCard } from './runbox/RetryDecisionCard';

const running = (s?: string) => s === 'Queued' || s === 'Preparing' || s === 'Running';

/** RUN-03 · /runs/:id (+ STA-03 interrupted) */
export function RunDetail() {
  const { id } = useParams();
  const tz = useTz();
  const navigate = useNavigate();
  const t = useTranslations('runs.detail');
  const ts = useTranslations('status.run');
  const q = useApi<any>(`/v1/runs/${id}`, { refetchInterval: q => { const status = (q.state.data as any)?.run?.status; return running(status) || status === 'WaitingInput' || status === 'WaitingDecision' ? 2000 : false; } });
  const [confirmPersonal, setConfirmPersonal] = useState(false);
  const retry = useAction<{ dataMode?: 'mock' | 'configured'; confirm?: boolean }, any>('post', `/v1/runs/${id}/retry`, ['/v1/runs']);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <><PageHeader code="RUN-03" title={t('title')} /><ErrorState error={q.error} /></>;
  const { run, artifacts, job, dataModes, mocks } = q.data;
  const waiting = run.status === 'WaitingInput';
  const deciding = run.status === 'WaitingDecision';
  const rerun = (dataMode: 'mock' | 'configured') => retry.mutate({ dataMode, confirm: dataMode === 'configured' }, {
    onSuccess: result => { setConfirmPersonal(false); navigate(`/runs/${result.id}`); },
  });
  return (
    <>
      <PageHeader code="RUN-03" title={t('heading', { repo: run.repo, pr: run.prNumber ? ` #${run.prNumber}` : '' })} subtitle={t('subtitle', { version: run.versionLabel, sha: shortSha(run.headSha) })}
        meta={<RunStatusChip value={run.status} />}
        actions={<>
          {dataModes?.configured && !running(run.status) && !waiting && <GlassButton arrow={false} onClick={() => { retry.reset(); setConfirmPersonal(true); }}>{t('personal')}</GlassButton>}
          {dataModes?.mock && (waiting || ['Passed', 'Failed', 'Error', 'Cancelled'].includes(run.status)) && <GlassButton arrow={false} disabled={retry.isPending} onClick={() => rerun('mock')}>{t('useMock')}</GlassButton>}
          <GlassButton component={RouterLink as any} to={`/runs/${id}/logs`}>{t('viewLogs')}</GlassButton>{run.prId && <GlassButton arrow={false} component={RouterLink as any} to={`/quality/${run.prId}/evidence`}>{t('prEvidence')}</GlassButton>}</>} />
      {run.status === 'Interrupted' && (
        <Alert severity="warning" sx={{ mb: 2, borderRadius: 1 }} data-screen="STA-03" action={<Button color="inherit" disabled={retry.isPending} onClick={() => run.privateRun ? setConfirmPersonal(true) : rerun('mock')}>{t('rerun')}</Button>}>
          {t('interrupted', { error: run.error ?? t('runnerLost') })}{job && job.status !== 'Failed' ? t('autoRetry', { attempt: job.attempt, max: job.maxAttempts }) : t('noRetry')}
        </Alert>
      )}
      <Dialog open={confirmPersonal} onClose={() => !retry.isPending && setConfirmPersonal(false)}>
        <DialogTitle>{t('personal')}</DialogTitle>
        <DialogContent><Typography>{t('personalConfirm', { sha: shortSha(run.headSha) })}</Typography>
          {retry.error && <ErrorState error={retry.error} />}
        </DialogContent>
        <DialogActions>
          <Button disabled={retry.isPending} onClick={() => setConfirmPersonal(false)}>{t('cancel')}</Button>
          <Button disabled={retry.isPending} onClick={() => rerun('configured')}>{t('confirm')}</Button>
        </DialogActions>
      </Dialog>
      {retry.error && !confirmPersonal && <ErrorState error={retry.error} />}
      {run.privateRun && <Alert severity="info" sx={{ mb: 2 }}>{t('privateRun')}</Alert>}
      {waiting && run.inputs?.length > 0 &&
        <TrialInputs key={`${id}:${run.inputs.map((field: { name: string }) => field.name).join(',')}:${run.inputWaitSince ?? ''}`} id={id!} fields={run.inputs} run />}
      {deciding && run.decision && <RetryDecisionCard key={run.decision.since} id={id!} decision={run.decision} run onChosen={() => q.refetch()} />}
      {!waiting && !deciding && run.error && run.status !== 'Interrupted' && <Alert severity="error" sx={{ mb: 2 }}>{run.error}</Alert>}
      <Section title={t('info')}>
        <KeyValue items={[[t('trigger'), run.triggeredBy], [t('created'), formatTime(run.createdAt, tz)], [t('startEnd'), `${formatTime(run.startedAt, tz)} → ${formatTime(run.endedAt, tz)}`], [t('runner'), run.runnerId ?? '—'], [t('job'), job ? `${t('jobValue', { status: ts.has(job.status as any) ? ts(job.status as any) : job.status, attempt: job.attempt, max: job.maxAttempts })}${job.waitReason ? ` · ${job.waitReason}` : ''}` : '—']]} />
      </Section>
      <AgentTrace subject={`run:${id}`} pendingRole={running(run.status) ? 'runner' : undefined} />
      <RunTerminal id={id!} live={running(run.status)} />
      <Section title={t('results')} busy={running(run.status)}>
        {run.results.length === 0 && !running(run.status) && <Typography color="text.secondary">{t('noResults')}</Typography>}
        {run.results.map((r: any) => (
          <Box key={r.scenarioId} sx={(t) => ({ border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, p: 1.5, mb: 1 })}>
            <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap"><Typography variant="subtitle1">{r.name}</Typography><StatusChip tone="neutral" label={r.kind} /><RunStatusChip value={r.status} /><Typography variant="caption" color="text.secondary">{r.durationMs} ms</Typography></Stack>
            {r.visual && <VisualEvidenceDetails visual={r.visual} />}
            {r.steps.map((s: any, i: number) => <Typography key={i} variant="body2" sx={{ color: s.status === 'passed' ? 'success.main' : 'error.main' }}>{s.status === 'passed' ? '✓' : '✗'} {s.name}{s.error ? ` — ${s.error}` : ''}</Typography>)}
          </Box>
        ))}
      </Section>
      {mocks?.length > 0 && <Section title={t('mocks')}>
        {mocks.map((mock: { id: string; name: string; method: string; path: string; description?: string; body: string }) =>
          <Box component="details" key={mock.id} sx={{ mb: 1 }}>
            <Typography component="summary" sx={{ cursor: 'pointer', overflowWrap: 'anywhere' }}>{mock.method} {mock.path} · {mock.name}</Typography>
            {mock.description && <Typography variant="body2" color="text.secondary">{mock.description}</Typography>}
            <Box component="pre" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxHeight: 280, overflow: 'auto' }}>{mock.body}</Box>
          </Box>)}
      </Section>}
      <Section title={t('artifacts')}>
        {artifacts.length === 0 ? <Typography color="text.secondary">{t('noArtifacts')}</Typography> : (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fill, minmax(260px, 1fr))' }, gap: 1.5 }}>
            {artifacts.map((a: any) => (
              <Box key={a.id} sx={{ minWidth: 0 }}>
                {a.kind === 'screenshot' && a.url && <Box component="img" src={api.url(a.url)} alt={a.name} loading="lazy" sx={(t) => ({ width: '100%', border: `1px solid ${t.palette.prq.line}`, borderRadius: 1 })} />}
                {a.kind === 'screenshot' && <VisualEvidenceDetails visual={a.visual} legacy />}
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

/** What ran in the run's VM, as a terminal: refreshed every 2 s while the run is going. Shown once anything ran. */
function RunTerminal({ id, live }: { id: string; live: boolean }) {
  const t = useTranslations('ui.terminal');
  const tz = useTz();
  // The first read takes what is there; later reads ask only for lines after the last one, so a long run is not sent again.
  const [rows, setRows] = useState<any[]>([]);
  const last = useRef(0);
  useEffect(() => { setRows([]); last.current = 0; }, [id]);
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const read = async () => {
      if (!document.hidden) {
        try {
          let batch: any[];
          do {
            const data = await api.get<any>(`/v1/runs/${id}/logs?after=${last.current}`);
            if (stop) return;
            batch = data.lines ?? [];
            if (batch.length) { last.current = batch[batch.length - 1].id; setRows((prev) => [...prev, ...batch]); }
          } while (batch.length === 2000);
        } catch { /* Try again on the next tick. */ }
      }
      if (!stop && live) timer = setTimeout(read, 2000);
    };
    void read();
    return () => { stop = true; if (timer) clearTimeout(timer); };
  }, [id, live]);
  const lines = useMemo(() => terminalFromRunLogs(rows), [rows]);
  if (!lines.length) return null;
  return <Section title={t('tab')}><VmTerminal lines={lines} live={live} timeZone={tz} height={480} /></Section>;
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
