import { FormControlLabel, Stack, Switch, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { ErrorState, GlassButton, LoadingState, PageHeader, Section, StatusChip } from '@prq/ui';
import { useAction, useApi } from '@prq/api';

/** ADM-05 · /admin/artifacts — evidence retention (TTL per kind) and storage growth. */
export function ArtifactsPolicy() {
  const q = useApi<any>('/v1/admin/retention');
  const save = useAction<any[]>('put', '/v1/admin/retention', ['/v1/admin/retention']);
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => { if (q.data) setItems(q.data.policies.map((p: any) => ({ artifactKind: p.artifactKind, ttlDays: p.ttlDays, storeForPassedRuns: p.storeForPassedRuns }))); }, [q.data]);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <>
      <PageHeader code="ADM-05" title="Chính sách lưu bằng chứng" subtitle="Ảnh, trace, log và phản hồi HTTP hết hạn theo TTL; link tải luôn có hạn và kiểm tra lại quyền." />
      <Section title="Dung lượng hiện tại">
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">{q.data.stats.map((s: any) => <StatusChip key={s.kind} tone="info" label={`${s.kind}: ${s.count} tệp · ${(s.bytes / 1024 / 1024).toFixed(2)} MB · đã xóa ${s.expired}`} />)}</Stack>
      </Section>
      <Section title="Thời hạn lưu">
        {items.map((p, i) => (
          <Stack key={p.artifactKind} direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} sx={{ mb: 1 }}>
            <Typography sx={{ minWidth: 120 }}>{p.artifactKind}</Typography>
            <TextField label="Số ngày" type="number" value={p.ttlDays} onChange={(e) => setItems(items.map((x, k) => (k === i ? { ...x, ttlDays: Number(e.target.value) } : x)))} sx={{ maxWidth: 140 }} />
            <FormControlLabel control={<Switch checked={p.storeForPassedRuns} onChange={(e) => setItems(items.map((x, k) => (k === i ? { ...x, storeForPassedRuns: e.target.checked } : x)))} />} label="Lưu cả lượt đạt" />
          </Stack>
        ))}
        <GlassButton onClick={() => save.mutate(items)} disabled={save.isPending}>Lưu chính sách</GlassButton>
        {save.error && <ErrorState error={save.error} />}
      </Section>
    </>
  );
}
