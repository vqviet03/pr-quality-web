import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { ErrorState, GlassButton, KeyValue, LoadingState, LogView, PageHeader, RunStatusChip, Section, StatusChip, formatTime, shortSha } from '@prq/ui';
import { api, useAction, useApi, useTz } from '@prq/api';

const running = (s?: string) => s === 'Queued' || s === 'Preparing' || s === 'Running';

/** RUN-03 · /runs/:id (+ STA-03 interrupted) */
export function RunDetail() {
  const { id } = useParams();
  const tz = useTz();
  const navigate = useNavigate();
  const q = useApi<any>(`/v1/runs/${id}`, { refetchInterval: (s) => (running(s.state.data?.run.status) || s.state.data?.run.status === 'Interrupted' ? 2500 : false) });
  const retry = useAction<any, any>('post', `/v1/runs/${id}/retry`, ['/v1/runs']);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <><PageHeader code="RUN-03" title="Chi tiết lượt chạy" /><ErrorState error={q.error} /></>;
  const { run, artifacts, job } = q.data;
  return (
    <>
      <PageHeader code="RUN-03" title={`Lượt chạy · ${run.repo}${run.prNumber ? ` #${run.prNumber}` : ''}`} subtitle={`Phiên bản ${run.versionLabel} · commit ${shortSha(run.headSha)}`}
        meta={<RunStatusChip value={run.status} />}
        actions={<><GlassButton component={RouterLink as any} to={`/runs/${id}/logs`}>Xem log</GlassButton>{run.prId && <GlassButton arrow={false} component={RouterLink as any} to={`/quality/${run.prId}/evidence`}>Bằng chứng của PR</GlassButton>}</>} />
      {run.status === 'Interrupted' && (
        <Alert severity="warning" sx={{ mb: 2, borderRadius: 1 }} data-screen="STA-03" action={<Button color="inherit" disabled={retry.isPending} onClick={() => retry.mutate({}, { onSuccess: (r) => navigate(`/runs/${r.id}`) })}>Chạy lại</Button>}>
          Kiểm chứng bị gián đoạn: {run.error ?? 'runner mất kết nối'}. {job && job.status !== 'Failed' ? `Hệ thống tự thử lại (lần ${job.attempt}/${job.maxAttempts}); kết quả đã có được giữ nguyên.` : 'Đã hết lượt thử lại tự động.'}
        </Alert>
      )}
      <Section title="Thông tin">
        <KeyValue items={[['Kích hoạt', run.triggeredBy], ['Tạo lúc', formatTime(run.createdAt, tz)], ['Bắt đầu / kết thúc', `${formatTime(run.startedAt, tz)} → ${formatTime(run.endedAt, tz)}`], ['Runner', run.runnerId ?? '—'], ['Job', job ? `${job.status} · lần ${job.attempt}/${job.maxAttempts}${job.waitReason ? ` · ${job.waitReason}` : ''}` : '—']]} />
      </Section>
      <Section title="Kết quả theo kịch bản">
        {run.results.length === 0 && <Typography color="text.secondary">{running(run.status) ? 'Đang chạy…' : 'Chưa có kết quả.'}</Typography>}
        {run.results.map((r: any) => (
          <Box key={r.scenarioId} sx={(t) => ({ border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, p: 1.5, mb: 1 })}>
            <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap"><Typography variant="subtitle1">{r.name}</Typography><StatusChip tone="neutral" label={r.kind} /><RunStatusChip value={r.status} /><Typography variant="caption" color="text.secondary">{r.durationMs} ms</Typography></Stack>
            {r.steps.map((s: any, i: number) => <Typography key={i} variant="body2" sx={{ color: s.status === 'passed' ? 'success.main' : 'error.main' }}>{s.status === 'passed' ? '✓' : '✗'} {s.name}{s.error ? ` — ${s.error}` : ''}</Typography>)}
          </Box>
        ))}
      </Section>
      <Section title="Ảnh, trace và tệp">
        {artifacts.length === 0 ? <Typography color="text.secondary">Chưa có bằng chứng.</Typography> : (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fill, minmax(260px, 1fr))' }, gap: 1.5 }}>
            {artifacts.map((a: any) => (
              <Box key={a.id} sx={{ minWidth: 0 }}>
                {a.kind === 'screenshot' && a.url && <Box component="img" src={api.url(a.url)} alt={a.name} loading="lazy" sx={(t) => ({ width: '100%', border: `1px solid ${t.palette.prq.line}`, borderRadius: 1 })} />}
                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{a.name}</Typography>
                {a.url && <Button size="small" href={api.url(a.url)} target="_blank">{a.kind === 'trace' ? 'Tải trace' : 'Mở'}</Button>}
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
  const q = useApi<any>(`/v1/runs/${id}/logs`, { refetchInterval: 3000 });
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <>
      <PageHeader code="RUN-04" title="Log thực thi" subtitle={`Phiên bản ${q.data.versionLabel}`} actions={<GlassButton component={RouterLink as any} to={`/runs/${id}`}>Về lượt chạy</GlassButton>} />
      <Section><LogView lines={q.data.lines.map((l: any) => ({ ...l, version: q.data.versionLabel }))} height={560} /></Section>
    </>
  );
}
