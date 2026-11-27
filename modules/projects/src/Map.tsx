import { Alert, Box, Chip, Link, Stack, Tab, Tabs, Typography } from '@mui/material';
import ArrowForward from '@mui/icons-material/ArrowForward';
import { useParams, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, GlassButton, LoadingState, PageHeader, RunStatusChip, Section, StatusChip, formatTime, shortSha } from '@prq/ui';
import { useAction, useApi, useTz } from '@prq/api';
import { RepoTabs } from './common';

interface Src { path: string; line: number; endLine?: number }
interface Step { label: string; source?: Src | null; needsVerification: boolean }
interface Item { title: string; description: string; sources: Src[]; needsVerification: boolean; steps: Step[]; reanalyzed: boolean }
interface Sec { kind: string; title: string; summary: string; items: Item[] }

function SourceLink({ base, s }: { base: string; s: Src }) {
  return <Link href={`${base}${s.path}#L${s.line}`} target="_blank" rel="noopener" sx={{ fontFamily: 'monospace', fontSize: 13 }}>{s.path}:{s.line}</Link>;
}

/** Step diagram for multi-step flows: boxes + arrows, wrapping on narrow screens. */
function FlowDiagram({ steps, base }: { steps: Step[]; base: string }) {
  return (
    <Box role="list" aria-label="Sơ đồ luồng" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'stretch', gap: 1, mt: 1 }}>
      {steps.map((s, i) => (
        <Box key={i} role="listitem" sx={{ display: 'flex', alignItems: 'center', gap: 1, maxWidth: '100%' }}>
          <Box sx={(t) => ({ border: `1px ${s.needsVerification ? 'dashed' : 'solid'} ${s.needsVerification ? t.palette.warning.main : t.palette.prq.line}`, borderRadius: 1, px: 1.25, py: 0.75, bgcolor: 'background.paper', maxWidth: 280 })}>
            <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{i + 1}. {s.label}</Typography>
            {s.source && <SourceLink base={base} s={s.source} />}
            {s.needsVerification && <Typography variant="caption" color="warning.main" display="block">Cần xác minh</Typography>}
          </Box>
          {i < steps.length - 1 && <ArrowForward fontSize="small" color="action" aria-hidden />}
        </Box>
      ))}
    </Box>
  );
}

/** GIT-06 · /projects/:id/map — structure and flows by commit, with sources; current map stays visible while a new one indexes. */
export function MapPage() {
  const { id } = useParams();
  const tz = useTz();
  const [params, setParams] = useSearchParams();
  const tab = params.get('section') ?? 'structure';
  const detail = useApi<any>(`/v1/projects/${id}`);
  const map = useApi<any>(`/v1/projects/${id}/map`, { refetchInterval: (q) => (q.state.data?.pending && q.state.data.pending.status !== 'Failed' ? 3000 : false) });
  const refresh = useAction<{ branch?: string }>('post', `/v1/projects/${id}/map/refresh`, [`/v1/projects/${id}/map`]);
  if (map.isLoading || detail.isLoading) return <LoadingState />;
  if (map.error) return <><PageHeader code="GIT-06" title="Bản đồ dự án" /><ErrorState error={map.error} /></>;
  const { current, pending, history } = map.data;
  const sections: Sec[] = current?.content?.sections ?? [];
  const active = sections.find((s) => s.kind === tab) ?? sections[0];
  const base = current?.links.fileBase ?? '';
  return (
    <>
      <PageHeader code="GIT-06" title="Bản đồ dự án" subtitle={detail.data.repo.fullName}
        meta={current && <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap"><Chip size="small" label={`Nhánh ${current.branch}`} /><Chip size="small" label={`Commit ${shortSha(current.commitSha)}`} component="a" href={current.links.commit} clickable target="_blank" /><Chip size="small" label={`Cập nhật ${formatTime(current.completedAt, tz)}`} /><StatusChip tone="success" label="Đã lập chỉ mục" /></Stack>}
        actions={<GlassButton onClick={() => refresh.mutate({})} disabled={refresh.isPending || pending?.status === 'Indexing'}>Phân tích commit mới nhất</GlassButton>} />
      <RepoTabs id={id!} canConfigure={detail.data.repo.actions.includes('configure')} />
      {pending && pending.status !== 'Failed' && <Alert severity="info" sx={{ mb: 2, borderRadius: 1 }} data-testid="map-pending">Đang phân tích commit {shortSha(pending.commitSha)} ({pending.status === 'Queued' ? 'đang chờ' : 'đang lập chỉ mục'}). Bản hiện hành vẫn hiển thị cho đến khi bản mới hoàn tất.</Alert>}
      {pending?.status === 'Failed' && <ErrorState error={{ code: 'map_failed', message: `Lập chỉ mục commit ${shortSha(pending.commitSha)} lỗi: ${pending.error ?? 'không rõ'}. Bản hiện hành vẫn dùng được.` }} onRetry={() => refresh.mutate({})} />}
      {refresh.error && <ErrorState error={refresh.error} />}
      {!current ? <EmptyState title="Chưa có bản đồ" description="Bấm “Phân tích commit mới nhất” để agent phân tích cấu trúc và luồng của repository." /> : (
        <>
          <Tabs value={active?.kind ?? false} onChange={(_, v) => setParams({ section: v })} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2 }}>
            {sections.map((s) => <Tab key={s.kind} value={s.kind} label={`${s.title} (${s.items.length})`} />)}
          </Tabs>
          {active && (
            <Section title={active.title} actions={<Typography variant="body2" color="text.secondary">{active.summary}</Typography>}>
              {active.items.map((it, i) => (
                <Box key={i} sx={(t) => ({ border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, p: 1.5, mb: 1 })}>
                  <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                    <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere' }}>{it.title}</Typography>
                    {it.needsVerification && <StatusChip tone="warn" label="Cần xác minh" />}
                    {it.reanalyzed && current.changedPaths?.length > 0 && <StatusChip tone="info" label="Phân tích lại" />}
                  </Stack>
                  <Typography variant="body2" color="text.secondary">{it.description}</Typography>
                  <Stack direction="row" spacing={1.5} useFlexGap flexWrap="wrap" sx={{ mt: 0.5 }}>{it.sources.map((s, k) => <SourceLink key={k} base={base} s={s} />)}</Stack>
                  {it.steps.length > 1 && <FlowDiagram steps={it.steps} base={base} />}
                </Box>
              ))}
            </Section>
          )}
          {current.content.entryPoints?.length > 0 && (
            <Section title="Điểm vào">{current.content.entryPoints.map((e: string, i: number) => <Typography key={i} variant="body2" sx={{ fontFamily: 'monospace' }}>{e}</Typography>)}</Section>
          )}
        </>
      )}
      <Section title="Lịch sử lập chỉ mục">
        {history.map((h: any) => <Stack key={h.id} direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}><RunStatusChip value={h.status === 'Ready' ? 'Completed' : h.status === 'Indexing' ? 'Running' : h.status === 'Failed' ? 'Error' : 'Queued'} /><Typography variant="body2">{shortSha(h.commitSha)} · {formatTime(h.createdAt, tz)}</Typography></Stack>)}
      </Section>
    </>
  );
}
