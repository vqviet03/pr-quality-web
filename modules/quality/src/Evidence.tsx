import { Box, Button, Chip, Stack, Typography } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { CriterionChip, ErrorState, ExternalLink, LoadingState, RowItem, RunStatusChip, Section, StatusChip, formatTime, shortSha } from '@prq/ui';
import { api, useApi, useTz } from '@prq/api';
import { usePr } from './PrLayout';
import { ArtifactGrid } from './FindingDetail';

/** REV-07 · /quality/:id/evidence — per criterion and per run; shows what is missing. */
export function EvidencePage() {
  const { data: pr } = usePr();
  const tz = useTz();
  const navigate = useNavigate();
  const q = useApi<any>(`/v1/pulls/${pr.pr.id}/evidence`);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data;
  return (
    <>
      <Section title="Theo tiêu chí">
        {d.criteria.map((c: any) => (
          <RowItem key={c.code} primary={`${c.code} · ${c.text}`} secondary={c.missing ? `Thiếu bằng chứng: ${c.missing}` : c.evidence.map((e: any) => `${e.type === 'ci' ? 'CI' : 'Lượt chạy'} ${e.name} (${e.versionLabel})`).join(' · ') || 'Bằng chứng từ mã nguồn'} trailing={<CriterionChip value={c.status} />} />
        ))}
      </Section>
      <Section title={`CI trên commit ${shortSha(d.headSha)}`}>
        {d.ci.length === 0 && <Typography color="text.secondary">Chưa có check run.</Typography>}
        {d.ci.map((c: any, i: number) => <RowItem key={i} primary={c.name} secondary={c.summary} trailing={<><RunStatusChip value={c.conclusion === 'success' ? 'Passed' : c.conclusion ? 'Failed' : 'Running'} />{c.detailsUrl && <ExternalLink href={c.detailsUrl}>CI</ExternalLink>}</>} />)}
      </Section>
      {d.runs.map((r: any) => (
        <Section key={r.run.id} title={`Lượt chạy · phiên bản ${r.run.versionLabel}`} actions={<Stack direction="row" spacing={0.5}>{r.stale && <StatusChip tone="neutral" label="Phiên bản cũ" />}<RunStatusChip value={r.run.status} /><Button size="small" onClick={() => navigate(`/runs/${r.run.id}`)}>Chi tiết</Button></Stack>}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{formatTime(r.run.createdAt, tz)} · {r.run.triggeredBy}</Typography>
          <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap" sx={{ mb: 1 }}>{r.run.results.map((x: any) => <Chip key={x.scenarioId} size="small" label={`${x.name}: ${x.status}`} color={x.status === 'passed' ? 'success' : x.status === 'failed' ? 'error' : 'default'} variant="outlined" />)}</Stack>
          {r.artifacts.length === 0 ? <Typography variant="body2" color="text.secondary">Chưa có ảnh/trace cho lượt này.</Typography> : <ArtifactGrid artifacts={r.artifacts} prId={pr.pr.id} />}
        </Section>
      ))}
    </>
  );
}

/** REV-08 · /quality/:id/evidence/:artifact — image viewer; signed link is reissued on each open. */
export function ArtifactViewer() {
  const { artifact } = useParams();
  const navigate = useNavigate();
  const tz = useTz();
  const q = useApi<any>(`/v1/artifacts/${artifact}`);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const a = q.data;
  return (
    <Section title={a.name} actions={<Button onClick={() => navigate(-1)}>Quay lại</Button>}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Phiên bản {a.versionLabel} · commit {shortSha(a.commitSha)} · {formatTime(a.createdAt, tz)} · hết hạn lưu {formatTime(a.expiresAt, tz)}</Typography>
      {a.expired ? <StatusChip tone="neutral" label="Ảnh đã hết hạn lưu theo chính sách" /> : a.kind === 'screenshot'
        ? <Box component="img" src={api.url(a.url)} alt={a.name} sx={(t) => ({ maxWidth: '100%', border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, display: 'block' })} />
        : <ExternalLink href={api.url(a.url)}>Tải {a.name}</ExternalLink>}
    </Section>
  );
}
