import { Box, Pagination, Stack, TextField, Typography } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import { ErrorState, LoadingState, PageHeader, RowItem, Section, formatTime } from '@prq/ui';
import { useApi, useTz } from '@prq/api';

/** ADM-06 · /admin/audit — searchable trail of every action affecting repositories and settings. */
export function AuditPage() {
  const tz = useTz();
  const [params, setParams] = useSearchParams();
  const action = params.get('action') ?? ''; const actor = params.get('actor') ?? ''; const page = params.get('page') ?? '1';
  const q = useApi<any>(`/v1/admin/audit?page=${page}${action ? `&action=${encodeURIComponent(action)}` : ''}${actor ? `&actor=${encodeURIComponent(actor)}` : ''}`);
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); if (k !== 'page') p.delete('page'); setParams(p); };
  return (
    <>
      <PageHeader code="ADM-06" title="Nhật ký hoạt động" subtitle="Ai làm gì, lúc nào, trên repository nào — kể cả mọi thao tác ghi Git và phê duyệt." />
      <Section title="Bộ lọc">
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}><TextField label="Hành động (tiền tố, vd git.write, fix.)" value={action} onChange={(e) => set('action', e.target.value)} /><TextField label="Người thực hiện" value={actor} onChange={(e) => set('actor', e.target.value)} /></Stack>
      </Section>
      {q.error && <ErrorState error={q.error} />}
      {q.isLoading ? <LoadingState /> : q.data && (
        <Section title={`Kết quả (${q.data.total})`}>
          {q.data.items.length === 0 && <Typography color="text.secondary">Không có bản ghi.</Typography>}
          {q.data.items.map((a: any) => (
            <RowItem key={a.id} primary={`${a.action} · ${a.actorLabel}`} secondary={<><span>{formatTime(a.createdAt, tz)} · {a.targetType} {a.targetId ?? ''}{a.ip ? ` · ${a.ip}` : ''}</span><Box component="code" sx={{ display: 'block', whiteSpace: 'pre-wrap', wordBreak: 'break-all', fontSize: 12 }}>{a.details}</Box></>} />
          ))}
          {q.data.total > 50 && <Pagination page={Number(page)} count={Math.ceil(q.data.total / 50)} onChange={(_, p) => set('page', String(p))} />}
        </Section>
      )}
    </>
  );
}
