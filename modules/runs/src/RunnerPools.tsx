import { Typography } from '@mui/material';
import { ErrorState, KeyValue, LoadingState, PageHeader, RowItem, Section, StatusChip, formatTime } from '@prq/ui';
import { useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';

/** RUN-06 · /activity/runner-pools — operators see capacity, active work and queue age. */
export function RunnerPools() {
  const tz = useTz();
  const t = useTranslations('runs.pools');
  const q = useApi<any>('/v1/activity/runner-pools', { refetchInterval: 10_000 });
  return (
    <>
      <PageHeader code="RUN-06" title={t('title')} subtitle={t('subtitle')} />
      {q.error && <ErrorState error={q.error} />}
      {q.isLoading ? <LoadingState /> : q.data && (
        <>
          <Section title={t('queue')}>
            <KeyValue items={[[t('activeRuns'), q.data.activeRuns], [t('activeSessions'), q.data.activeSessions], [t('queued'), q.data.queued], [t('oldest'), t('seconds', { count: Math.round(q.data.oldestQueuedSeconds) })]]} />
          </Section>
          <Section title={t('pools')}>
            {q.data.pools.map((p: any) => <RowItem key={p.id} primary={`${p.name} · ${p.kind}`} secondary={t('poolMeta', { region: p.region, capacity: p.capacity, contract: p.contractVersion, time: formatTime(p.lastHeartbeat, tz) })} trailing={<StatusChip tone={p.status === 'online' ? 'success' : 'neutral'} label={p.status === 'online' ? t('online') : t('notConnected')} />} />)}
            <Typography variant="caption" color="text.secondary">{t('release')}</Typography>
          </Section>
        </>
      )}
    </>
  );
}
