import { Alert, Box, Button, Card, Chip, Collapse, FormControlLabel, Stack, Switch, Tab, Tabs, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import ChevronRight from '@mui/icons-material/ChevronRight';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AgentTrace, DiffView, ErrorState, GlassButton, KeyValue, LoadingState, LogView, RunStatusChip, StatusChip, VisualEvidenceDetails, VmTerminal, terminalFromRunboxEvents, useIsMobile, shortSha, type LogLine } from '@prq/ui';
import { api, ApiError, useApi, useRunboxEvents, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { TrialInputs, type TrialField } from './TrialInputs';
import { RetryDecisionCard } from './RetryDecisionCard';
import { chatFrom } from './model';
import { ActivityPanel, ChatPanel, EnvPanel } from './Panels';
import { HttpTool, TerminalTool, WebTool, type RunboxDemo } from './Tools';
import { CodeErrorAlert, GuideCard, MocksTab, type GuideTarget } from './Guide';

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** RUN-05 · /runs/:id/preview?tab=config|test|data|mocks|logs&tool=web|terminal|http — owner-only server-side Runbox. */
export function Runbox() {
  const { id } = useParams();
  return <RunboxSession key={id} id={id} />;
}

function RunboxSession({ id }: { id: string | undefined }) {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'test';
  const mobile = useIsMobile();
  const navigate = useNavigate();
  const t = useTranslations('runbox');
  const q = useApi<any>(`/v1/runbox/${id}`);
  const ended = q.data?.session.status === 'Ended';
  const { events, connection, lostAt, catchUp } = useRunboxEvents(q.data ? id : undefined, !ended);
  const changes = useApi<any[]>(`/v1/runbox/${id}/changes`);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [expired, setExpired] = useState(false);
  const [sideOpen, setSideOpen] = useState(true);
  const [mobilePanel, setMobilePanel] = useState<string | null>(null);
  const [openChange, setOpenChange] = useState<string | null>(null);
  const [prefill, setPrefill] = useState<any>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [now, setNow] = useState(Date.now());
  const [settings, setSettings] = useState<any>(null);
  // Steps of the place-to-check the user opened; the preview runs them once the page has loaded.
  const [steps, setSteps] = useState<{ nonce: number; target: GuideTarget } | null>(null);
  useEffect(() => { if (q.data && !settings) setSettings(q.data.session.settings); }, [q.data, settings]);

  // Keep the view registered while it is open, and renew it immediately when the browser resumes it.
  const viewer = useMemo(() => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).slice(0, 64), []);
  useEffect(() => {
    if (!q.data || ended) return;
    let active = true;
    const mark = () => { active = true; };
    const onMsg = (e: MessageEvent) => { const preview = document.querySelector<HTMLIFrameElement>('iframe[data-testid="runbox-preview"]');
      if (preview && e.source === preview.contentWindow && e.origin === 'null' && e.data?.prqActivity) active = true; };
    const kinds = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    kinds.forEach((k) => window.addEventListener(k, mark, { capture: true, passive: true }));
    window.addEventListener('message', onMsg);
    const beat = async () => {
      const was = active; active = false;
      try {
        const r = await api.post<{ remainingSeconds: number; lastSeq: number }>(`/v1/runbox/${id}/heartbeat?viewer=${encodeURIComponent(viewer)}&active=${was}`);
        setRemaining(r.remainingSeconds);
        catchUp(r.lastSeq);
      }
      catch (e) { if ((e as ApiError).code === 'session_ended') { setExpired(true); q.refetch(); } }
    };
    beat(); const h = setInterval(beat, 15_000);
    const leave = () => navigator.sendBeacon?.(api.url(`/v1/runbox/${id}/close?viewer=${encodeURIComponent(viewer)}`));
    const resume = () => {
      if (document.visibilityState !== 'visible') return;
      active = true;
      void beat();
      void q.refetch();
    };
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('pageshow', resume);
    return () => {
      clearInterval(h);
      kinds.forEach((k) => window.removeEventListener(k, mark, { capture: true }));
      window.removeEventListener('message', onMsg);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('pageshow', resume);
      leave();   // leaving the Runbox screen (or this session) inside the app
    };
  }, [q.data?.session.id, ended]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setInterval(() => { setNow(Date.now()); setRemaining((r) => (r == null ? r : Math.max(0, r - 1))); }, 1000); return () => clearInterval(t); }, []);
  useEffect(() => { if (events.some((e) => e.type === 'session.ended')) { setExpired(true); q.refetch(); } }, [events.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const starts = events.filter(e => e.type === 'env.ready').length;
  useEffect(() => { if (starts) q.refetch(); }, [starts]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (events.length) changes.refetch(); }, [events.filter((e) => e.channel === 'activity').length]); // eslint-disable-line react-hooks/exhaustive-deps

  const envVersion = useMemo(() => Math.max(q.data?.session.workspaceVersion ?? 1, ...events.map((e) => e.version)), [events, q.data]);
  const envStatus = useMemo(() => {
    const states: Record<string, string> = {
      'env.ready': 'Ready', 'env.hot_reload': 'Ready', 'env.restarting': 'Restarting', 'env.failed': 'Failed', 'env.preparing': 'Starting',
      'env.setup': 'Starting', 'env.diagnosing': 'Restarting', 'env.repaired': 'Restarting', 'env.inputs_required': 'WaitingInput', 'env.decision_required': 'WaitingDecision', 'env.decision_made': 'Restarting', 'env.code_error': 'Failed', 'env.unresolved': 'Failed',
    };
    const last = [...events].reverse().find((e) => states[e.type]);
    if (!last || (q.data?.session.lastSeq ?? 0) > last.seq) return q.data?.session.status ?? 'Starting';
    return states[last.type];
  }, [events, q.data]);
  // Reload after a successful start, including resumes at the same workspace version.
  const reloadKey = useMemo(() => events.filter(e => e.type === 'env.ready' || e.type === 'env.hot_reload').length, [events]);
  const guideVersion = useMemo(() => events.filter((e) => e.type === 'guide.ready' || e.type === 'guide.failed').length, [events]);
  const mockVersion = useMemo(() => events.filter((e) => e.type === 'mock.scenario' || e.type === 'guide.applied').length, [events]);

  // The demo frame: once the app is ready (and after each restart, e.g. a Trước/Sau switch) replay the reproducing test's steps.
  const demo: RunboxDemo | null = q.data?.session.demo?.route ? q.data.session.demo : null;
  const demoRanAt = useRef(0);
  useEffect(() => {
    if (!demo || envStatus !== 'Ready' || !demo.steps?.length || demoRanAt.current === reloadKey + 1) return;
    demoRanAt.current = reloadKey + 1;
    setSteps({ nonce: Date.now(), target: { id: 'demo', kind: 'demo', mocks: {}, route: demo.route, title: demo.scenario ?? demo.title,
      steps: demo.steps.map((x) => ({ action: x.action, selector: x.selector ?? null, value: x.value ?? x.text ?? null, note: x.name ?? null })) } });
  }, [envStatus, reloadKey, demo?.route]); // eslint-disable-line react-hooks/exhaustive-deps
  const [switching, setSwitching] = useState(false);
  const switchSide = async (side: 'before' | 'after') => {
    setSwitching(true); setError(null);
    try { await api.post(`/v1/runbox/${id}/demo/side`, { side }); await q.refetch(); }
    catch (e) { setError(e as ApiError); }
    finally { setSwitching(false); }
  };

  const saveSettings = useCallback(async (s: any) => { setSettings(s); try { await api.patch(`/v1/runbox/${id}`, s); } catch (e) { setError(e as ApiError); } }, [id]);
  const act = async (fn: () => Promise<unknown>) => { setError(null); try { await fn(); changes.refetch(); } catch (e) { setError(e as ApiError); } };

  if (q.isLoading) return <LoadingState label={t('opening')} />;
  if (q.error) return <ErrorState error={q.error} />;
  const s = q.data.session; const cfg = q.data.config;
  const solutionPart = s.solutionLabel ? t('solution', { label: s.solutionLabel }) : s.findingCode ? t('finding', { code: s.findingCode }) : '';
  const label = s.prNumber ? t('label', { pr: s.prNumber, solution: solutionPart }) : t('trial.branch');
  const configured = s.dataMode === 'configured';
  const requested = [...events].reverse().find(e => e.type === 'env.inputs_required');
  const inputs: TrialField[] = requested?.payload.fields ?? [];
  const asked = [...events].reverse().find(e => e.type === 'env.decision_required');
  const decision = asked?.payload.decision ?? q.data.decision;
  const failure = envStatus === 'Failed' ? [...events].reverse().find(e => ['env.failed', 'env.code_error', 'env.unresolved'].includes(e.type)) : undefined;
  const reopen = async () => {
    await act(async () => {
      if (!ended) await api.post(`/v1/runbox/${id}/stop`);
      const source = { prId: s.prId, findingId: s.findingId ?? undefined, solutionId: s.solutionId ?? undefined, draftVersion: s.draftVersion ?? undefined };
      // Personal configuration may be switched off since this session opened: reopen it with synthetic data then.
      const allowed = configured ? (await api.get<{ configuredAllowed: boolean }>('/v1/runbox/policy').catch(() => ({ configuredAllowed: false }))).configuredAllowed : false;
      const dataMode = configured && !allowed ? 'mock' : s.dataMode;
      const r = await api.post<{ id: string }>('/v1/runbox', { ...source, dataMode, confirm: dataMode === 'configured' });
      navigate(`/runs/${r.id}/preview?tab=test`);
    });
  };
  const tools: string[] = s.tools;
  const tool = params.get('tool') ?? tools[0] ?? 'web';
  const lostSeconds = lostAt ? Math.round((now - lostAt) / 1000) : 0;

  if (ended || expired) {
    const reasonKey = ['expired', 'heartbeat_lost', 'tab_closed', 'left', 'idle', 'stopped_by_owner', 'runner_restarted'].includes(s.endReason) ? s.endReason : 'other';
    return (
      <Card sx={{ p: 2.25 }} data-screen="STA-07">
        <Typography variant="h2" component="h1">{t('ended.title', { code: s.code })}</Typography>
        <Typography sx={{ my: 1 }}>{t('ended.body', { reason: t(`ended.reason.${reasonKey}` as any) })}</Typography>
        {error && <ErrorState error={error} />}
        <Stack direction="row" spacing={1}><GlassButton onClick={reopen}>{t('ended.reopen')}</GlassButton><Button onClick={() => navigate(s.prId ? `/quality/${s.prId}` : `/projects/${s.repoId}`)}>{t(s.prId ? 'ended.backToPr' : 'trial.backToProject')}</Button></Stack>
      </Card>
    );
  }

  const openFromPanel = (c: string) => { setOpenChange(c); setParams({ tab: 'mocks' }); };
  const activityPanel = <ActivityPanel events={events} onOpenChange={openFromPanel} />;
  const envPanel = <EnvPanel events={events} status={envStatus} version={envVersion} />;
  const chatPanel = !configured && (
    <ChatPanel events={events} sessionLabel={s.prNumber ? t('chatLabel', { pr: s.prNumber, solution: solutionPart, code: s.code }) : `${s.code} · ${t('trial.branch')}`} disabled={connection === 'closed'} onOpenChange={openFromPanel}
      onSend={async (t) => { await act(() => api.post(`/v1/runbox/${id}/chat`, { text: t })); }} />
  );

  return (
    <Box data-screen="RUN-05">
      <Card sx={{ p: { xs: 1.75, sm: 2.25 }, mb: 2 }}>
        <Typography variant="h2" component="h1">{s.code} · {t(`tab.${tab as 'config' | 'test' | 'data' | 'mocks' | 'logs'}`)}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{label}</Typography>
        <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
          <StatusChip tone={(remaining ?? 999) < 120 ? 'warn' : 'info'} label={t('remaining', { time: fmt(remaining ?? s.remainingSeconds) })} />
          <RunStatusChip value={envStatus} /><Chip size="small" label={`v${envVersion}`} /><Chip size="small" label={`commit ${shortSha(s.commitSha)}`} />
          <StatusChip tone={connection === 'open' ? 'success' : connection === 'closed' ? 'neutral' : 'warn'} label={t(`connection.${connection}`)} />
          <GlassButton size="small" onClick={() => act(() => api.post(`/v1/runbox/${id}/stop`)).then(() => q.refetch())}>{t('stop')}</GlassButton>
        </Stack>
      </Card>
      {demo && (
        <Card sx={{ p: { xs: 1.5, sm: 2 }, mb: 2 }} data-testid="runbox-demo">
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} justifyContent="space-between">
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="overline" color="text.secondary">{t('demo.label')}</Typography>
              <Typography variant="h3" component="h2" sx={{ overflowWrap: 'anywhere' }}>{demo.title}</Typography>
              {demo.scenario && <Typography variant="body2" color="text.secondary">{t('demo.scenario', { name: demo.scenario })}</Typography>}
            </Box>
            {demo.side && (
              <Stack spacing={0.5} alignItems={{ sm: 'flex-end' }}>
                <ToggleButtonGroup size="small" exclusive value={demo.side} disabled={switching || envStatus !== 'Ready'} onChange={(_, v) => v && v !== demo.side && switchSide(v)} aria-label={t('demo.compare')}>
                  <ToggleButton value="before" data-testid="demo-before">{t('demo.before')}</ToggleButton>
                  <ToggleButton value="after" data-testid="demo-after">{t('demo.after')}</ToggleButton>
                </ToggleButtonGroup>
                <Typography variant="caption" color="text.secondary">{switching ? t('demo.switching') : t(demo.side === 'before' ? 'demo.showingBefore' : 'demo.showingAfter')}</Typography>
              </Stack>
            )}
          </Stack>
        </Card>
      )}
      {connection === 'reconnecting' && lostSeconds >= 2 && <Alert severity="warning" sx={{ mb: 2, borderRadius: 1 }} data-screen="STA-06">{t('lost', { seconds: lostSeconds })}</Alert>}
      {error && <ErrorState error={error} />}
      {failure && <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" onClick={reopen}>{t('trial.retry')}</Button>}>{failure.payload.message ?? t('trial.failed')}</Alert>}
      {envStatus === 'WaitingDecision' && decision && <RetryDecisionCard key={asked?.seq ?? decision.since} id={id!} decision={decision} />}
      {envStatus === 'WaitingInput' && inputs.length > 0 && <TrialInputs key={requested?.seq} id={id!} fields={inputs} />}
      <Tabs value={tab} onChange={(_, v) => setParams({ tab: v, ...(v === 'test' ? { tool } : {}) })} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2 }} aria-label={t('tab.label')}>
        {(['config', 'test', 'data', 'mocks', 'vm', 'logs'] as const).filter(k => !configured || k !== 'data' && k !== 'mocks').map((k) => <Tab key={k} value={k} label={t(`tab.${k}`)} data-testid={`runbox-tab-${k}`} />)}
      </Tabs>
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <CodeErrorAlert events={events} onAskFix={(text) => act(() => api.post(`/v1/runbox/${id}/chat`, { text }))} />
          {tab === 'test' && (
            <>
              {!configured && <GuideCard sessionId={id!} ready={envStatus === 'Ready'} guideVersion={guideVersion}
                onApplied={(next, target) => { setSettings(next); setSteps({ nonce: Date.now(), target }); setParams({ tab: 'test', tool: 'web' }); }} />}
              <ToggleButtonGroup size="small" exclusive value={tool} onChange={(_, v) => v && setParams({ tab: 'test', tool: v })} sx={{ mb: 1.5 }} aria-label={t('tools')}>
                {tools.includes('web') && <ToggleButton value="web">Web</ToggleButton>}
                {tools.includes('terminal') && <ToggleButton value="terminal">Terminal</ToggleButton>}
                {tools.includes('http') && <ToggleButton value="http">HTTP</ToggleButton>}
              </ToggleButtonGroup>
              {tool === 'web' && settings && <WebTool sessionId={id!} previewBase={s.previewBase} routes={cfg.routes} viewports={cfg.viewports} settings={settings} saveSettings={saveSettings} envVersion={envVersion} reloadKey={reloadKey} status={envStatus} steps={steps} privateTrial={configured} demo={demo} />}
              {tool === 'terminal' && <TerminalTool sessionId={id!} events={events} disabled={envStatus === 'Starting'} />}
              {tool === 'http' && settings && <HttpTool sessionId={id!} events={events} prefill={prefill} disabled={envStatus !== 'Ready'} settings={settings} saveSettings={saveSettings} />}
            </>
          )}
          {tab === 'mocks' && <TestMock id={id!} changes={changes.data ?? []} scenarios={q.data.scenarios} events={events} openChange={openChange} act={act}
            onUseRequest={(r) => { setPrefill({ ...r }); setParams({ tab: 'test', tool: 'http' }); }} />}
          {tab === 'data' && <MocksTab sessionId={id!} ready={envStatus === 'Ready'} refreshKey={mockVersion} />}
          {tab === 'vm' && <VmTerminal lines={terminalFromRunboxEvents(events)} live={['Starting', 'Restarting'].includes(envStatus)} height={560} />}
          {tab === 'logs' && <Logs events={events} />}
          <AgentTrace subject={`runbox:${id}`} defaultOpen={tab === 'logs'}
            pendingRole={['Starting', 'Restarting'].includes(envStatus) ? 'runbox_env' : chatFrom(events).typing ? 'fix_proposer' : undefined} />
          {tab === 'config' && settings && <Config cfg={cfg} s={s} settings={settings} saveSettings={saveSettings} />}
          {mobile && (
            <Box sx={{ mt: 2 }}>
              <ToggleButtonGroup size="small" exclusive value={mobilePanel} onChange={(_, v) => setMobilePanel(v)} fullWidth aria-label={t('panels')}>
                {(['chat', 'activity', 'env'] as const).filter(k => !configured || k !== 'chat').map((k) => <ToggleButton key={k} value={k}>{t(`panel.${k}`)}</ToggleButton>)}
              </ToggleButtonGroup>
              <Collapse in={Boolean(mobilePanel)} sx={{ mt: 1.5 }}>
                {mobilePanel === 'chat' && chatPanel}
                {mobilePanel === 'activity' && activityPanel}
                {mobilePanel === 'env' && envPanel}
              </Collapse>
            </Box>
          )}
        </Box>
        {!mobile && (
          <Box sx={{ width: sideOpen ? 340 : 40, flexShrink: 0, transition: 'width .2s' }}>
            <Button size="small" onClick={() => setSideOpen((o) => !o)} aria-label={sideOpen ? t('collapse') : t('expand')} sx={{ minWidth: 0, mb: 1 }}>{sideOpen ? <ChevronRight /> : <ChevronLeft />}</Button>
            {sideOpen && <>{activityPanel}{envPanel}{chatPanel}</>}
          </Box>
        )}
      </Box>
    </Box>
  );
}

