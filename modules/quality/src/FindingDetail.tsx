import { Alert, Box, Button, Chip, Link, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CriterionChip, DiffView, EmptyState, ErrorState, ExternalLink, GlassButton, KeyValue, LoadingState, LogView, RunStatusChip, Section, SeverityChip, StatusChip, VerificationChip, formatTime, shortSha } from '@prq/ui';
import { api, ApiError, useAction, useApi, useTz } from '@prq/api';
import { usePr } from './PrLayout';

const TABS = [['overview', 'Tổng quan'], ['code', 'Code & diff'], ['evidence', 'Bằng chứng'], ['solutions', 'Giải pháp'], ['agent', 'Agent'], ['publish', 'Ghi Git']] as const;

/** REV-06 · /quality/:id/findings/:finding?tab= */
export function FindingDetail() {
  const { finding } = useParams();
  const { data: pr } = usePr();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab')! : 'overview';
  const q = useApi<any>(`/v1/findings/${finding}`);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data; const f = d.finding;
  return (
    <Box data-screen="REV-06">
      <Section>
        <Typography variant="h2" component="h2">{f.code} · {f.title}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>PR #{pr.pr.number} · {f.filePath ?? '—'}{f.line ? `:${f.line}` : ''} · commit {shortSha(f.commitSha)}</Typography>
        <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap"><SeverityChip value={f.severity} /><VerificationChip value={f.verification} />{f.stale && <StatusChip tone="neutral" label={`Lỗi thời · PR đã ở ${shortSha(pr.pr.headSha)}`} />}</Stack>
      </Section>
      <Tabs value={tab} onChange={(_, v) => setParams({ tab: v })} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2 }} aria-label="Chi tiết phát hiện">
        {TABS.map(([k, l]) => <Tab key={k} value={k} label={l} />)}
      </Tabs>
      {tab === 'overview' && <OverviewTab d={d} />}
      {tab === 'code' && <CodeTab d={d} />}
      {tab === 'evidence' && <EvidenceTab d={d} />}
      {tab === 'solutions' && <SolutionsTab d={d} />}
      {tab === 'agent' && <AgentTab d={d} />}
      {tab === 'publish' && <PublishTab d={d} />}
    </Box>
  );
}

function OverviewTab({ d }: { d: any }) {
  const tz = useTz();
  const f = d.finding;
  return (
    <Section title="Tổng quan">
      <KeyValue items={[
        ['Hiện tượng', f.summary], ['Điều kiện xảy ra', d.condition ?? '—'], ['Tác động', d.impact ?? '—'],
        ['Mức độ', <SeverityChip key="s" value={f.severity} />], ['Kiểm chứng', <VerificationChip key="v" value={f.verification} />],
        ['Thời điểm', formatTime(f.createdAt, tz)],
        ['Tiêu chí liên quan', d.requirement ? <Stack key="r" direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap"><span>{d.requirement.code} · {d.requirement.text}</span><CriterionChip value={d.requirement.status} /></Stack> : '—'],
        ['Bình luận trên Git', <ExternalLink key="g" href={f.gitCommentUrl}>{f.gitCommentUrl ? 'Mở bình luận inline' : 'Chưa đăng'}</ExternalLink>],
      ]} />
    </Section>
  );
}

function CodeTab({ d }: { d: any }) {
  if (!d.code) return <EmptyState title="Phát hiện không gắn với file" />;
  return (
    <Section title="Code & diff">
      <DiffView path={d.code.path} language={d.code.language} lines={d.code.diff} highlightLine={d.code.line} webUrl={d.code.webUrl} beforeLabel={`Trước · ${shortSha(d.code.baseSha)}`} afterLabel={`Sau · ${shortSha(d.code.headSha)}`} />
    </Section>
  );
}

export function ArtifactGrid({ artifacts, prId }: { artifacts: any[]; prId: string }) {
  const navigate = useNavigate();
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fill, minmax(240px, 1fr))' }, gap: 1.5, alignItems: 'start' }}>
      {artifacts.map((a) => (
        <Box key={a.id} sx={(t) => ({ border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, p: 1, minWidth: 0 })}>
          {a.kind === 'screenshot' && a.url && <Box component="img" src={api.url(a.url)} alt={a.name} loading="lazy" onClick={() => navigate(`/quality/${prId}/evidence/${a.id}`)} sx={{ width: '100%', borderRadius: 1, cursor: 'zoom-in', display: 'block' }} />}
          <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.5, overflowWrap: 'anywhere' }}>{a.name}</Typography>
          <Typography variant="caption" color="text.secondary">{a.kind} · phiên bản {a.versionLabel} · {Math.round(a.size / 1024)} KB</Typography>
          <Box>{a.expired ? <StatusChip tone="neutral" label="Đã hết hạn lưu" /> : a.kind === 'screenshot' ? <Link component={RouterLink} to={`/quality/${prId}/evidence/${a.id}`}>Xem ảnh</Link> : <Link href={api.url(a.url)} target="_blank" rel="noopener">{a.kind === 'trace' ? 'Tải trace' : 'Mở'}</Link>}</Box>
        </Box>
      ))}
    </Box>
  );
}

