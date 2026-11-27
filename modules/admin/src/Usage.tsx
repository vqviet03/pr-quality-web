import { Box, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { ErrorState, GlassButton, LoadingState, PageHeader, Section, StatusChip, formatTime } from '@prq/ui';
import { useAction, useApi, useTz } from '@prq/api';

const KIND: Record<string, string> = { ai_tokens: 'Token AI', ai_cost_usd: 'Ngân sách AI (USD)', runner_seconds: 'Giây runner', map_index: 'Lượt lập chỉ mục bản đồ' };

/** ADM-04 · /admin/usage — monthly usage, cost by model/repo, quotas and recent agent runs (model, prompt, cost). */
export function UsagePage() {
  const tz = useTz();
  const q = useApi<any>('/v1/admin/usage');
  const save = useAction<any[]>('put', '/v1/admin/quotas', ['/v1/admin/usage']);
  const [quotas, setQuotas] = useState<any[]>([]);
  useEffect(() => { if (q.data) setQuotas(q.data.quotas.map((x: any) => ({ kind: x.kind, limit: x.limit, repoId: x.repoId, repo: x.repo, used: x.used }))); }, [q.data]);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data;
  const max = Math.max(0.0001, ...d.daily.map((x: any) => x.tokens));
  return (
    <>
      <PageHeader code="ADM-04" title="Sử dụng và ngân sách" subtitle={`Từ ${formatTime(d.from, tz)} đến nay`} />
      <Section title="Tổng">
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">{d.totals.map((t: any) => <StatusChip key={t.kind} tone="info" label={`${KIND[t.kind] ?? t.kind}: ${Number(t.quantity).toLocaleString('vi-VN')} · $${Number(t.costUsd).toFixed(4)}`} />)}</Stack>
        <Box role="img" aria-label="Token theo ngày" sx={{ display: 'flex', alignItems: 'flex-end', gap: 0.5, height: 90, mt: 2 }}>
          {d.daily.map((x: any) => <Box key={x.day} title={`${x.day.slice(0, 10)}: ${x.tokens} token`} sx={(t) => ({ flex: 1, maxWidth: 28, height: `${Math.max(4, (x.tokens / max) * 90)}px`, bgcolor: t.palette.prq.primaryInk, borderRadius: '4px 4px 0 0' })} />)}
        </Box>
      </Section>
      <Section title="Hạn mức">
        {quotas.map((x, i) => (
          <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} sx={{ mb: 1 }}>
            <Typography sx={{ flex: 1 }}>{KIND[x.kind] ?? x.kind}{x.repo ? ` · ${x.repo}` : ' · toàn tổ chức'}</Typography>
            <Typography variant="body2" color={x.used >= x.limit ? 'error.main' : 'text.secondary'}>đã dùng {Number(x.used).toLocaleString('vi-VN')}</Typography>
            <TextField label="Giới hạn tháng" type="number" value={x.limit} onChange={(e) => setQuotas(quotas.map((y, k) => (k === i ? { ...y, limit: Number(e.target.value) } : y)))} sx={{ maxWidth: 180 }} />
          </Stack>
        ))}
        <GlassButton onClick={() => save.mutate(quotas.map(({ kind, limit, repoId }) => ({ kind, limit, repoId })))}>Lưu hạn mức</GlassButton>
        {save.error && <ErrorState error={save.error} />}
      </Section>
      <Section title="Theo model">
        <Box sx={{ overflowX: 'auto' }}><Table size="small"><TableHead><TableRow><TableCell>Provider</TableCell><TableCell>Model</TableCell><TableCell align="right">Lượt</TableCell><TableCell align="right">Token</TableCell><TableCell align="right">USD</TableCell></TableRow></TableHead>
          <TableBody>{d.byModel.map((m: any, i: number) => <TableRow key={i}><TableCell>{m.provider}</TableCell><TableCell>{m.model}</TableCell><TableCell align="right">{m.calls}</TableCell><TableCell align="right">{Number(m.tokens).toLocaleString('vi-VN')}</TableCell><TableCell align="right">{Number(m.costUsd).toFixed(4)}</TableCell></TableRow>)}</TableBody></Table></Box>
      </Section>
      <Section title="Lượt agent gần đây">
        <Box sx={{ overflowX: 'auto' }}><Table size="small"><TableHead><TableRow><TableCell>Thời điểm</TableCell><TableCell>Vai trò</TableCell><TableCell>Provider · model</TableCell><TableCell>Prompt</TableCell><TableCell align="right">Token in/out</TableCell><TableCell>Trạng thái</TableCell></TableRow></TableHead>
          <TableBody>{d.agentRuns.map((r: any) => <TableRow key={r.id}><TableCell>{formatTime(r.createdAt, tz)}</TableCell><TableCell>{r.role}</TableCell><TableCell>{r.providerName} · {r.model}{r.fallbackFrom ? ` (fallback từ ${r.fallbackFrom})` : ''}</TableCell><TableCell>{r.promptVersion}</TableCell><TableCell align="right">{r.inputTokens}/{r.outputTokens}</TableCell><TableCell>{r.status}{r.error ? ` · ${r.error}` : ''}</TableCell></TableRow>)}</TableBody></Table></Box>
      </Section>
    </>
  );
}
