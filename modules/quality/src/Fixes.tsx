import { Alert, Box, Button, Checkbox, Chip, FormControlLabel, Radio, RadioGroup, Step, StepLabel, Stepper, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, Stack } from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DiffView, ErrorState, ExternalLink, GlassButton, KeyValue, LoadingState, PageHeader, RowItem, RunStatusChip, Section, StatusChip, formatTime, shortSha } from '@prq/ui';
import { api, ApiError, useAction, useApi, useMe, useTz } from '@prq/api';
import { usePr } from './PrLayout';

function useSolution(id?: string | null) {
  return useApi<any>(id ? `/v1/solutions/${id}` : null, { refetchInterval: (q) => (q.state.data?.drafts?.[0]?.verificationStatus === 'running' ? 3000 : false) });
}

function FixSteps({ s }: { s: any }) {
  const step = s.operations.some((o: any) => o.status === 'Done') ? 3 : s.drafts[0]?.verificationStatus === 'passed' ? 2 : s.scopeApproval ? 1 : 0;
  return (
    <Stepper activeStep={step} alternativeLabel sx={{ mb: 2, '& .MuiStepLabel-label': { fontSize: { xs: 11, sm: 13 } } }}>
      {['Duyệt phạm vi', 'Kiểm thử lại + bằng chứng', 'Xác nhận ghi Git'].map((l) => <Step key={l}><StepLabel>{l}</StepLabel></Step>)}
    </Stepper>
  );
}

