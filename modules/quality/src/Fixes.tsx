import { Alert, Box, Button, Checkbox, Chip, FormControlLabel, Radio, RadioGroup, Step, StepLabel, Stepper, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, Stack } from '@mui/material';
import { useEffect, useState } from 'react';
import { Link as RouterLink, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AgentIdentity, AgentTrace, Busy, DiffView, ErrorState, ExternalLink, GlassButton, KeyValue, LoadingState, PageHeader, RowItem, RunStatusChip, Section, StatusChip, formatTime, shortSha } from '@prq/ui';
import { api, ApiError, useAction, useApi, useMe, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { usePr } from './PrLayout';
import { AgentCheck } from './Check';
import { RegenerateSolution, SolutionBody } from './SolutionBody';
import { useRunboxEligible } from './runbox';
import { SolutionDiagram } from './Diagram';

function useSolution(id?: string | null) {
  return useApi<any>(id ? `/v1/solutions/${id}` : null);
}

function FixSteps({ s }: { s: any }) {
  const t = useTranslations('fix.steps');
  const c = s.check;
  const current = c && s.drafts[0] && c.draftVersion === s.drafts[0].version;
  const step = s.operations.some((o: any) => o.status === 'Done') ? 4 : current && c.status === 'Passed' && c.approved ? 3 : current && c.status === 'Passed' ? 2 : s.solution.accepted ? 1 : 0;
  return (
    <Stepper activeStep={step} alternativeLabel sx={{ mb: 2, '& .MuiStepLabel-label': { fontSize: { xs: 11, sm: 13 } } }}>
      {(['accept', 'check', 'approve', 'publish'] as const).map((k) => <Step key={k}><StepLabel>{t(k)}</StepLabel></Step>)}
    </Stepper>
  );
}

function FixHeader({ s, code, title }: { s: any; code: string; title: string }) {
  const { base } = usePr();
  const t = useTranslations('fix');
  const tf = useTranslations('quality.finding');
  return (
    <>
      <PageHeader code={code} title={title} subtitle={t('subtitle', { code: s.finding.code, title: s.finding.title, label: s.solution.label })}
        meta={<Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap">
          <RunStatusChip value={s.solution.status} />
          {s.solution.author.kind === 'ai' ? <AgentIdentity role="fix_proposer" size={24} /> : <Chip size="small" label={tf('byUser', { name: s.solution.author.name })} />}
          {s.solution.accepted && <Chip size="small" color="success" label={tf('acceptedBy', { name: s.solution.accepted.name })} />}
          <Chip size="small" label={t('base', { sha: shortSha(s.drafts[0]?.baseSha ?? s.solution.baseSha) })} /><Chip size="small" label={t('head', { sha: shortSha(s.pr.headSha) })} />
        </Stack>} />
      <FixSteps s={s} />
      {s.needsRecheck && code !== 'FIX-05' && <Alert severity="warning" sx={{ mb: 2, borderRadius: 1 }} action={<Button color="inherit" component={RouterLink} to={`${base}/fixes/${s.solution.id}/recheck`}>{t('recheck')}</Button>}>{t('moved')}</Alert>}
    </>
  );
}

/** Old links to the removed scope step open the solution itself (a solution is always limited to its repository). */
export function FixLegacyScope() {
  const [params] = useSearchParams();
  const { base } = usePr();
  const id = params.get('solution');
  return <Navigate to={id ? `${base}/fixes/${id}` : `${base}/solutions`} replace />;
}

/** Discussion on a solution: everyone who can read the repository can follow and reply. */
function Thread({ s, refetch, canComment }: { s: any; refetch: () => void; canComment: boolean }) {
  const t = useTranslations('fix.thread');
  const tz = useTz();
  const [text, setText] = useState('');
  const send = useAction<{ body: string }>('post', `/v1/solutions/${s.solution.id}/comments`, [`/v1/solutions/${s.solution.id}`]);
  return (
    <Section title={t('title')}>
      {s.thread.length === 0 && <Typography color="text.secondary" sx={{ mb: 1 }}>{t('empty')}</Typography>}
      <Stack spacing={1} sx={{ mb: 1.5 }} data-testid="solution-thread">
        {s.thread.map((c: any) => (
          <Box key={c.id} sx={{ p: 1.25, borderRadius: 1, bgcolor: c.kind === 'event' ? 'transparent' : 'action.hover', border: c.kind === 'event' ? '1px dashed' : 'none', borderColor: 'divider' }}>
            {c.agentRole === 'fix_proposer'
              ? <AgentIdentity role="fix_proposer" size={24}><Typography component="span" variant="caption" color="text.secondary">{formatTime(c.createdAt, tz)}</Typography></AgentIdentity>
              : <Typography variant="caption" color="text.secondary">{c.author} · {formatTime(c.createdAt, tz)}</Typography>}
            <Typography sx={{ whiteSpace: 'pre-wrap', fontStyle: c.kind === 'event' ? 'italic' : 'normal' }}>{c.kind === 'event' && !c.agentRole ? `${c.author} ${c.body}` : c.body}</Typography>
          </Box>
        ))}
      </Stack>
      {canComment && <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'flex-start' }}>
        <TextField fullWidth multiline minRows={2} label={t('placeholder')} value={text} onChange={(e) => setText(e.target.value)} inputProps={{ maxLength: 4000, 'data-testid': 'comment-input' }} />
        <GlassButton disabled={!text.trim() || send.isPending} onClick={() => send.mutate({ body: text }, { onSuccess: () => { setText(''); refetch(); } })}>{t('send')}</GlassButton>
      </Stack>}
      {send.error && <ErrorState error={send.error} />}
    </Section>
  );
}

