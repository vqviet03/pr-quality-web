import { Alert, Box, Button, Checkbox, Chip, FormControlLabel, Radio, RadioGroup, Step, StepLabel, Stepper, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, Stack } from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DiffView, ErrorState, ExternalLink, GlassButton, KeyValue, LoadingState, PageHeader, RowItem, RunStatusChip, Section, StatusChip, formatTime, shortSha } from '@prq/ui';
import { api, ApiError, useAction, useApi, useMe, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { usePr } from './PrLayout';

function useSolution(id?: string | null) {
  return useApi<any>(id ? `/v1/solutions/${id}` : null, { refetchInterval: (q) => (q.state.data?.drafts?.[0]?.verificationStatus === 'running' ? 3000 : false) });
}

function FixSteps({ s }: { s: any }) {
  const t = useTranslations('fix.steps');
  const step = s.operations.some((o: any) => o.status === 'Done') ? 3 : s.drafts[0]?.verificationStatus === 'passed' ? 2 : s.scopeApproval ? 1 : 0;
  return (
    <Stepper activeStep={step} alternativeLabel sx={{ mb: 2, '& .MuiStepLabel-label': { fontSize: { xs: 11, sm: 13 } } }}>
      {(['scope', 'verify', 'publish'] as const).map((k) => <Step key={k}><StepLabel>{t(k)}</StepLabel></Step>)}
    </Stepper>
  );
}

function FixHeader({ s, code, title }: { s: any; code: string; title: string }) {
  const { data: pr } = usePr();
  const t = useTranslations('fix');
  return (
    <>
      <PageHeader code={code} title={title} subtitle={t('subtitle', { code: s.finding.code, title: s.finding.title, label: s.solution.label })}
        meta={<Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap"><RunStatusChip value={s.solution.status} /><Chip size="small" label={t('base', { sha: shortSha(s.drafts[0]?.baseSha ?? s.solution.baseSha) })} /><Chip size="small" label={t('head', { sha: shortSha(s.pr.headSha) })} /></Stack>} />
      <FixSteps s={s} />
      {s.needsRecheck && code !== 'FIX-05' && <Alert severity="warning" sx={{ mb: 2, borderRadius: 1 }} action={<Button color="inherit" component={RouterLink} to={`/quality/${pr.pr.id}/fixes/${s.solution.id}/recheck`}>{t('recheck')}</Button>}>{t('moved')}</Alert>}
    </>
  );
}

/** FIX-01 · /quality/:id/fixes/new?solution= — step 1: approve what the fix agent may touch in the workspace. */
export function FixScope() {
  const [params] = useSearchParams();
  const id = params.get('solution');
  const { data: pr } = usePr();
  const navigate = useNavigate();
  const t = useTranslations('fix');
  const q = useSolution(id);
  const approve = useAction<any>('post', `/v1/solutions/${id}/scope-approval`, [`/v1/solutions/${id}`]);
  const defaults = useMemo(() => Array.from(new Set((q.data?.solution.scope ?? []).map((p: string) => (p.includes('/') ? `${p.split('/')[0]}/**` : p)))), [q.data]);
  const [paths, setPaths] = useState('');
  const [iterations, setIterations] = useState(3);
  useEffect(() => { setPaths(defaults.join(', ')); }, [defaults]);
  if (!id) return <ErrorState error={{ code: 'bad_request', message: t('chooseSolution') }} />;
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const s = q.data;
  return (
    <>
      <FixHeader s={s} code="FIX-01" title={t('scope.title')} />
      {!pr.access.actions.includes('approve_scope') && <ErrorState error={{ code: 'action_denied', message: t('scope.denied') }} />}
      <Section title={t('scope.section')}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('scope.note')}</Typography>
        <Stack spacing={1.5}>
          <TextField label={t('scope.paths')} value={paths} onChange={(e) => setPaths(e.target.value)} />
          <TextField label={t('scope.iterations')} type="number" value={iterations} onChange={(e) => setIterations(Number(e.target.value))} inputProps={{ min: 1, max: 5 }} sx={{ maxWidth: 240 }} />
          <KeyValue items={[[t('scope.draftChanges'), s.solution.scope.join(', ')], [t('scope.acceptance'), s.solution.acceptance.join('; ')]]} />
          {approve.error && <ErrorState error={approve.error} />}
          <Box><GlassButton disabled={approve.isPending || !pr.access.actions.includes('approve_scope')} onClick={() => approve.mutate({ paths: paths.split(',').map((x) => x.trim()).filter(Boolean), maxIterations: iterations }, { onSuccess: () => navigate(`/quality/${pr.pr.id}/fixes/${id}`) })}>{t('scope.approve')}</GlassButton></Box>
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
  const t = useTranslations('fix.progress');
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
      <FixHeader s={s} code="FIX-02" title={t('title')} />
      {err && <ErrorState error={err} />}
      <Section title={t('step1')}>
        {s.scopeApproval ? <Typography>{t('approved', { paths: s.scopeApproval.paths.join(', '), count: s.scopeApproval.maxIterations, time: formatTime(s.scopeApproval.approvedAt, tz) })}</Typography>
          : <Stack direction="row" spacing={1} alignItems="center"><StatusChip tone="warn" label={t('notApproved')} /><GlassButton size="small" onClick={() => navigate(`/quality/${pr.pr.id}/fixes/new?solution=${fix}`)}>{t('approve')}</GlassButton></Stack>}
      </Section>
      <Section title={t('drafts')} actions={<Stack direction="row" spacing={1}><GlassButton size="small" onClick={openRunbox} disabled={!draft}>{t('openRunbox')}</GlassButton><Button size="small" component={RouterLink} to={`/quality/${pr.pr.id}/fixes/${fix}/diff`}>{t('viewDiff')}</Button></Stack>}>
        {s.drafts.map((d: any) => (
          <RowItem key={d.id} primary={`v${d.version} · ${t(`origin.${d.origin as 'agent' | 'runbox' | 'rebase'}`)}`} secondary={t('draftMeta', { sha: shortSha(d.baseSha), hash: d.patchHash.slice(0, 12), time: formatTime(d.createdAt, tz) })}
            trailing={<RunStatusChip value={d.verificationStatus === 'passed' ? 'Passed' : d.verificationStatus === 'failed' ? 'Failed' : d.verificationStatus === 'running' ? 'Running' : 'Queued'} />} />
        ))}
        {mine.length > 0 && <>
          <Typography variant="subtitle1" sx={{ mt: 1 }}>{t('sessions')}</Typography>
          {mine.map((x) => <RowItem key={x.id} primary={`${x.code} · v${x.workspaceVersion}`} secondary={`${x.status} · ${formatTime(x.createdAt, tz)}`} trailing={<Button size="small" disabled={fromRunbox.isPending} onClick={() => fromRunbox.mutate({ sessionId: x.id })}>{t('takeChanges')}</Button>} />)}
        </>}
        {fromRunbox.error && <ErrorState error={fromRunbox.error} />}
      </Section>
      <Section title={t('step2')}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('step2Note')}</Typography>
        <GlassButton disabled={verify.isPending || !s.scopeApproval || draft?.verificationStatus === 'running'} onClick={() => verify.mutate({})}>{draft?.verificationStatus === 'running' ? t('checking') : t('runChecks')}</GlassButton>
        {verify.error && <ErrorState error={verify.error} />}
        {draft?.verificationSummary && <Alert severity={draft.verificationStatus === 'passed' ? 'success' : 'warning'} sx={{ mt: 1.5, borderRadius: 1 }}>{draft.verificationStatus === 'passed' ? t('noRegression') : t('regression', { list: draft.verificationSummary.regressions.join(', ') || t('none') })} <RouterLink to={`/quality/${pr.pr.id}/fixes/${fix}/diff`}>{t('compare')}</RouterLink></Alert>}
        {s.runs.length > 0 && <Box sx={{ mt: 1.5 }}>{s.runs.map((r: any) => <RowItem key={r.id} onClick={() => navigate(`/runs/${r.id}`)} primary={t('version', { version: r.versionLabel })} secondary={r.triggeredBy} trailing={<RunStatusChip value={r.status} />} />)}</Box>}
      </Section>
      <Section title={t('step3')}><GlassButton disabled={draft?.verificationStatus !== 'passed'} onClick={() => navigate(`/quality/${pr.pr.id}/fixes/${fix}/publish`)}>{t('confirm')}</GlassButton></Section>
    </>
  );
}

