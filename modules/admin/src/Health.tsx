import { Button, Stack, Typography } from '@mui/material';
import { ErrorState, KeyValue, LoadingState, PageHeader, RowItem, RunStatusChip, Section, StatusChip, formatTime } from '@prq/ui';
import { useTranslations } from '@prq/i18n';
import { useAction, useApi, useTz } from '@prq/api';
import { RunnerVmSection } from './RunnerVm';
import { ErrorLookup } from './ErrorLookup';
import { AiQuality } from './AiQuality';

/** ADM-07 · /admin/health — modules, queue, AI, Runbox, Git integrations, storage; retry failed jobs. */
export function HealthPage() {
  const t = useTranslations('admin.health');
  const tz = useTz();
  const q = useApi<any>('/v1/admin/health', { refetchInterval: 30_000 });
  const jobs = useApi<any[]>('/v1/admin/jobs?status=Failed');
  const retry = useAction<string>('post', (id) => `/v1/admin/jobs/${id}/retry`, ['/v1/admin/jobs', '/v1/admin/health']);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data;
  return (
    <>
      <PageHeader code="ADM-07" title={t('title')} subtitle={t('subtitle')} />
      <ErrorLookup />
      <AiQuality />
      <Section title={t('modules')}><Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">{d.modules.map((m: any) => <StatusChip key={m.module} tone={m.ok ? 'success' : 'error'} label={m.module} />)}</Stack></Section>
      <Section title={t('queue')}><KeyValue items={[[t('queued'), d.queue.queued], [t('running'), d.queue.running], [t('failed24'), d.queue.failed24h], [t('retries24'), d.queue.retries24h], [t('oldest'), t('seconds', { count: Math.round(d.queue.oldestSeconds) })]]} /></Section>
      <Section title={t('aiRunbox')}><KeyValue items={[[t('aiCalls'), d.ai.calls24h], [t('aiErrors'), d.ai.failed24h], [t('aiP95'), `${d.ai.p95Ms} ms`], [t('runboxActive'), d.runbox.active], [t('runsActive'), d.runbox.runs], [t('artifacts'), t('artifactsValue', { count: d.artifacts.count, mb: (d.artifacts.bytes / 1024 / 1024).toFixed(2) })]]} /></Section>
      <RunnerVmSection />
      <Section title={t('git')}>
        {d.gitServers.map((s: any) => <RowItem key={s.name} primary={s.name} secondary={`${t('probed', { time: formatTime(s.lastProbeAt, tz) })}${s.lastProbeError ? t('probeError', { error: s.lastProbeError }) : ''}`} trailing={<StatusChip tone={s.lastProbeError ? 'error' : s.enabled ? 'success' : 'neutral'} label={s.lastProbeError ? t('error') : s.enabled ? t('active') : t('off')} />} />)}
      </Section>
      <Section title={t('failedJobs')}>
        {(jobs.data ?? []).length === 0 && <Typography color="text.secondary">{t('noFailed')}</Typography>}
        {(jobs.data ?? []).map((j) => <RowItem key={j.id} primary={t('jobLine', { kind: j.kind, attempt: j.attempt, max: j.maxAttempts })} secondary={`${formatTime(j.updatedAt, tz)} · ${j.error ?? ''}`} trailing={<><RunStatusChip value="Error" /><Button size="small" onClick={() => retry.mutate(j.id)}>{t('retry')}</Button></>} />)}
        {retry.error && <ErrorState error={retry.error} />}
      </Section>
    </>
  );
}
