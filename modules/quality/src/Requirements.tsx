import { Box, Chip, Link, Stack, Typography } from '@mui/material';
import { CriterionChip, EmptyState, ErrorState, LoadingState, Section, StatusChip, shortSha } from '@prq/ui';
import { useApi } from '@prq/api';
import { usePr } from './PrLayout';

/** REV-04 · /quality/:id/requirements — requirements, author claims and system evidence kept separate. */
export function RequirementsPage() {
  const { data: d } = usePr();
  const q = useApi<any>(`/v1/pulls/${d.pr.id}/requirements`, { refetchInterval: 5000 });
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  if (!q.data.run) return <EmptyState title="Chưa trích yêu cầu" description="PR chưa có lượt review." />;
  const reqs = q.data.items.filter((i: any) => i.kind === 'requirement');
  const claims = q.data.items.filter((i: any) => i.kind === 'author_claim');
  const base = d.repo.webUrl;
  return (
    <>
      <Section title="Yêu cầu và tiêu chí nghiệm thu" actions={<Chip size="small" label={`commit ${shortSha(q.data.run.headSha)} · mô tả v${q.data.descriptionVersion}`} />}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{q.data.summary}</Typography>
        {reqs.map((r: any) => (
          <Box key={r.id} data-code={r.code} sx={(t) => ({ border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, p: 1.5, mb: 1 })}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} justifyContent="space-between" alignItems={{ sm: 'center' }}>
              <Typography variant="subtitle1">{r.code} · {r.text}</Typography>
              <Stack direction="row" spacing={0.5}>{r.reused && <StatusChip tone="info" label="Tái sử dụng bằng chứng" />}<CriterionChip value={r.status} /></Stack>
            </Stack>
            {r.rationale && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{r.rationale}</Typography>}
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 0.5 }}>
              {r.evidence.map((e: any, i: number) => <Chip key={i} size="small" variant="outlined" label={`${e.type === 'ci' ? 'CI' : e.type === 'run' ? 'Lượt chạy' : 'Mã nguồn'} · ${e.name} · ${e.status} · ${e.versionLabel ?? ''}`} component={e.url ? 'a' : 'div'} href={e.url} clickable={Boolean(e.url)} />)}
              {r.sources.map((s: any, i: number) => <Link key={`s${i}`} href={`${base}/blob/${s.sha ?? q.data.run.headSha}/${s.path}#L${s.line}`} target="_blank" rel="noopener" sx={{ fontFamily: 'monospace', fontSize: 13 }}>{s.path}:{s.line}</Link>)}
              {r.evidence.length === 0 && r.status !== 'needs_clarification' && <Typography variant="caption" color="text.secondary">Chưa có bằng chứng.</Typography>}
            </Stack>
          </Box>
        ))}
      </Section>
      <Section title="Tuyên bố của tác giả" actions={<StatusChip tone="neutral" label="Không phải bằng chứng hệ thống" />}>
        {claims.length === 0 ? <Typography color="text.secondary">Không có.</Typography> : claims.map((c: any) => <Typography key={c.id} sx={{ mb: 0.5 }}>• {c.text}</Typography>)}
      </Section>
      {q.data.testGuide && <Section title="Hướng dẫn test của tác giả"><Typography sx={{ whiteSpace: 'pre-wrap' }}>{q.data.testGuide}</Typography></Section>}
      {q.data.plan?.length > 0 && (
        <Section title="Kế hoạch kiểm chứng">
          {q.data.plan.map((p: any) => <Typography key={p.code} variant="body2" sx={{ mb: 0.5 }}>{p.code}: {p.scenarioIds.length > 0 ? `${p.scenarioIds.length} kịch bản đã cấu hình` : p.note}</Typography>)}
        </Section>
      )}
    </>
  );
}
