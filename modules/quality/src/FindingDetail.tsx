import { Alert, Box, Button, Chip, Link, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AgentIdentity, AiContent, AgentTrace, SecurityPanel, CriterionChip, DiffView, EmptyState, ErrorState, ExternalLink, GlassButton, KeyValue, LoadingState, VmTerminal, terminalFromRunLogs, NavTabs, RunStatusChip, Section, SeverityChip, StatusChip, VerificationChip, VisualEvidenceDetails, formatTime, shortSha, ArtifactMedia } from '@prq/ui';
import { api, ApiError, useAction, useApi, useTz, useLiveText } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { usePr } from './PrLayout';
import { TestCasesTab } from './TestCases';
import { RegenerateSolution, SolutionBody } from './SolutionBody';
import { FindingStatusControl, FindingStatusHistory } from './FindingStatus';
import { useOpenRunbox, useRunboxEligible } from './runbox';
import { FindingDiagram, SolutionDiagram } from './Diagram';

const TABS = [['overview'], ['code'], ['evidence'], ['testcases'], ['solutions'], ['agent'], ['publish']] as const;

/** REV-06 · /quality/:id/findings/:finding?tab= */
export function FindingDetail() {
  const { finding } = useParams();
  const { data: pr, label } = usePr();
  const [params, setParams] = useSearchParams();
  const t = useTranslations('quality.finding');
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab')! : 'overview';
  const q = useApi<any>(`/v1/findings/${finding}`);
  const eligible = useRunboxEligible(pr.pr.id);
  const runbox = useOpenRunbox();
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data; const f = d.finding;
  return (
    <Box data-screen="REV-06">
      <Section>
        <Typography variant="h2" component="h2">{f.code} · {f.title}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{label} · {f.filePath ?? '—'}{f.line ? `:${f.line}` : ''} · commit {shortSha(f.commitSha)}</Typography>
        <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap"><SeverityChip value={f.severity} /><VerificationChip value={f.verification} />{f.category === 'duplication' && <StatusChip tone="info" label={t('duplication')} title={t('duplicationHint')} />}{f.security?.cwe && <StatusChip tone="error" label={f.security.cwe.split(',')[0]} title={t('securityHint')} />}{f.stale && <StatusChip tone="neutral" label={t('staleAt', { sha: shortSha(pr.pr.headSha) })} />}</Stack>
        <Box sx={{ mt: 1.5 }}><FindingStatusControl finding={f} canEdit={d.access.actions.includes('findings')} /></Box>
        {eligible.has(f.id) && pr.access.actions.includes('runbox') && <Box sx={{ mt: 1.5 }}>
          <GlassButton data-testid="finding-runbox" disabled={runbox.opening !== null} onClick={() => runbox.open(f.id, { prId: pr.pr.id, findingId: f.id })}>{runbox.opening ? t('opening') : t('openRunboxFinding')}</GlassButton>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>{t('runboxFindingHint')}</Typography>
          {runbox.error && <ErrorState error={runbox.error} />}
        </Box>}
      </Section>
      <NavTabs value={tab} onChange={(v) => setParams({ tab: v })} label={t('tabs')} items={TABS.map(([k]) => ({ value: k, label: t(`tab.${k}`) }))} />
      {tab === 'overview' && <OverviewTab d={d} />}
      {tab === 'code' && <CodeTab d={d} />}
      {tab === 'evidence' && <EvidenceTab d={d} />}
      {tab === 'testcases' && <TestCasesTab findingId={f.id} canRun={pr.access.actions.includes('trigger')} />}
      {tab === 'solutions' && <SolutionsTab d={d} />}
      {tab === 'agent' && <AgentTab d={d} />}
      {tab === 'publish' && <PublishTab d={d} />}
    </Box>
  );
}