function EvidenceTab({ d }: { d: any }) {
  const { data: pr } = usePr();
  const hasAny = d.evidence.length > 0 || d.artifacts.length > 0 || d.logs.length > 0;
  return (
    <>
      {!hasAny && <EmptyState title="Chưa có bằng chứng" description="Phát hiện này chưa có ảnh, trace, CI hay log. Chạy kiểm chứng để thu thập bằng chứng." />}
      {d.evidence.length > 0 && (
        <Section title="Nguồn bằng chứng">
          {d.evidence.map((e: any, i: number) => (
            <Stack key={i} direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap" sx={{ mb: 0.75 }}>
              <Chip size="small" label={e.type === 'ci' ? 'CI' : e.type === 'run' ? 'Lượt chạy' : 'Mã nguồn'} />
              <Typography variant="body2">{e.name}</Typography><RunStatusChip value={e.status === 'observed' ? 'Completed' : e.status} />
              <Typography variant="caption" color="text.secondary">phiên bản {e.versionLabel}</Typography>
              {e.runId && <Link component={RouterLink} to={`/runs/${e.runId}`}>Xem lượt chạy</Link>}{e.url && <ExternalLink href={e.url}>Mở CI</ExternalLink>}
            </Stack>
          ))}
        </Section>
      )}
      {d.artifacts.length > 0 && <Section title="Ảnh, trace và phản hồi HTTP"><ArtifactGrid artifacts={d.artifacts} prId={pr.pr.id} /></Section>}
      {d.logs.length > 0 && <Section title="Log theo lượt chạy"><LogView lines={d.logs} /></Section>}
    </>
  );
}

function SolutionsTab({ d }: { d: any }) {
  const { data: pr } = usePr();
  const navigate = useNavigate();
  const [all, setAll] = useState(false);
  const [instruction, setInstruction] = useState('');
  const q = useApi<any[]>(`/v1/findings/${d.finding.id}/solutions${all ? '?all=true' : ''}`);
  const propose = useAction<any, any>('post', `/v1/findings/${d.finding.id}/solutions`, [`/v1/findings/${d.finding.id}/solutions`]);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const canOperate = pr.access.actions.includes('runbox');
  const openRunbox = async (s: any) => {
    setOpening(s.id); setError(null);
    try { const r = await api.post<any>('/v1/runbox', { prId: pr.pr.id, solutionId: s.id, draftVersion: s.currentVersion }); navigate(`/runs/${r.id}/preview?tab=test`); }
    catch (e) { setError(e as ApiError); } finally { setOpening(null); }
  };
  if (q.isLoading) return <LoadingState label="Agent đang đề xuất phương án…" />;
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <>
      {error && <ErrorState error={error} />}
      {q.data!.map((s) => (
        <Section key={s.id} title={`Giải pháp ${s.label} · ${s.title}`} actions={<Stack direction="row" spacing={0.5}>{s.recommended && <StatusChip tone="success" label="Đề xuất" />}<RunStatusChip value={s.status} />{s.stale && <StatusChip tone="warn" label="Cần kiểm tra lại" />}</Stack>}>
          <Typography sx={{ mb: 1 }}>{s.rationale}</Typography>
          <KeyValue items={[['Phạm vi', s.scope.join(', ') || '—'], ['Điều kiện nghiệm thu', s.acceptance.join('; ')], ['Bản nháp', s.draft ? `v${s.draft.version} · hash ${s.draft.patchHash.slice(0, 12)}` : 'Chưa có']]} />
          {s.draft?.files.map((f: any) => <Box key={f.path} sx={{ mt: 1.5 }}><DiffView path={f.path} language={f.language} lines={f.diff} beforeLabel={`Trước · ${shortSha(s.baseSha)}`} afterLabel={`Sau · ${s.label}`} /></Box>)}
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 1 }}>
            {canOperate ? <GlassButton disabled={!s.draft || opening === s.id} onClick={() => openRunbox(s)}>{opening === s.id ? 'Đang mở…' : 'Mở Runbox'}</GlassButton> : <StatusChip tone="neutral" label="Runbox: cần quyền ghi Git" />}
            {pr.access.actions.includes('approve_scope') && <GlassButton arrow={false} onClick={() => navigate(`/quality/${pr.pr.id}/fixes/new?solution=${s.id}`)}>Duyệt phạm vi</GlassButton>}
            <Button component={RouterLink} to={`/quality/${pr.pr.id}/fixes/${s.id}`}>Tiến độ & bằng chứng</Button>
          </Stack>
        </Section>
      ))}
      <Section title="Phương án khác">
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Mặc định chỉ hiện phương án được đề xuất. Yêu cầu phương án khác để so sánh; mỗi phương án có định danh riêng.</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField label="Mô tả cách sửa mong muốn" value={instruction} onChange={(e) => setInstruction(e.target.value)} />
          <GlassButton disabled={!canOperate || propose.isPending} onClick={() => propose.mutate({ instruction }, { onSuccess: () => setInstruction('') })}>Yêu cầu phương án</GlassButton>
          <Button onClick={() => setAll((v) => !v)}>{all ? 'Chỉ phương án đã chọn' : 'Xem tất cả phương án'}</Button>
        </Stack>
        {propose.error && <ErrorState error={propose.error} />}
      </Section>
    </>
  );
}