/** FIX-03 · /quality/:id/fixes/:fix/diff — diff and before/after evidence per required scenario. */
export function FixDiff() {
  const { fix } = useParams();
  const t = useTranslations('fix.diff');
  const q = useSolution(fix);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const s = q.data; const d = s.drafts[0];
  const before = s.runs.find((r: any) => r.id === d?.beforeRunId); const after = s.runs.find((r: any) => r.id === d?.verificationRunId);
  const names: string[] = Array.from(new Set([...(before?.results ?? []), ...(after?.results ?? [])].map((x: any) => x.name)));
  return (
    <>
      <FixHeader s={s} code="FIX-03" title={t('title')} />
      <Section title={t('section', { version: d?.version ?? '—', hash: d?.patchHash.slice(0, 12) ?? '—' })}>
        {d?.files.map((f: any) => <DiffView key={f.path} path={f.path} language={f.language} lines={f.diff} beforeLabel={t('before', { sha: shortSha(d.baseSha) })} afterLabel={t('after', { label: `${s.solution.label}·v${d.version}` })} />)}
      </Section>
      <Section title={t('evidence')}>
        {!before && !after ? <Typography color="text.secondary">{t('notRun')}</Typography> : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small" aria-label={t('table')}>
              <TableHead><TableRow><TableCell>{t('scenario')}</TableCell><TableCell>{t('beforeCol', { version: before?.versionLabel ?? '—' })}</TableCell><TableCell>{t('afterCol', { version: after?.versionLabel ?? '—' })}</TableCell></TableRow></TableHead>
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
            {t('verdict', { status: d.verificationStatus === 'passed' ? t('passed') : t('failed'), regressions: d.verificationSummary.regressions.join(', ') || t('none'), improved: d.verificationSummary.improved.join(', ') || t('none') })}
            {d.verificationSummary.stillFailing.length > 0 && t('stillFailing', { list: d.verificationSummary.stillFailing.join(', ') })}
            {d.verificationSummary.staticFinding && t('static')}
          </Alert>
        )}
        <Stack direction="row" spacing={1} sx={{ mt: 1 }}>{before && <Button component={RouterLink} to={`/runs/${before.id}`}>{t('runBefore')}</Button>}{after && <Button component={RouterLink} to={`/runs/${after.id}`}>{t('runAfter')}</Button>}</Stack>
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
  const t = useTranslations('fix.publish');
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
      <FixHeader s={s} code="FIX-04" title={t('title')} />
      {(done || result) && <Alert severity="success" sx={{ mb: 2, borderRadius: 1 }} data-testid="publish-done">{t('done')} <ExternalLink href={(result ?? done).resultUrl}>{shortSha((result ?? done).resultSha)}{(result ?? done).pullNumber ? ` · PR #${(result ?? done).pullNumber}` : ''}</ExternalLink></Alert>}
      <Section title={t('action')}>
        <RadioGroup value={action} onChange={(e) => setAction(e.target.value)}>
          {s.publishOptions.map((o: any) => (
            <Box key={o.action}>
              <FormControlLabel value={o.action} disabled={!o.available} control={<Radio />} label={t.has(`option.${o.action}` as any) ? t(`option.${o.action}` as any) : o.label} />
              {!o.available && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 4, mt: -0.75, mb: 0.5 }}>{t('locked', { reason: o.reason })}</Typography>}
            </Box>
          ))}
        </RadioGroup>
      </Section>
      <Section title={t('boundTo')}>
        <KeyValue items={[[t('repository'), pr.repo.fullName], [t('baseCommit'), shortSha(d?.baseSha)], [t('targetBranch'), s.pr.headBranch], [t('patchHash'), d?.patchHash ?? '—'], [t('approver'), me.data?.displayName ?? ''], [t('draftVersion'), d ? `${s.solution.label}·v${d.version}` : '—']]} />
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>{t('recheckNote')}</Typography>
        <FormControlLabel sx={{ mt: 1 }} control={<Checkbox checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />} label={t('confirm')} />
        {error && <ErrorState error={error} action={error.code === 'base_changed' ? <Button color="inherit" size="small" onClick={() => navigate(`/quality/${pr.pr.id}/fixes/${fix}/recheck`)}>{t('recheck')}</Button> : undefined} />}
        <Box><GlassButton data-testid="publish" disabled={!confirmed || busy || !s.publishOptions.find((o: any) => o.action === action)?.available || Boolean(done)} onClick={publish}>{busy ? t('writing') : t('write')}</GlassButton></Box>
      </Section>
    </>
  );
}