function OverviewTab({ d }: { d: any }) {
  const tz = useTz();
  const t = useTranslations('quality.finding');
  const { data: pr } = usePr();
  const shownOnScreen = useRunboxEligible(pr.pr.id);
  const f = d.finding;
  return (
    <>
    <Section title={t('overview')}>
      <KeyValue items={[
        [t('symptom'), <AiContent text={f.summary} />], [t('condition'), d.condition ? <AiContent text={d.condition} /> : '—'], [t('impact'), d.impact ? <AiContent text={d.impact} /> : '—'],
        [t('severity'), <SeverityChip key="s" value={f.severity} />], [t('verification'), <VerificationChip key="v" value={f.verification} />],
        [t('time'), formatTime(f.createdAt, tz)],
        [t('criterion'), d.requirement ? <Stack key="r" direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap"><span>{d.requirement.code} · {d.requirement.text}</span><CriterionChip value={d.requirement.status} /></Stack> : '—'],
        [t('gitComment'), <ExternalLink key="g" href={f.gitCommentUrl}>{f.gitCommentUrl ? t('openComment') : t('notPosted')}</ExternalLink>],
        ...(f.resolvedBy ? [[t('resolution'), f.resolvedBy === 'review' ? t('resolvedReview', { sha: shortSha(f.resolvedSha) }) : f.resolvedBy === 'git' ? t('resolvedGit') : t('resolvedUser')] as [string, string]] : []),
        ...(f.gitThread ? [[t('thread'), f.gitThread === 'resolved' ? t('threadResolved') : t('threadOpen')] as [string, string]] : []),
      ]} />
    </Section>
    {!shownOnScreen.has(f.id) && <Section title={t('visualExplain')}><FindingDiagram findingId={f.id} canRedo={pr.access.state === 'operate'} /></Section>}
    <Section title={t('statusHistory')}><FindingStatusHistory findingId={f.id} /></Section>
    {f.security && <SecurityPanel detail={f.security} fileUrl={d.code?.webUrl ? (path: string, line: number) => path === d.code.path ? `${d.code.webUrl}#L${line}` : undefined : undefined} />}
    </>
  );
}

function CodeTab({ d }: { d: any }) {
  const t = useTranslations('quality.finding');
  if (!d.code) return <EmptyState title={t('noFile')} />;
  return (
    <Section title={t('codeDiff')}>
      <DiffView path={d.code.path} language={d.code.language} lines={d.code.diff} highlightLine={d.code.line} webUrl={d.code.webUrl} beforeLabel={t('before', { sha: shortSha(d.code.baseSha) })} afterLabel={t('after', { sha: shortSha(d.code.headSha) })} />
    </Section>
  );
}

export function ArtifactGrid({ artifacts, base }: { artifacts: any[]; base: string }) {
  const navigate = useNavigate();
  const t = useTranslations('quality.finding');
  const tc = useTranslations('common');
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fill, minmax(240px, 1fr))' }, gap: 1.5, alignItems: 'start' }}>
      {artifacts.map((a) => (
        <Box key={a.id} sx={(t) => ({ border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, p: 1, minWidth: 0 })}>
          {a.url && !a.expired && <ArtifactMedia kind={a.kind} src={api.url(a.url)} name={a.name} onClick={a.kind === 'video' ? undefined : () => navigate(`${base}/evidence/${a.id}`)} />}
          <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.5, overflowWrap: 'anywhere' }}>{a.name}</Typography>
          <Typography variant="caption" color="text.secondary">{t('artifactMeta', { kind: a.kind, version: a.versionLabel, size: Math.round(a.size / 1024) })}</Typography>
          {a.kind === 'screenshot' && <VisualEvidenceDetails visual={a.visual} legacy />}
          <Box>{a.expired ? <StatusChip tone="neutral" label={t('expired')} /> : a.kind === 'screenshot' || a.kind === 'annotated' ? <Link component={RouterLink} to={`${base}/evidence/${a.id}`}>{t('viewImage')}</Link> : <Link href={api.url(a.url)} target="_blank" rel="noopener">{a.kind === 'trace' ? t('downloadTrace') : tc('open')}</Link>}</Box>
        </Box>
      ))}
    </Box>
  );
}

