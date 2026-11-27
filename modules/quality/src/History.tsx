import { Typography } from '@mui/material';
import { ErrorState, LoadingState, RowItem, RunStatusChip, Section, StatusChip, formatTime, shortSha } from '@prq/ui';
import { useApi, useTz } from '@prq/api';
import { usePr } from './PrLayout';

/** REV-09 · /quality/:id/history — review runs, PR revisions and trigger decisions with skip reasons. */
export function HistoryPage() {
  const { data: pr } = usePr();
  const tz = useTz();
  const q = useApi<any>(`/v1/pulls/${pr.pr.id}/history`, { refetchInterval: 5000 });
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const kind: Record<string, string> = { opened: 'Mở PR', commit: 'Commit mới', description: 'Sửa mô tả' };
  return (
    <>
      <Section title="Lượt review">
        {q.data.runs.map((r: any) => (
          <RowItem key={r.id} primary={`${formatTime(r.createdAt, tz)} · ${r.trigger} · ${r.actor}`} secondary={`commit ${shortSha(r.headSha)} · mô tả v${r.descVersion}${r.statusDetail ? ` · ${r.statusDetail}` : ''}${r.reusedFromRunId ? ' · tái sử dụng bằng chứng' : ''}`}
            trailing={<RunStatusChip value={r.stale && r.status !== 'Stale' ? 'Stale' : r.status} />} />
        ))}
        {q.data.runs.length === 0 && <Typography color="text.secondary">Chưa có lượt review.</Typography>}
      </Section>
      <Section title="Phiên bản PR">
        {q.data.revisions.map((r: any) => <RowItem key={r.id} primary={kind[r.kind] ?? r.kind} secondary={`${formatTime(r.createdAt, tz)} · commit ${shortSha(r.headSha)} · mô tả v${r.descVersion}`} trailing={<StatusChip tone={r.headSha === pr.pr.headSha && r.descVersion === pr.pr.descVersion ? 'success' : 'neutral'} label={r.headSha === pr.pr.headSha && r.descVersion === pr.pr.descVersion ? 'Hiện hành' : 'Cũ'} />} />)}
      </Section>
      <Section title="Kích hoạt và lý do bỏ qua">
        {q.data.triggers.map((t: any) => <RowItem key={t.id} primary={`${t.event} · ${t.actor}`} secondary={`${formatTime(t.createdAt, tz)} · ${t.reason ?? ''}`} trailing={<RunStatusChip value={t.outcome} />} />)}
      </Section>
    </>
  );
}
