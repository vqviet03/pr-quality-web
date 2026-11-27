import { Button, Stack, Typography } from '@mui/material';
import { ErrorState, KeyValue, LoadingState, PageHeader, RowItem, RunStatusChip, Section, StatusChip, formatTime } from '@prq/ui';
import { useAction, useApi, useTz } from '@prq/api';

/** ADM-07 · /admin/health — modules, queue, AI, Runbox, Git integrations, storage; retry failed jobs. */
export function HealthPage() {
  const tz = useTz();
  const q = useApi<any>('/v1/admin/health', { refetchInterval: 10_000 });
  const jobs = useApi<any[]>('/v1/admin/jobs?status=Failed');
  const retry = useAction<string>('post', (id) => `/v1/admin/jobs/${id}/retry`, ['/v1/admin/jobs', '/v1/admin/health']);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data;
  return (
    <>
      <PageHeader code="ADM-07" title="Tình trạng hệ thống" subtitle="Khi AI hoặc runner gián đoạn, dashboard và báo cáo đã lưu vẫn truy cập được; job giữ trạng thái và tự thử lại." />
      <Section title="Cơ sở dữ liệu theo module"><Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">{d.modules.map((m: any) => <StatusChip key={m.module} tone={m.ok ? 'success' : 'error'} label={m.module} />)}</Stack></Section>
      <Section title="Hàng đợi"><KeyValue items={[['Đang chờ', d.queue.queued], ['Đang chạy', d.queue.running], ['Thất bại 24h', d.queue.failed24h], ['Retry 24h', d.queue.retries24h], ['Tuổi job chờ lâu nhất', `${Math.round(d.queue.oldestSeconds)} giây`]]} /></Section>
      <Section title="AI và Runbox"><KeyValue items={[['Lượt AI 24h', d.ai.calls24h], ['Lỗi AI 24h', d.ai.failed24h], ['Độ trễ AI p95', `${d.ai.p95Ms} ms`], ['Runbox đang mở', d.runbox.active], ['Lượt chạy đang chạy', d.runbox.runs], ['Artifact', `${d.artifacts.count} tệp · ${(d.artifacts.bytes / 1024 / 1024).toFixed(2)} MB`]]} /></Section>
      <Section title="Tích hợp Git">
        {d.gitServers.map((s: any) => <RowItem key={s.name} primary={s.name} secondary={`kiểm tra ${formatTime(s.lastProbeAt, tz)}${s.lastProbeError ? ` · lỗi: ${s.lastProbeError}` : ''}`} trailing={<StatusChip tone={s.lastProbeError ? 'error' : s.enabled ? 'success' : 'neutral'} label={s.lastProbeError ? 'Lỗi' : s.enabled ? 'Hoạt động' : 'Tắt'} />} />)}
      </Section>
      <Section title="Job thất bại">
        {(jobs.data ?? []).length === 0 && <Typography color="text.secondary">Không có job thất bại.</Typography>}
        {(jobs.data ?? []).map((j) => <RowItem key={j.id} primary={`${j.kind} · lần ${j.attempt}/${j.maxAttempts}`} secondary={`${formatTime(j.updatedAt, tz)} · ${j.error ?? ''}`} trailing={<><RunStatusChip value="Error" /><Button size="small" onClick={() => retry.mutate(j.id)}>Thử lại</Button></>} />)}
        {retry.error && <ErrorState error={retry.error} />}
      </Section>
    </>
  );
}