function EvidenceTab({ d }: { d: any }) {
  const { base } = usePr();
  const tz = useTz();
  const t = useTranslations('quality.finding');
  const tr = useTranslations('quality.requirements');
  const hasAny = d.evidence.length > 0 || d.artifacts.length > 0 || d.logs.length > 0;
  return (
    <>
      {!hasAny && <EmptyState title={t('noEvidence')} description={t('noEvidenceBody')} />}
      {d.evidence.length > 0 && (
        <Section title={t('sources')}>
          {d.evidence.map((e: any, i: number) => (
            <Stack key={i} direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap" sx={{ mb: 0.75 }}>
              <Chip size="small" label={e.type === 'ci' ? tr('ci') : e.type === 'run' ? tr('run') : tr('source')} />
              <Typography variant="body2">{e.name}</Typography><RunStatusChip value={e.status === 'observed' ? 'Completed' : e.status} />
              <Typography variant="caption" color="text.secondary">{t('versionLabel', { version: e.versionLabel })}</Typography>
              {e.runId && <Link component={RouterLink} to={`/runs/${e.runId}`}>{t('viewRun')}</Link>}{e.url && <ExternalLink href={e.url}>{t('openCi')}</ExternalLink>}
            </Stack>
          ))}
        </Section>
      )}
      {d.artifacts.length > 0 && <Section title={t('artifacts')}><ArtifactGrid artifacts={d.artifacts} base={base} /></Section>}
      {d.logs.length > 0 && <Section title={t('logs')}><VmTerminal lines={terminalFromRunLogs(d.logs)} height={360} timeZone={tz} /></Section>}
    </>
  );
}

function SolutionsTab({ d }: { d: any }) {
  const { data: pr, base } = usePr();
  const t = useTranslations('quality.finding');
  const navigate = useNavigate();
  const [instruction, setInstruction] = useState('');
  const q = useApi<any[]>(`/v1/findings/${d.finding.id}/solutions`);
  const propose = useAction<any, any>('post', `/v1/findings/${d.finding.id}/solutions`, [`/v1/findings/${d.finding.id}/solutions`]);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const canOperate = pr.access.actions.includes('runbox');
  const eligible = useRunboxEligible(pr.pr.id).has(d.finding.id);
  const openRunbox = async (s: any) => {
    setOpening(s.id); setError(null);
    try { const r = await api.post<any>('/v1/runbox', { prId: pr.pr.id, solutionId: s.id, draftVersion: s.currentVersion }); navigate(`/runs/${r.id}/preview?tab=test`); }
    catch (e) { setError(e as ApiError); } finally { setOpening(null); }
  };
  if (q.isLoading) return <LoadingState label={t('proposing')} />;
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <>
      {error && <ErrorState error={error} />}
      {q.data!.map((s) => (
        <Section key={s.id} title={t('solution', { label: s.label, title: s.title || t('proposingTitle') })} actions={<Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap">{s.recommended && <StatusChip tone="success" label={t('recommended')} />}{s.author.kind === 'ai' ? <AgentIdentity role="fix_proposer" size={24} /> : <StatusChip tone="neutral" label={t('byUser', { name: s.author.name })} />}{s.accepted && <StatusChip tone="success" label={t('acceptedBy', { name: s.accepted.name })} />}<RunStatusChip value={s.status} />{s.stale && <StatusChip tone="warn" label={t('recheck')} />}</Stack>}>
          <SolutionBody s={s} />
          <AgentTrace subject={`solution:${s.id}`} pendingRole={s.status === 'Proposing' ? 'fix_proposer' : undefined} />
          {s.draft && <Box sx={{ my: 1.5 }}><Typography variant="subtitle2" sx={{ mb: 0.75 }}>{t('howFixWorks')}</Typography><SolutionDiagram solutionId={s.id} version={s.draft.version} canRedo={pr.access.state === 'operate'} /></Box>}
          <KeyValue items={[[t('scope'), s.scope.join(', ') || '—'], [t('acceptance'), s.acceptance.join('; ')], [t('draft'), s.draft ? t('draftValue', { version: s.draft.version, hash: s.draft.patchHash.slice(0, 12) }) : t('noDraft')]]} />
          {s.draft?.files.map((f: any) => <Box key={f.path} sx={{ mt: 1.5 }}><DiffView path={f.path} language={f.language} lines={f.diff} beforeLabel={t('before', { sha: shortSha(s.baseSha) })} afterLabel={t('after', { sha: s.label })} /></Box>)}
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 1 }}>
            {eligible && (canOperate ? <GlassButton disabled={!s.draft || opening === s.id} onClick={() => openRunbox(s)}>{opening === s.id ? t('opening') : t('openRunbox')}</GlassButton> : <StatusChip tone="neutral" label={t('runboxDenied')} />)}
            <GlassButton arrow={false} data-testid={`open-solution-${s.label}`} onClick={() => navigate(`${base}/fixes/${s.id}`)}>{t('openThread')}</GlassButton>
            <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center' }}>{t('comments', { count: s.comments })}</Typography>
          </Stack>
          <RegenerateSolution s={s} canEdit={pr.access.actions.includes('ai_edit')} onDone={() => q.refetch()} />
        </Section>
      ))}
      <Section title={t('others')}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('othersNote')}</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField label={t('instruction')} value={instruction} onChange={(e) => setInstruction(e.target.value)} />
          <GlassButton disabled={!pr.access.actions.includes('ai_edit') || propose.isPending} onClick={() => propose.mutate({ instruction }, { onSuccess: () => setInstruction('') })}>{t('request')}</GlassButton>
        </Stack>
        {propose.error && <ErrorState error={propose.error} />}
      </Section>
    </>
  );
}