function TestMock({ id, changes, scenarios, events, openChange, act, onUseRequest }: { id: string; changes: any[]; scenarios: any[]; events: any[]; openChange: string | null; act: (fn: () => Promise<unknown>) => Promise<void>; onUseRequest: (r: any) => void }) {
  const t = useTranslations('runbox.mocks');
  const results = events.filter((e) => e.type === 'scenario.finished').slice(-12).reverse();
  return (
    <>
      <Card sx={{ p: 1.75, mb: 2 }}>
        <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap" sx={{ mb: 1 }}>
          <Typography variant="h3" component="h2" sx={{ flex: 1 }}>{t('scenarios')}</Typography>
          <GlassButton size="small" onClick={() => act(() => api.post(`/v1/runbox/${id}/rerun`, {}))}>{t('rerunAll')}</GlassButton>
        </Stack>
        <Typography variant="body2" color="text.secondary">{scenarios.map((s) => s.name).join(' · ')}{t('alsoTests')}</Typography>
        {results.map((e) => <Box key={e.seq} sx={{ mt: 0.75 }}>
          <Stack direction="row" spacing={1} alignItems="center"><Chip size="small" label={`v${e.version}`} /><Typography variant="body2" sx={{ flex: 1 }}>{e.payload.name}</Typography><RunStatusChip value={e.payload.status} /></Stack>
          {e.payload.visual && <VisualEvidenceDetails visual={e.payload.visual} />}
        </Box>)}
      </Card>
      {changes.length === 0 && <Card sx={{ p: 1.75 }}><Typography color="text.secondary">{t('empty')}</Typography></Card>}
      {changes.slice().reverse().map((c) => (
        <Card key={c.id} sx={(t) => ({ p: 1.75, mb: 1.5, borderColor: openChange === c.id ? t.palette.primary.main : undefined })} data-change={c.code}>
          <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap" sx={{ mb: 1 }}>
            <Typography variant="subtitle1" sx={{ flex: 1 }}>{c.code} · {c.title}</Typography>
            <StatusChip tone="neutral" label={t.has(`kind.${c.kind}` as any) ? t(`kind.${c.kind}` as any) : c.kind} />
            <StatusChip tone={c.status === 'Applied' ? 'success' : c.status === 'Reverted' ? 'neutral' : 'info'} label={c.status === 'Applied' ? t('applied', { version: c.appliedVersion }) : c.status === 'Reverted' ? t('reverted') : c.status === 'Discarded' ? t('discarded') : t('proposed')} />
          </Stack>
          {c.files.map((f: any) => <DiffView key={f.path} path={f.path} lines={f.diff} language={f.path.split('.').pop()} beforeLabel={t('current')} afterLabel={t('draft')} defaultMode="unified" />)}
          {c.request && <Box component="pre" sx={{ bgcolor: '#0b1626', color: '#e6eef8', p: 1, borderRadius: 1, overflow: 'auto', fontSize: 13 }}>{c.request.method} {c.request.path}{'\n'}{c.request.body}</Box>}
          <Stack direction="row" spacing={1}>
            {c.kind === 'request' ? <GlassButton size="small" onClick={() => onUseRequest(c.request)}>{t('openHttp')}</GlassButton> : c.status === 'Applied'
              ? <Button size="small" onClick={() => act(() => api.post(`/v1/runbox/${id}/changes/${c.id}/revert`))}>{t('revert')}</Button>
              : c.status === 'Proposed' && <GlassButton size="small" data-testid={`apply-${c.code}`} onClick={() => act(() => api.post(`/v1/runbox/${id}/changes/${c.id}/apply`))}>{t('apply')}</GlassButton>}
            {c.status === 'Proposed' && <Button size="small" color="inherit" onClick={() => act(() => api.post(`/v1/runbox/${id}/changes/${c.id}/discard`))}>{t('discard')}</Button>}
          </Stack>
        </Card>
      ))}
    </>
  );
}