function FixHeader({ s, code, title }: { s: any; code: string; title: string }) {
  const { data: pr } = usePr();
  return (
    <>
      <PageHeader code={code} title={title} subtitle={`${s.finding.code} · ${s.finding.title} · Giải pháp ${s.solution.label}`}
        meta={<Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap"><RunStatusChip value={s.solution.status} /><Chip size="small" label={`gốc ${shortSha(s.drafts[0]?.baseSha ?? s.solution.baseSha)}`} /><Chip size="small" label={`PR head ${shortSha(s.pr.headSha)}`} /></Stack>} />
      <FixSteps s={s} />
      {s.needsRecheck && code !== 'FIX-05' && <Alert severity="warning" sx={{ mb: 2, borderRadius: 1 }} action={<Button color="inherit" component={RouterLink} to={`/quality/${pr.pr.id}/fixes/${s.solution.id}/recheck`}>Kiểm tra lại</Button>}>Nhánh đã có commit mới — các thao tác Git bị khóa cho đến khi xác minh lại bản sửa.</Alert>}
    </>
  );
}

/** FIX-01 · /quality/:id/fixes/new?solution= — step 1: approve what the fix agent may touch in the workspace. */
export function FixScope() {
  const [params] = useSearchParams();
  const id = params.get('solution');
  const { data: pr } = usePr();
  const navigate = useNavigate();
  const q = useSolution(id);
  const approve = useAction<any>('post', `/v1/solutions/${id}/scope-approval`, [`/v1/solutions/${id}`]);
  const defaults = useMemo(() => Array.from(new Set((q.data?.solution.scope ?? []).map((p: string) => (p.includes('/') ? `${p.split('/')[0]}/**` : p)))), [q.data]);
  const [paths, setPaths] = useState('');
  const [iterations, setIterations] = useState(3);
  useEffect(() => { setPaths(defaults.join(', ')); }, [defaults]);
  if (!id) return <ErrorState error={{ code: 'bad_request', message: 'Chọn giải pháp từ tab Giải pháp của phát hiện.' }} />;
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const s = q.data;
  return (
    <>
      <FixHeader s={s} code="FIX-01" title="Duyệt phạm vi sửa" />
      {!pr.access.actions.includes('approve_scope') && <ErrorState error={{ code: 'action_denied', message: 'Cần quyền ghi Git và quyền duyệt phạm vi sửa.' }} />}
      <Section title="Phạm vi cho agent">
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Agent chỉ được tạo hoặc áp dụng bản sửa trong workspace cô lập, trong các đường dẫn dưới đây. Không ghi Git ở bước này.</Typography>
        <Stack spacing={1.5}>
          <TextField label="Đường dẫn được phép (glob, cách nhau bằng dấu phẩy)" value={paths} onChange={(e) => setPaths(e.target.value)} />
          <TextField label="Số lần thử lại tối đa" type="number" value={iterations} onChange={(e) => setIterations(Number(e.target.value))} inputProps={{ min: 1, max: 5 }} sx={{ maxWidth: 240 }} />
          <KeyValue items={[['Thay đổi trong bản nháp', s.solution.scope.join(', ')], ['Điều kiện nghiệm thu', s.solution.acceptance.join('; ')]]} />
          {approve.error && <ErrorState error={approve.error} />}
          <Box><GlassButton disabled={approve.isPending || !pr.access.actions.includes('approve_scope')} onClick={() => approve.mutate({ paths: paths.split(',').map((x) => x.trim()).filter(Boolean), maxIterations: iterations }, { onSuccess: () => navigate(`/quality/${pr.pr.id}/fixes/${id}`) })}>Duyệt phạm vi</GlassButton></Box>
        </Stack>
      </Section>
    </>
  );
}

/** FIX-02 · /quality/:id/fixes/:fix — draft versions, required checks and Runbox sessions. */
export function FixProgress() {
  const { fix } = useParams();
  const { data: pr } = usePr();
  const tz = useTz();
  const navigate = useNavigate();
  const q = useSolution(fix);
  const verify = useAction('post', `/v1/solutions/${fix}/verify`, [`/v1/solutions/${fix}`]);
  const sessions = useApi<any[]>('/v1/runbox');
  const fromRunbox = useAction<{ sessionId: string }>('post', `/v1/solutions/${fix}/drafts/from-runbox`, [`/v1/solutions/${fix}`]);
  const [err, setErr] = useState<ApiError | null>(null);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const s = q.data; const draft = s.drafts[0];
  const mine = (sessions.data ?? []).filter((x) => x.solutionId === fix);
  const openRunbox = async () => { setErr(null); try { const r = await api.post<any>('/v1/runbox', { prId: pr.pr.id, solutionId: fix, draftVersion: draft?.version }); navigate(`/runs/${r.id}/preview?tab=test`); } catch (e) { setErr(e as ApiError); } };
  return (
    <>
      <FixHeader s={s} code="FIX-02" title="Tiến độ tạo bản sửa" />
      {err && <ErrorState error={err} />}
      <Section title="Bước 1 · Phạm vi">
        {s.scopeApproval ? <Typography>Đã duyệt {s.scopeApproval.paths.join(', ')} · tối đa {s.scopeApproval.maxIterations} lần thử · {formatTime(s.scopeApproval.approvedAt, tz)}</Typography>
          : <Stack direction="row" spacing={1} alignItems="center"><StatusChip tone="warn" label="Chưa duyệt" /><GlassButton size="small" onClick={() => navigate(`/quality/${pr.pr.id}/fixes/new?solution=${fix}`)}>Duyệt phạm vi</GlassButton></Stack>}
      </Section>
      <Section title="Bản nháp" actions={<Stack direction="row" spacing={1}><GlassButton size="small" onClick={openRunbox} disabled={!draft}>Mở Runbox</GlassButton><Button size="small" component={RouterLink} to={`/quality/${pr.pr.id}/fixes/${fix}/diff`}>Xem diff & bằng chứng</Button></Stack>}>
        {s.drafts.map((d: any) => (
          <RowItem key={d.id} primary={`v${d.version} · ${d.origin === 'agent' ? 'agent tạo' : d.origin === 'runbox' ? 'từ Runbox' : 'dựng lại trên commit mới'}`} secondary={`gốc ${shortSha(d.baseSha)} · hash ${d.patchHash.slice(0, 12)} · ${formatTime(d.createdAt, tz)}`}
            trailing={<RunStatusChip value={d.verificationStatus === 'passed' ? 'Passed' : d.verificationStatus === 'failed' ? 'Failed' : d.verificationStatus === 'running' ? 'Running' : 'Queued'} />} />
        ))}
        {mine.length > 0 && <>
          <Typography variant="subtitle1" sx={{ mt: 1 }}>Phiên Runbox của giải pháp này</Typography>
          {mine.map((x) => <RowItem key={x.id} primary={`${x.code} · v${x.workspaceVersion}`} secondary={`${x.status} · ${formatTime(x.createdAt, tz)}`} trailing={<Button size="small" disabled={fromRunbox.isPending} onClick={() => fromRunbox.mutate({ sessionId: x.id })}>Lấy thay đổi đã áp dụng làm bản nháp mới</Button>} />)}
        </>}
        {fromRunbox.error && <ErrorState error={fromRunbox.error} />}
      </Section>
      <Section title="Bước 2 · Kiểm tra bắt buộc">
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Chạy cùng bộ kịch bản bắt buộc trên commit gốc (trước) và trên bản nháp (sau) trong workspace cô lập.</Typography>
        <GlassButton disabled={verify.isPending || !s.scopeApproval || draft?.verificationStatus === 'running'} onClick={() => verify.mutate({})}>{draft?.verificationStatus === 'running' ? 'Đang kiểm tra…' : 'Chạy kiểm tra bắt buộc'}</GlassButton>
        {verify.error && <ErrorState error={verify.error} />}
        {draft?.verificationSummary && <Alert severity={draft.verificationStatus === 'passed' ? 'success' : 'warning'} sx={{ mt: 1.5, borderRadius: 1 }}>{draft.verificationStatus === 'passed' ? 'Không hồi quy so với commit gốc.' : `Hồi quy: ${draft.verificationSummary.regressions.join(', ') || 'không'}; chưa có kịch bản được cải thiện.`} <RouterLink to={`/quality/${pr.pr.id}/fixes/${fix}/diff`}>Xem trước/sau</RouterLink></Alert>}
        {s.runs.length > 0 && <Box sx={{ mt: 1.5 }}>{s.runs.map((r: any) => <RowItem key={r.id} onClick={() => navigate(`/runs/${r.id}`)} primary={`Phiên bản ${r.versionLabel}`} secondary={r.triggeredBy} trailing={<RunStatusChip value={r.status} />} />)}</Box>}
      </Section>
      <Section title="Bước 3 · Ghi Git"><GlassButton disabled={draft?.verificationStatus !== 'passed'} onClick={() => navigate(`/quality/${pr.pr.id}/fixes/${fix}/publish`)}>Xác nhận thao tác Git</GlassButton></Section>
    </>
  );
}

/** FIX-03 · /quality/:id/fixes/:fix/diff — diff and before/after evidence per required scenario. */
export function FixDiff() {
  const { fix } = useParams();
  const q = useSolution(fix);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const s = q.data; const d = s.drafts[0];
  const before = s.runs.find((r: any) => r.id === d?.beforeRunId); const after = s.runs.find((r: any) => r.id === d?.verificationRunId);
  const names: string[] = Array.from(new Set([...(before?.results ?? []), ...(after?.results ?? [])].map((x: any) => x.name)));
  return (
    <>
      <FixHeader s={s} code="FIX-03" title="Duyệt diff và kiểm thử" />
      <Section title={`Diff · v${d?.version ?? '—'} · hash ${d?.patchHash.slice(0, 12) ?? '—'}`}>
        {d?.files.map((f: any) => <DiffView key={f.path} path={f.path} language={f.language} lines={f.diff} beforeLabel={`Trước · ${shortSha(d.baseSha)}`} afterLabel={`Sau · ${s.solution.label}·v${d.version}`} />)}
      </Section>
      <Section title="Bằng chứng trước / sau">
        {!before && !after ? <Typography color="text.secondary">Chưa chạy kiểm tra bắt buộc.</Typography> : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small" aria-label="So sánh trước và sau">
              <TableHead><TableRow><TableCell>Kịch bản</TableCell><TableCell>Trước · {before?.versionLabel ?? '—'}</TableCell><TableCell>Sau · {after?.versionLabel ?? '—'}</TableCell></TableRow></TableHead>
              <TableBody>{names.map((n) => (
                <TableRow key={n}><TableCell>{n}</TableCell>
                  <TableCell><RunStatusChip value={before?.results.find((x: any) => x.name === n)?.status ?? 'Queued'} /></TableCell>
                  <TableCell><RunStatusChip value={after?.results.find((x: any) => x.name === n)?.status ?? (after?.status ?? 'Queued')} /></TableCell></TableRow>
              ))}</TableBody>
            </Table>
          </Box>
        )}
        {d?.verificationSummary && (
          <Alert severity={d.verificationStatus === 'passed' ? 'success' : 'warning'} sx={{ mt: 1.5, borderRadius: 1 }} data-testid="verify-verdict">
            {d.verificationStatus === 'passed' ? 'Đạt bước 2' : 'Chưa đạt bước 2'}: hồi quy {d.verificationSummary.regressions.length ? d.verificationSummary.regressions.join(', ') : 'không có'} · cải thiện {d.verificationSummary.improved.join(', ') || 'không có'}
            {d.verificationSummary.stillFailing.length > 0 && ` · vẫn không đạt (đã không đạt từ trước): ${d.verificationSummary.stillFailing.join(', ')}`}
            {d.verificationSummary.staticFinding && ' · phát hiện tĩnh: kiểm tra bằng diff, không cần kịch bản cải thiện'}
          </Alert>
        )}
        <Stack direction="row" spacing={1} sx={{ mt: 1 }}>{before && <Button component={RouterLink} to={`/runs/${before.id}`}>Lượt trước</Button>}{after && <Button component={RouterLink} to={`/runs/${after.id}`}>Lượt sau</Button>}</Stack>
      </Section>
    </>
  );
}