function AgentTab({ d }: { d: any }) {
  const tz = useTz();
  const t = useTranslations('quality.finding');
  const navigate = useNavigate();
  const { data: pr, base } = usePr();
  const msgs = useApi<any[]>(`/v1/findings/${d.finding.id}/agent`, {
    refetchInterval: q => (q.state.data as any[])?.some(m => m.status === 'answering') ? 2000 : false,
  });
  const [text, setText] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const list = msgs.data ?? [];
  const lastAgent = [...list].reverse().find((m) => m.role === 'agent');
  const askedBefore = lastAgent ? [...list.slice(0, list.indexOf(lastAgent))].reverse().find((m) => m.role === 'user') : undefined;
  const requestChange = lastAgent?.status === 'done' && lastAgent.requestChange && dismissed !== lastAgent.id ? askedBefore?.text ?? null : null;
  const [error, setError] = useState<ApiError | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const propose = useAction<any, any>('post', `/v1/findings/${d.finding.id}/solutions`, [`/v1/findings/${d.finding.id}/solutions`]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [msgs.data, pending]);
  const send = async () => {
    const t = text.trim(); if (!t) return;
    setPending(t); setText(''); setError(null);
    try { await api.post<any>(`/v1/findings/${d.finding.id}/agent`, { text: t }); await msgs.refetch(); }
    catch (e) { setError(e as ApiError); } finally { setPending(null); }
  };
  return (
    <>
    <Section title={<AgentIdentity role="explainer" />}>
      <Box role="log" aria-live="polite" sx={{ maxHeight: 420, overflow: 'auto', mb: 1.5 }}>
        {(msgs.data ?? []).length === 0 && !pending && <Typography color="text.secondary">{t('agentHint')}</Typography>}
        {(msgs.data ?? []).map((m) => (
          <Box key={m.id} sx={(t) => ({ border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, p: 1.25, mb: 1, bgcolor: m.role === 'user' ? 'background.default' : 'background.paper' })}>
            {m.role === 'user' ? <Typography variant="caption" color="text.secondary">{t('you')} · {formatTime(m.createdAt, tz)}</Typography>
              : <AgentIdentity role="explainer" size={24}><Typography variant="caption" color="text.secondary">{formatTime(m.createdAt, tz)}</Typography></AgentIdentity>}
            {m.role === 'agent' && m.kind && <StatusChip sx={{ ml: 1 }} tone={m.kind === 'conclusion' ? 'success' : m.kind === 'request_change' ? 'info' : 'warn'} label={m.kind === 'conclusion' ? t('conclusion') : m.kind === 'request_change' ? t('changeRequest') : t('hypothesis')} />}
            {m.role === 'agent' ? <AgentText m={m} /> : <Typography sx={{ whiteSpace: 'pre-wrap' }}>{m.text}</Typography>}
            {JSON.parse(m.sources || '[]').map((s: any, i: number) => <Typography key={i} variant="caption" sx={{ fontFamily: 'monospace', mr: 1 }}>{s.path}:{s.line}</Typography>)}
          </Box>
        ))}
        {pending && <Box sx={{ p: 1.25, mb: 1 }}><Typography variant="caption" color="text.secondary">{t('sending')}</Typography><Typography>{pending}</Typography></Box>}
        <div ref={end} />
      </Box>
      {error && <ErrorState error={error} />}
      {requestChange && (
        <Alert severity="info" sx={{ mb: 1, borderRadius: 1 }} action={<Button color="inherit" disabled={propose.isPending} onClick={() => propose.mutate({ instruction: requestChange }, { onSuccess: (r) => { setDismissed(lastAgent?.id ?? null); navigate(`${base}/findings/${d.finding.id}?tab=solutions&new=${r.label}`); } })}>{t('newOption')}</Button>}>
          {t('changeNote')}
        </Alert>
      )}
      <Stack direction="row" spacing={1}>
        <TextField label={t('ask')} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <GlassButton onClick={send} disabled={!text.trim() || Boolean(pending) || !pr.access.actions.includes('ai_chat')}>{t('send')}</GlassButton>
      </Stack>
    </Section>
    <AgentTrace subject={`finding:${d.finding.id}`} pendingRole={pending || lastAgent?.status === 'answering' ? 'explainer' : undefined} />
    </>
  );
}