/** Edits the draft's files by hand; saving makes a new draft version (Before always comes from Git on the server). */
function CodeEditor({ s, onDone }: { s: any; onDone: () => void }) {
  const t = useTranslations('fix.progress');
  const draft = s.drafts[0];
  const [files, setFiles] = useState<Record<string, string>>(() => Object.fromEntries((draft?.files ?? []).map((f: any) => [f.path, f.after ?? ''])));
  const save = useAction<any>('post', `/v1/solutions/${s.solution.id}/drafts`, [`/v1/solutions/${s.solution.id}`]);
  return (
    <Box sx={{ mt: 1.5 }}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('editNote')}</Typography>
      {Object.entries(files).map(([path, text]) => (
        <TextField key={path} fullWidth multiline minRows={6} maxRows={30} label={path} value={text} onChange={(e) => setFiles((f) => ({ ...f, [path]: e.target.value }))}
          sx={{ mb: 1.5, '& textarea': { fontFamily: 'monospace', fontSize: 13 } }} inputProps={{ 'data-testid': `edit-${path}` }} />
      ))}
      {save.error && <ErrorState error={save.error} />}
      <Stack direction="row" spacing={1}>
        <GlassButton disabled={save.isPending} onClick={() => save.mutate({ changes: Object.entries(files).map(([path, after]) => ({ path, after })) }, { onSuccess: onDone })}>{t('save')}</GlassButton>
        <Button onClick={onDone}>{t('cancel')}</Button>
      </Stack>
    </Box>
  );
}

