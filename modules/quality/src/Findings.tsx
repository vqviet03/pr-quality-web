import { FormControl, InputLabel, MenuItem, Select, Stack } from '@mui/material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState, RowItem, Section, SeverityChip, StatusChip, VerificationChip, formatTime, shortSha } from '@prq/ui';
import { useApi, useTz } from '@prq/api';
import { usePr } from './PrLayout';

/** REV-05 · /quality/:id/findings — severity and verification are separate attributes (color + label + icon). */
export function FindingsPage() {
  const { data: d } = usePr();
  const tz = useTz();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const sev = params.get('severity') ?? '';
  const q = useApi<any>(`/v1/pulls/${d.pr.id}/findings${sev ? `?severity=${sev}` : ''}`);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <Section title="Phát hiện theo tiêu chí" actions={
      <FormControl size="small" sx={{ minWidth: 180 }}><InputLabel id="fs">Mức độ</InputLabel>
        <Select labelId="fs" label="Mức độ" value={sev} onChange={(e) => setParams(e.target.value ? { severity: e.target.value } : {})}><MenuItem value="">Tất cả</MenuItem>{['critical', 'high', 'medium', 'low', 'info'].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}</Select></FormControl>}>
      {q.data.items.length === 0 ? <EmptyState title="Không có phát hiện" description="Lượt review không ghi nhận phát hiện ở mức này." /> : q.data.items.map((f: any) => (
        <RowItem key={f.id} dataId={f.code} onClick={() => navigate(`/quality/${d.pr.id}/findings/${f.id}`)} primary={`${f.code} · ${f.title}`}
          secondary={`${f.filePath ?? 'không gắn file'}${f.line ? `:${f.line}` : ''} · commit ${shortSha(f.commitSha)} · ${formatTime(f.createdAt, tz)}`}
          trailing={<Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap"><SeverityChip value={f.severity} /><VerificationChip value={f.verification} />
            {f.stale && <StatusChip tone="neutral" label="Lỗi thời" />}{f.status !== 'open' && <StatusChip tone="info" label={f.status === 'fixing' ? 'Đang sửa' : f.status === 'resolved' ? 'Đã xử lý' : 'Bỏ qua'} />}</Stack>} />
      ))}
    </Section>
  );
}