function PublishTab({ d }: { d: any }) {
  const { data: pr, base } = usePr();
  const t = useTranslations('quality.finding');
  const q = useApi<any[]>(`/v1/findings/${d.finding.id}/solutions?all=true`);
  const canPublish = pr.access.actions.includes('publish');
  return (
    <Section title={t('publishTitle')}>
      {!canPublish && <ErrorState error={{ code: 'action_denied', message: t('publishDenied') }} />}
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('publishSteps')}</Typography>
      {(q.data ?? []).map((s) => (
        <Stack key={s.id} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} sx={{ mb: 1 }}>
          <Typography sx={{ flex: 1 }}>{t('solutionLine', { label: s.label, title: s.title })}</Typography><RunStatusChip value={s.status} />
          <GlassButton size="small" component={RouterLink as any} to={`${base}/fixes/${s.id}/publish`} disabled={!canPublish}>{t('publishConditions')}</GlassButton>
        </Stack>
      ))}
    </Section>
  );
}

/** An agent reply: the streamed text while it is being written, then the saved answer. */
function AgentText({ m }: { m: any }) {
  const t = useTranslations('quality.finding');
  const live = useLiveText(m.status === 'answering' ? m.id : null);
  if (m.status === 'failed') return <Typography color="error" sx={{ whiteSpace: 'pre-wrap' }}>{t('answerFailed', { error: m.text })}</Typography>;
  if (m.status === 'answering') return <AiContent text={live} />;
  return <AiContent text={m.text} />;
}