/** FIX-04 · /quality/:id/fixes/:fix/publish — approval bound to repo, base commit, branch, patch hash and approver. */
export function FixPublish() {
  const { fix } = useParams();
  const { data: pr } = usePr();
  const me = useMe();
  const navigate = useNavigate();
  const q = useSolution(fix);
  const [action, setAction] = useState('commit');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [result, setResult] = useState<any>(null);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const s = q.data; const d = s.drafts[0];
  const done = s.operations.find((o: any) => o.status === 'Done');
  const publish = async () => {
    setBusy(true); setError(null);
    try {
      const ap = await api.post<any>(`/v1/solutions/${fix}/publish-approval`, { action, patchHash: d.patchHash });
      setResult(await api.post<any>(`/v1/solutions/${fix}/publish`, { approvalId: ap.approvalId }));
      q.refetch();
    } catch (e) {
      const err = e as ApiError; setError(err);
      if (err.code === 'base_changed') q.refetch();
    } finally { setBusy(false); }
  };
  return (
    <>
      <FixHeader s={s} code="FIX-04" title="Xác nhận thao tác Git" />
      {(done || result) && <Alert severity="success" sx={{ mb: 2, borderRadius: 1 }} data-testid="publish-done">Đã ghi Git: <ExternalLink href={(result ?? done).resultUrl}>{shortSha((result ?? done).resultSha)}{(result ?? done).pullNumber ? ` · PR #${(result ?? done).pullNumber}` : ''}</ExternalLink></Alert>}
      <Section title="Hành động">
        <RadioGroup value={action} onChange={(e) => setAction(e.target.value)}>
          {s.publishOptions.map((o: any) => (
            <Box key={o.action}>
              <FormControlLabel value={o.action} disabled={!o.available} control={<Radio />} label={o.label} />
              {!o.available && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 4, mt: -0.75, mb: 0.5 }}>Bị khóa: {o.reason}</Typography>}
            </Box>
          ))}
        </RadioGroup>
      </Section>
      <Section title="Phê duyệt gắn với">
        <KeyValue items={[['Repository', pr.repo.fullName], ['Commit gốc', shortSha(d?.baseSha)], ['Nhánh đích', s.pr.headBranch], ['Hash bản sửa', d?.patchHash ?? '—'], ['Người duyệt', me.data?.displayName ?? ''], ['Phiên bản bản nháp', d ? `${s.solution.label}·v${d.version}` : '—']]} />
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>Trước khi ghi, hệ thống kiểm tra lại quyền Git, commit gốc của nhánh và hash bản sửa. Gửi lại sau gián đoạn sẽ đối soát trước để không ghi hai lần.</Typography>
        <FormControlLabel sx={{ mt: 1 }} control={<Checkbox checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />} label="Tôi đã xem diff và bằng chứng, xác nhận ghi đúng bản sửa này" />
        {error && <ErrorState error={error} action={error.code === 'base_changed' ? <Button color="inherit" size="small" onClick={() => navigate(`/quality/${pr.pr.id}/fixes/${fix}/recheck`)}>Kiểm tra lại</Button> : undefined} />}
        <Box><GlassButton data-testid="publish" disabled={!confirmed || busy || !s.publishOptions.find((o: any) => o.action === action)?.available || Boolean(done)} onClick={publish}>{busy ? 'Đang ghi…' : 'Ghi lên Git'}</GlassButton></Box>
      </Section>
    </>
  );
}