function Logs({ events }: { events: any[] }) {
  const t = useTranslations('runbox.logs');
  const tz = useTz();
  const lines: LogLine[] = events.flatMap((e): LogLine[] => (line(e)).map((l) => ({ ...l, createdAt: e.createdAt })));
  function line(e: any): LogLine[] {
    if (e.type === 'env.output') return [{ id: e.seq, source: e.payload.stream, level: e.payload.stream === 'stderr' ? 'warn' : 'info', text: `[${e.payload.source}] ${e.payload.text}`, version: `v${e.version}` }];
    if (e.type === 'log') return [{ id: e.seq, source: e.payload.source, level: e.payload.level, text: e.payload.text, scenario: e.payload.scenario, version: `v${e.version}` }];
    if (e.type === 'terminal.output') return [{ id: e.seq, source: e.payload.stream, level: e.payload.stream === 'stderr' ? 'warn' : 'info', text: `[terminal] ${e.payload.text}`, version: `v${e.version}` }];
    if (e.type === 'http.exchange') return [{ id: e.seq, source: 'http', level: e.payload.response.status >= 400 ? 'warn' : 'info', text: `${e.payload.request.method} ${e.payload.request.path} → ${e.payload.response.status} (${e.payload.response.timeMs} ms)`, version: `v${e.version}` }];
    if (e.channel === 'env' && e.type.startsWith('env.')) return [{ id: e.seq, source: 'system', agentRole: ['env.setup', 'env.profile', 'env.diagnosing', 'env.repaired', 'env.code_error'].includes(e.type) ? 'runbox_env' : undefined, level: ['env.failed', 'env.code_error', 'env.unresolved'].includes(e.type) ? 'error' : e.type === 'env.repaired' ? 'warn' : 'info', text: e.payload.message ?? e.type, version: `v${e.version}` }];
    if (e.channel === 'activity') return [{ id: e.seq, source: 'activity', agentRole: e.type.startsWith('agent.') ? 'fix_proposer' : e.type.startsWith('guide.') ? 'runbox_env' : undefined, level: e.payload.status === 'failed' ? 'error' : 'info', text: `${e.type} ${e.payload.tool ?? e.payload.name ?? e.payload.title ?? e.payload.path ?? ''} ${e.payload.status ?? ''}`, version: `v${e.version}` }];
    return [];
  }
  return <Card sx={{ p: 1.75 }}><Typography variant="h3" component="h2" sx={{ mb: 1 }}>{t('title')}</Typography><LogView lines={lines} height={520} empty={t('empty')} timeZone={tz} /></Card>;
}