/** FIX-02 · /quality/:id/fixes/:fix — the solution as a thread: accept, code (editable), required checks, Runbox and discussion. */
export function FixProgress() {
  const { fix } = useParams();
  const { data: pr, base } = usePr();
  const tz = useTz();
  const navigate = useNavigate();
  const t = useTranslations('fix.progress');
  const td = useTranslations('fix.diff');
  const q = useSolution(fix);
  const accept = useAction('post', `/v1/solutions/${fix}/accept`, [`/v1/solutions/${fix}`]);
  const sessions = useApi<any[]>('/v1/runbox');
  const eligible = useRunboxEligible(pr.pr.id);
  const fromRunbox = useAction<{ sessionId: string }>('post', `/v1/solutions/${fix}/drafts/from-runbox`, [`/v1/solutions/${fix}`]);
  const [err, setErr] = useState<ApiError | null>(null);
  const [editing, setEditing] = useState(false);
  const [openingRunbox, setOpeningRunbox] = useState(false);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const s = q.data; const draft = s.drafts[0];
  const can = (a: string) => s.access.actions.includes(a);
  const mine = (sessions.data ?? []).filter((x) => x.solutionId === fix);
  const openRunbox = async () => { setErr(null); setOpeningRunbox(true); try { const r = await api.post<any>('/v1/runbox', { prId: pr.pr.id, solutionId: fix, draftVersion: draft?.version }); navigate(`/runs/${r.id}/preview?tab=test`); } catch (e) { setErr(e as ApiError); } finally { setOpeningRunbox(false); } };
  return (
    <>
      <FixHeader s={s} code="FIX-02" title={s.solution.title || s.finding.title} />
      {err && <ErrorState error={err} />}
      <Section title={s.finding.code + ' · ' + s.finding.title}>
        <SolutionBody s={s.solution} files={draft?.files.map((f: any) => f.path)} />
        <Typography variant="caption" color="text.secondary">{t('scopeRepo', { repo: pr.repo.fullName })}</Typography>
        <RegenerateSolution s={s.solution} canEdit={can('ai_edit')} onDone={() => q.refetch()} />
      </Section>
      {draft && <Section title={t('howFixWorks')}><SolutionDiagram solutionId={fix!} version={draft.version} canRedo={can('ai_edit')} /></Section>}
      <Section title={t('accept')}>
        {s.solution.accepted ? <Typography data-testid="accepted">{t('acceptedBy', { name: s.solution.accepted.name, time: formatTime(s.solution.accepted.at, tz) })}</Typography> : (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
            <StatusChip tone="info" label={t('notAccepted')} />
            {can('accept') ? <GlassButton data-testid="accept" disabled={accept.isPending || s.solution.status === 'Proposing'} onClick={() => accept.mutate({})}>{t('acceptBtn')}</GlassButton> : <Typography variant="caption" color="text.secondary">{t('acceptDenied')}</Typography>}
          </Stack>
        )}
        {accept.error && <ErrorState error={accept.error} />}
      </Section>
      <Section title={t('code')} actions={<Stack direction="row" spacing={1}>
        {can('edit_code') && draft && !editing && <Button size="small" onClick={() => setEditing(true)}>{t('editCode')}</Button>}
        {can('runbox') && eligible.has(s.finding.id) && <GlassButton size="small" onClick={openRunbox} disabled={!draft || openingRunbox}>{t('openRunbox')}</GlassButton>}
        <Button size="small" component={RouterLink} to={`${base}/fixes/${fix}/diff`}>{t('viewDiff')}</Button></Stack>}>
        {!draft && (['Proposing', 'Reworking'].includes(s.solution.status)
          ? <Box data-testid="no-code"><Busy label={t(`noCode.${s.solution.status}` as any)} /></Box>
          : <Typography color="text.secondary" data-testid="no-code">{t(`noCode.${['Proposing', 'Reworking', 'ProposalFailed', 'NoChange', 'NeedsClarification'].includes(s.solution.status) ? s.solution.status : 'other'}` as any)}</Typography>)}
        {editing ? <CodeEditor s={s} onDone={() => { setEditing(false); q.refetch(); }} />
          : draft?.files.map((f: any) => <DiffView key={f.path} path={f.path} language={f.language} lines={f.diff} beforeLabel={td('before', { sha: shortSha(draft.baseSha) })} afterLabel={td('after', { label: `${s.solution.label}·v${draft.version}` })} />)}
        {s.drafts.map((d: any) => (
          <RowItem key={d.id} primary={`v${d.version} · ${t.has(`origin.${d.origin}` as any) ? t(`origin.${d.origin}` as any) : d.origin}`} secondary={t('draftMeta', { sha: shortSha(d.baseSha), hash: d.patchHash.slice(0, 12), time: formatTime(d.createdAt, tz) })}
            trailing={d.verificationStatus ? <RunStatusChip value={d.verificationStatus === 'passed' ? 'Passed' : d.verificationStatus === 'failed' ? 'Failed' : 'Running'} /> : <StatusChip tone="neutral" label={t('notChecked')} />} />
        ))}
        {mine.length > 0 && <>
          <Typography variant="subtitle1" sx={{ mt: 1 }}>{t('sessions')}</Typography>
          {mine.map((x) => <RowItem key={x.id} primary={`${x.code} · v${x.workspaceVersion}`} secondary={`${x.status} · ${formatTime(x.createdAt, tz)}`} trailing={<Button size="small" disabled={fromRunbox.isPending || !can('edit_code')} onClick={() => fromRunbox.mutate({ sessionId: x.id })}>{t('takeChanges')}</Button>} />)}
        </>}
        {fromRunbox.error && <ErrorState error={fromRunbox.error} />}
      </Section>
      <AgentCheck s={s} onChange={() => q.refetch()} />
      <Section title={t('step3')}><GlassButton data-testid="to-publish" disabled={!s.solution.accepted || !s.publishOptions.some((o: any) => o.available)} onClick={() => navigate(`${base}/fixes/${fix}/publish`)}>{t('confirm')}</GlassButton>
        {!s.publishOptions.some((o: any) => o.available) && <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>{s.publishOptions[0]?.reason}</Typography>}
      </Section>
      {!s.check && <AgentTrace subject={`solution:${s.solution.id}`} pendingRole={['Proposing', 'Reworking'].includes(s.solution.status) ? 'fix_proposer' : undefined} />}
      <Thread s={s} canComment={can('comment')} refetch={() => q.refetch()} />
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

/** FIX-04 · /quality/:id/fixes/:fix/publish — new branch + PR or a commit on the current branch, with AI-written, editable Git texts. */
export function FixPublish() {
  const { fix } = useParams();
  const { data: pr, base } = usePr();
  const me = useMe();
  const navigate = useNavigate();
  const t = useTranslations('fix.publish');
  const q = useSolution(fix);
  const [action, setAction] = useState<string | null>(null);
  const [texts, setTexts] = useState<{ branch: string; commitMessage: string; prTitle: string; prBody: string } | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const settings = useApi<any>('/v1/fix-settings');
  // Without trust in the AI, each Git text is shown and confirmed in turn before the next; with it, all at once.
  const [stage, setStage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [result, setResult] = useState<any>(null);
  useEffect(() => {
    if (!q.data) return;
    setTexts((x) => x ?? { branch: q.data.git.branch ?? '', commitMessage: q.data.git.commitMessage ?? '', prTitle: q.data.git.prTitle ?? '', prBody: q.data.git.prBody ?? '' });
    // Default: a pull request's fix is a commit on that pull request; a scan's fix a new branch and pull request.
    setAction((x) => x ?? (q.data.publishOptions.find((o: any) => o.action === q.data.defaultAction && o.available) ?? q.data.publishOptions.find((o: any) => o.available))?.action ?? q.data.defaultAction ?? 'new_branch_pr');
  }, [q.data]);
  if (q.isLoading || !texts || !action) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const s = q.data; const d = s.drafts[0];
  const done = s.operations.find((o: any) => o.status === 'Done');
  const newPr = action === 'new_branch_pr';
  const set = (k: keyof typeof texts) => (e: any) => setTexts({ ...texts, [k]: e.target.value });
  const trust = Boolean(settings.data?.trustAi);
  const steps = newPr ? ['branch', 'commit', 'pr'] : ['commit'];
  const shown = trust ? steps.length - 1 : Math.min(stage, steps.length - 1);
  const ready = trust || stage >= steps.length - 1;
  const publish = async () => {
    setBusy(true); setError(null);
    try {
      const ap = await api.post<any>(`/v1/solutions/${fix}/publish-approval`, { action, patchHash: d.patchHash, git: texts });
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
              <FormControlLabel value={o.action} disabled={!o.available} control={<Radio inputProps={{ 'data-testid': `action-${o.action}` } as any} />} label={t.has(`option.${o.action}` as any) ? t(`option.${o.action}` as any) : o.label} />
              {!o.available && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 4, mt: -0.75, mb: 0.5 }}>{t('locked', { reason: o.reason })}</Typography>}
            </Box>
          ))}
        </RadioGroup>
      </Section>
      <Section title={t('texts')} actions={trust ? <StatusChip tone="info" label={t('trusted')} /> : undefined}>
        <Stack spacing={1.5}>
          {steps.slice(0, shown + 1).map((k) => (
            <Box key={k}>
              {k === 'branch' && <TextField fullWidth label={t('branch')} value={texts.branch} onChange={set('branch')} inputProps={{ 'data-testid': 'git-branch', maxLength: 100 }} />}
              {k === 'commit' && <TextField fullWidth label={t('commitMessage')} value={texts.commitMessage} onChange={set('commitMessage')} multiline minRows={2} inputProps={{ 'data-testid': 'git-commit', maxLength: 4000 }} />}
              {k === 'pr' && <Stack spacing={1.5}>
                <TextField fullWidth label={t('prTitle')} value={texts.prTitle} onChange={set('prTitle')} inputProps={{ 'data-testid': 'git-pr-title', maxLength: 200 }} />
                <TextField fullWidth label={t('prBody')} value={texts.prBody} onChange={set('prBody')} multiline minRows={4} inputProps={{ 'data-testid': 'git-pr-body' }} />
              </Stack>}
            </Box>
          ))}
          {!ready && <Box><GlassButton data-testid="git-next" onClick={() => setStage(stage + 1)}>{t('next', { step: t(`stepName.${steps[shown]}` as any) })}</GlassButton></Box>}
          <Typography variant="caption" color="text.secondary">{t('markerNote')}</Typography>
        </Stack>
      </Section>
      {ready && <Section title={t('boundTo')}>
        <KeyValue items={[[t('repository'), pr.repo.fullName], [t('baseCommit'), shortSha(d?.baseSha)], [t('targetBranch'), newPr ? `${texts.branch} → ${s.pr.headBranch}` : s.pr.headBranch], [t('patchHash'), d?.patchHash ?? '—'], [t('approver'), me.data?.displayName ?? ''], [t('draftVersion'), d ? `${s.solution.label}·v${d.version}` : '—']]} />
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>{t('recheckNote')}</Typography>
        <FormControlLabel sx={{ mt: 1 }} control={<Checkbox checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />} label={t('confirm')} />
        {error && <ErrorState error={error} action={error.code === 'base_changed' ? <Button color="inherit" size="small" onClick={() => navigate(`${base}/fixes/${fix}/recheck`)}>{t('recheck')}</Button> : undefined} />}
        <Box><GlassButton data-testid="publish" disabled={!confirmed || busy || !s.publishOptions.find((o: any) => o.action === action)?.available || Boolean(done)} onClick={publish}>{busy ? t('writing') : t('write')}</GlassButton></Box>
      </Section>}
    </>
  );
}

/** FIX-05 · /quality/:id/fixes/:fix/recheck — branch moved: keep the draft, rebuild on the new head, verify again. */
export function FixRecheck() {
  const { fix } = useParams();
  const { base } = usePr();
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
          <GlassButton disabled={!s.needsRecheck || rebase.isPending} onClick={() => rebase.mutate({}, { onSuccess: () => navigate(`${base}/fixes/${fix}`) })}>{t('rebase')}</GlassButton>
          {!s.needsRecheck && <StatusChip tone="success" label={t('upToDate')} />}
        </Stack>
      </Section>
    </>
  );
}