function AgentTab({ d }: { d: any }) {
  const tz = useTz();
  const navigate = useNavigate();
  const { data: pr } = usePr();
  const msgs = useApi<any[]>(`/v1/findings/${d.finding.id}/agent`);
  const [text, setText] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [requestChange, setRequestChange] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const propose = useAction<any, any>('post', `/v1/findings/${d.finding.id}/solutions`, [`/v1/findings/${d.finding.id}/solutions`]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [msgs.data, pending]);
  const send = async () => {
    const t = text.trim(); if (!t) return;
    setPending(t); setText(''); setError(null);
    try { const r = await api.post<any>(`/v1/findings/${d.finding.id}/agent`, { text: t }); if (r.requestChange) setRequestChange(t); await msgs.refetch(); }
    catch (e) { setError(e as ApiError); } finally { setPending(null); }
  };
  return (
    <Section title="Agent giải thích">
      <Box role="log" aria-live="polite" sx={{ maxHeight: 420, overflow: 'auto', mb: 1.5 }}>
        {(msgs.data ?? []).length === 0 && !pending && <Typography color="text.secondary">Hỏi vì sao phát hiện xảy ra, bằng chứng nằm ở đâu, hoặc yêu cầu đổi cách sửa.</Typography>}
        {(msgs.data ?? []).map((m) => (
          <Box key={m.id} sx={(t) => ({ border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, p: 1.25, mb: 1, bgcolor: m.role === 'user' ? 'background.default' : 'background.paper' })}>
            <Typography variant="caption" color="text.secondary">{m.role === 'user' ? 'Bạn' : 'Agent'} · {formatTime(m.createdAt, tz)}</Typography>
            {m.role === 'agent' && m.kind && <StatusChip sx={{ ml: 1 }} tone={m.kind === 'conclusion' ? 'success' : m.kind === 'request_change' ? 'info' : 'warn'} label={m.kind === 'conclusion' ? 'Kết luận' : m.kind === 'request_change' ? 'Yêu cầu đổi cách sửa' : 'Giả thuyết'} />}
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>{m.text}</Typography>
            {JSON.parse(m.sources || '[]').map((s: any, i: number) => <Typography key={i} variant="caption" sx={{ fontFamily: 'monospace', mr: 1 }}>{s.path}:{s.line}</Typography>)}
          </Box>
        ))}
        {pending && <Box sx={{ p: 1.25, mb: 1 }}><Typography variant="caption" color="text.secondary">Bạn · đang gửi…</Typography><Typography>{pending}</Typography><Typography variant="caption" color="text.secondary">Agent đang trả lời…</Typography></Box>}
        <div ref={end} />
      </Box>
      {error && <ErrorState error={error} />}
      {requestChange && (
        <Alert severity="info" sx={{ mb: 1, borderRadius: 1 }} action={<Button color="inherit" disabled={propose.isPending} onClick={() => propose.mutate({ instruction: requestChange }, { onSuccess: (r) => { setRequestChange(null); navigate(`/quality/${pr.pr.id}/findings/${d.finding.id}?tab=solutions&new=${r.label}`); } })}>Tạo phương án mới</Button>}>
          Bạn muốn đổi cách sửa. Tạo phương án với định danh riêng để so sánh.
        </Alert>
      )}
      <Stack direction="row" spacing={1}>
        <TextField label="Hỏi agent về phát hiện này" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <GlassButton onClick={send} disabled={!text.trim() || Boolean(pending)}>Gửi</GlassButton>
      </Stack>
    </Section>
  );
}

function PublishTab({ d }: { d: any }) {
  const { data: pr } = usePr();
  const q = useApi<any[]>(`/v1/findings/${d.finding.id}/solutions?all=true`);
  const canPublish = pr.access.actions.includes('publish');
  return (
    <Section title="Ghi Git">
      {!canPublish && <ErrorState error={{ code: 'action_denied', message: 'Cần quyền ghi Git hiện hành và quyền duyệt ghi Git để đưa bản sửa lên repository.' }} />}
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Ba bước riêng: (1) duyệt phạm vi, (2) chạy lại kiểm tra bắt buộc và xem bằng chứng trước/sau, (3) xác nhận đúng bản sửa trước khi ghi Git.</Typography>
      {(q.data ?? []).map((s) => (
        <Stack key={s.id} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} sx={{ mb: 1 }}>
          <Typography sx={{ flex: 1 }}>Giải pháp {s.label} · {s.title}</Typography><RunStatusChip value={s.status} />
          <GlassButton size="small" component={RouterLink as any} to={`/quality/${pr.pr.id}/fixes/${s.id}/publish`} disabled={!canPublish}>Xem điều kiện ghi Git</GlassButton>
        </Stack>
      ))}
    </Section>
  );
}
