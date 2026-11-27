import { Typography } from '@mui/material';
import { ErrorState, KeyValue, LoadingState, PageHeader, RowItem, Section, StatusChip, formatTime } from '@prq/ui';
import { useApi, useTz } from '@prq/api';

/** RUN-06 · /activity/runner-pools — operators see capacity, active work and queue age. */
export function RunnerPools() {
  const tz = useTz();
  const q = useApi<any>('/v1/activity/runner-pools', { refetchInterval: 10_000 });
  return (
    <>
      <PageHeader code="RUN-06" title="Cụm runner server" subtitle="Runner tạm thời, quyền tối thiểu, mạng giới hạn. Local agent và runner doanh nghiệp dùng cùng hợp đồng thực thi runner/v1." />
      {q.error && <ErrorState error={q.error} />}
      {q.isLoading ? <LoadingState /> : q.data && (
        <>
          <Section title="Hàng đợi">
            <KeyValue items={[['Lượt chạy đang chạy', q.data.activeRuns], ['Phiên Runbox đang mở', q.data.activeSessions], ['Job đang chờ', q.data.queued], ['Tuổi job chờ lâu nhất', `${Math.round(q.data.oldestQueuedSeconds)} giây`]]} />
          </Section>
          <Section title="Cụm runner">
            {q.data.pools.map((p: any) => <RowItem key={p.id} primary={`${p.name} · ${p.kind}`} secondary={`${p.region} · sức chứa ${p.capacity} · ${p.contractVersion} · tín hiệu ${formatTime(p.lastHeartbeat, tz)}`} trailing={<StatusChip tone={p.status === 'online' ? 'success' : 'neutral'} label={p.status === 'online' ? 'Trực tuyến' : 'Chưa kết nối'} />} />)}
            <Typography variant="caption" color="text.secondary">Runner giải phóng khi chờ CI hoặc chờ duyệt (job chuyển sang trạng thái chờ, nhả lease).</Typography>
          </Section>
        </>
      )}
    </>
  );
}