function Config({ cfg, s, settings, saveSettings }: { cfg: any; s: any; settings: any; saveSettings: (x: any) => void }) {
  const t = useTranslations('runbox.config');
  return (
    <Card sx={{ p: 1.75 }}>
      <KeyValue items={[
        [t('source'), `${t('sourceValue', { sha: shortSha(cfg.source.commit) })}${cfg.source.solution ? t('withSolution', { solution: cfg.source.solution, version: cfg.source.draftVersion }) : ''}`],
        [t('tools'), s.tools.join(', ')], [t('start'), cfg.startCommand], [t('build'), cfg.buildCommand ?? t('noBuild')], [t('readiness'), cfg.readinessPath],
        [t('hot'), cfg.hotReloadGlobs.join(', ')], [t('routes'), cfg.routes.join(', ')], [t('viewports'), cfg.viewports.map((v: number[]) => v.join('×')).join(', ')],
        [t('resources'), t('resourcesValue', { cpu: cfg.resources.cpuSeconds, ram: cfg.resources.memoryMb, cmd: cfg.resources.commandTimeoutSeconds })],
        [t('network'), cfg.network === 'none' ? t('noNetwork') : cfg.network], [t('evidence'), cfg.evidencePolicy],
      ]} />
      <Stack sx={{ mt: 1.5 }}>
        <FormControlLabel control={<Switch checked={settings.rerunOnChange} onChange={(e) => saveSettings({ ...settings, rerunOnChange: e.target.checked })} />} label={t('rerun')} />
        <FormControlLabel control={<Switch checked={settings.autoResendWrites} disabled={!cfg.allowWriteResend} onChange={(e) => saveSettings({ ...settings, autoResendWrites: e.target.checked })} />} label={`${t('resend')}${cfg.allowWriteResend ? '' : t('resendBlocked')}`} />
      </Stack>
    </Card>
  );
}