/** FIX-05 · /quality/:id/fixes/:fix/recheck — branch moved: keep the draft, rebuild on the new head, verify again. */
export function FixRecheck() {
  const { fix } = useParams();
  const { data: pr } = usePr();
  const navigate = useNavigate();
  const t = useTranslations('fix.recheck');
  const q = useSolution(fix);
  const rebase = useAction('post', `/v1/solutions/${fix}/rebase`, [`/v1/solutions/${fix}`]);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const s = q.data; const d = s.drafts[0];
  return (
    <>
      <FixHeader s={s} code="FIX-05" title={t('title')} />
      <Section title={t('section')}>
        <KeyValue items={[[t('draftBase'), shortSha(d?.baseSha)], [t('branchAt'), shortSha(s.pr.headSha)], [t('oldApproval'), s.approvals.filter((a: any) => a.invalidatedAt).length ? t('invalidated') : t('none')]]} />
        <Typography sx={{ my: 1 }}>{t('note')}</Typography>
        {rebase.error && <ErrorState error={rebase.error} />}
        <Stack direction="row" spacing={1}>
          <GlassButton disabled={!s.needsRecheck || rebase.isPending} onClick={() => rebase.mutate({}, { onSuccess: () => navigate(`/quality/${pr.pr.id}/fixes/${fix}`) })}>{t('rebase')}</GlassButton>
          {!s.needsRecheck && <StatusChip tone="success" label={t('upToDate')} />}
        </Stack>
      </Section>
    </>
  );
}
