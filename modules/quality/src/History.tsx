import { Typography } from '@mui/material';
import { ErrorState, LoadingState, RowItem, RunStatusChip, Section, StatusChip, formatTime, shortSha } from '@prq/ui';
import { useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { usePr } from './PrLayout';

/** REV-09 · /quality/:id/history — review runs, PR revisions and trigger decisions with skip reasons. */
export function HistoryPage() {
  const { data: pr } = usePr();
  const tz = useTz();
  const t = useTranslations('quality.history');
  const q = useApi<any>(`/v1/pulls/${pr.pr.id}/history`, { refetchInterval: 5000 });
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <>
      <Section title={t('runs')}>
        {q.data.runs.map((r: any) => (
          <RowItem key={r.id} primary={`${formatTime(r.createdAt, tz)} · ${r.trigger} · ${r.actor}`} secondary={`${t('runMeta', { sha: shortSha(r.headSha), version: r.descVersion })}${r.statusDetail ? ` · ${r.statusDetail}` : ''}${r.reusedFromRunId ? t('reused') : ''}`}
            trailing={<RunStatusChip value={r.stale && r.status !== 'Stale' ? 'Stale' : r.status} />} />
        ))}
        {q.data.runs.length === 0 && <Typography color="text.secondary">{t('noRuns')}</Typography>}
      </Section>
      <Section title={t('revisions')}>
        {q.data.revisions.map((r: any) => <RowItem key={r.id} primary={t.has(`kind.${r.kind}` as any) ? t(`kind.${r.kind}` as any) : r.kind} secondary={`${formatTime(r.createdAt, tz)} · ${t('runMeta', { sha: shortSha(r.headSha), version: r.descVersion })}`} trailing={<StatusChip tone={r.headSha === pr.pr.headSha && r.descVersion === pr.pr.descVersion ? 'success' : 'neutral'} label={r.headSha === pr.pr.headSha && r.descVersion === pr.pr.descVersion ? t('current') : t('old')} />} />)}
      </Section>
      <Section title={t('triggers')}>
        {q.data.triggers.map((t: any) => <RowItem key={t.id} primary={`${t.event} · ${t.actor}`} secondary={`${formatTime(t.createdAt, tz)} · ${t.reason ?? ''}`} trailing={<RunStatusChip value={t.outcome} />} />)}
      </Section>
    </>
  );
}