/** FIX-05 · /quality/:id/fixes/:fix/recheck — branch moved: keep the draft, rebuild on the new head, verify again. */
export function FixRecheck() {
  const { fix } = useParams();
  const { data: pr } = usePr();
  const navigate = useNavigate();
  const q = useSolution(fix);
  const rebase = useAction('post', `/v1/solutions/${fix}/rebase`, [`/v1/solutions/${fix}`]);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const s = q.data; const d = s.drafts[0];
  return (
    <>
      <FixHeader s={s} code="FIX-05" title="Bản sửa cần kiểm tra lại" />
      <Section title="Nhánh đã thay đổi">
        <KeyValue items={[['Bản nháp dựa trên', shortSha(d?.baseSha)], ['Nhánh hiện ở', shortSha(s.pr.headSha)], ['Phê duyệt cũ', s.approvals.filter((a: any) => a.invalidatedAt).length ? 'Đã vô hiệu (commit gốc đổi)' : 'Không có']]} />
        <Typography sx={{ my: 1 }}>Bản nháp được giữ nguyên. Dựng lại bản nháp trên commit mới, chạy lại kiểm tra bắt buộc rồi xác nhận lại.</Typography>
        {rebase.error && <ErrorState error={rebase.error} />}
        <Stack direction="row" spacing={1}>
          <GlassButton disabled={!s.needsRecheck || rebase.isPending} onClick={() => rebase.mutate({}, { onSuccess: () => navigate(`/quality/${pr.pr.id}/fixes/${fix}`) })}>Dựng lại trên commit mới</GlassButton>
          {!s.needsRecheck && <StatusChip tone="success" label="Bản nháp đã khớp commit hiện tại" />}
        </Stack>
      </Section>
    </>
  );
}
