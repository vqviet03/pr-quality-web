import { Alert, Box, Button, Card, Chip, FormControl, IconButton, InputLabel, MenuItem, Select, Stack, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import Lock from '@mui/icons-material/Lock';
import ArrowBack from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import Refresh from '@mui/icons-material/Refresh';
import PhotoCamera from '@mui/icons-material/PhotoCamera';
import Terminal from '@mui/icons-material/Terminal';
import OpenInNew from '@mui/icons-material/OpenInNew';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError, type RunboxEvent } from '@prq/api';
import { ErrorState, StatusChip, useIsMobile } from '@prq/ui';
import { useTranslations } from '@prq/i18n';

/** Web: the real app at the chosen route inside an iframe, scaled to fit the container so it never clips on mobile. */
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type StepMessages = { notFound: (n: number, selector: string, label: string) => string; done: (n: number, label: string) => string; failed: (n: number, error: string) => string; unreachable: string };

const loaded = (frame: HTMLIFrameElement) => new Promise<void>((resolve) => {
  const done = () => { frame.removeEventListener('load', done); resolve(); };
  frame.addEventListener('load', done);
  setTimeout(done, 15_000);
});

let commandId = 0;
const previewPorts = new WeakMap<HTMLIFrameElement, MessagePort>();
type PreviewStep = { action: string; selector?: string | null; value?: string | null; note?: string | null };

/** The scoped demo of a Runbox session: the screen the finding was reproduced on and the element its test checked. */
export interface RunboxDemo {
  route: string; viewport: number[]; focus?: string | null; title: string; scenario?: string | null; side?: 'before' | 'after' | null;
  steps?: { action: string; selector?: string | null; value?: string | null; text?: string | null; name?: string | null }[] | null;
}

function sendPreviewCommand(frame: HTMLIFrameElement | null, action: string) {
  if (frame) previewPorts.get(frame)?.postMessage({ prqPreviewCommand: { action } });
}

async function runPreviewCommand(frame: HTMLIFrameElement, step: PreviewStep): Promise<string> {
  for (let i = 0; i < 10 && !previewPorts.has(frame) && frame.isConnected; i++) await sleep(100);
  const port = previewPorts.get(frame);
  if (!port) return 'error';
  const id = ++commandId;
  return new Promise((resolve) => {
    const finish = (result: string) => {
      port.removeEventListener('message', onMessage);
      clearTimeout(timeout);
      resolve(result);
    };
    const onMessage = (e: MessageEvent) => {
      const response = e.data?.prqPreviewResult;
      if (response?.id === id) finish(response.result);
    };
    const timeout = setTimeout(() => finish('error'), 4000);
    port.addEventListener('message', onMessage);
    port.postMessage({ prqPreviewCommand: { ...step, id } });
  });
}

function previewUrl(base: string, route: string) {
  const root = new URL(base, window.location.origin);
  const target = new URL('./' + route.replace(/^\/+/, ''), root);
  return target.origin === root.origin && target.pathname.startsWith(root.pathname) ? target.href : root.href;
}

async function runSteps(frame: HTMLIFrameElement, base: string, steps: PreviewStep[], log: (level: string, text: string) => void, m: StepMessages) {
  for (const [i, s] of steps.entries()) {
    if (!frame.isConnected) return;
    const label = s.note ?? `${s.action} ${s.selector ?? ''}`;
    if (s.action === 'wait') {
      await sleep(Math.min(Number(s.value) || 500, 10_000));
    } else if (s.action === 'goto') {
      const next = loaded(frame);
      previewPorts.get(frame)?.close();
      previewPorts.delete(frame);
      frame.src = previewUrl(base, s.value ?? '/');
      await next;
    } else {
      const result = await runPreviewCommand(frame, s);
      if (result === 'missing') { log('error', m.notFound(i + 1, s.selector ?? '', label)); continue; }
      if (result !== 'done') { log('error', m.failed(i + 1, m.unreachable)); continue; }
      await sleep(250);
    }
    log('info', m.done(i + 1, label));
  }
}

export function WebTool({ sessionId, previewBase, routes, viewports, settings, saveSettings, envVersion, reloadKey, status, steps, privateTrial, demo }: {
  sessionId: string; previewBase: string; routes: string[]; viewports: number[][]; settings: any; saveSettings: (s: any) => void; envVersion: number; reloadKey: number; status: string;
  privateTrial?: boolean;
  demo?: RunboxDemo | null;
  steps?: { nonce: number; target: { route: string; title: string; steps: { action: string; selector?: string | null; value?: string | null; note?: string | null }[] } } | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [width, setWidth] = useState(0);
  const [route, setRoute] = useState<string>(settings.route ?? routes[0] ?? '/');
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [lines, setLines] = useState<{ level: string; text: string; v: number }[]>([]);
  const [shot, setShot] = useState<string | null>(null);
  // Scope of the demo frame: only the checked component, or the whole (locked) screen.
  const [view, setView] = useState<'component' | 'route'>(demo?.focus ? 'component' : 'route');
  const [scope, setScope] = useState<{ view: string; found: boolean } | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const t = useTranslations('runbox.web');
  const mobile = useIsMobile();
  // On a phone, start with the narrow viewport so the app is shown at 1:1 instead of a tiny scaled desktop.
  const [vw, vh] = (mobile && (settings.viewport?.[0] ?? 1280) > 600 ? viewports.find((v) => v[0] <= 430) : null) ?? settings.viewport ?? [1280, 800];
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth)); ro.observe(el); setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const current = frame.current;
      if (!current || e.source !== current.contentWindow || e.origin !== 'null') return;
      if (e.data?.prqPreviewReady === previewBase && e.ports[0]) {
        previewPorts.get(current)?.close();
        previewPorts.set(current, e.ports[0]);
        e.ports[0].start();
      }
      const sc = e.data?.prqScope;
      if (sc && typeof sc === 'object') {
        if (typeof sc.blocked === 'string') setBlocked(sc.blocked);
        if (typeof sc.view === 'string') { setScope({ view: sc.view, found: !!sc.found }); if (!sc.found) setView('route'); }
      }
      if (e.data?.prqConsole && typeof e.data.text === 'string')
        setLines((l) => [...l.slice(-199), { level: e.data.level, text: e.data.text, v: envVersion }]);
    };
    window.addEventListener('message', onMsg); return () => window.removeEventListener('message', onMsg);
  }, [envVersion, previewBase]);
  // A place-to-check sets the route (and viewport) through the session settings; follow it.
  useEffect(() => { if (settings.route && settings.route !== route) setRoute(settings.route); }, [settings.route]); // eslint-disable-line react-hooks/exhaustive-deps
  const ranFor = useRef<number | null>(null);
  const changeView = (v: 'component' | 'route') => { setView(v); frame.current?.contentWindow?.postMessage({ prqScopeView: v }, '*'); };
  const onFrameLoad = () => {
    setScope(null); setBlocked(null);
    if (demo?.focus && view === 'route') frame.current?.contentWindow?.postMessage({ prqScopeView: 'route' }, '*');
    if (!steps || route !== steps.target.route || status !== 'Ready' || ranFor.current === steps.nonce || !frame.current) return;
    ranFor.current = steps.nonce;
    setLines((l) => [...l.slice(-199), { level: 'info', text: `▶ ${steps.target.title}`, v: envVersion }]);
    void runSteps(frame.current, previewBase, steps.target.steps, (level, text) => setLines((l) => [...l.slice(-199), { level, text, v: envVersion }]), {
      notFound: (n, selector, label) => t('step.notFound', { n, selector, label }), done: (n, label) => t('step.done', { n, label }),
      failed: (n, error) => t('step.failed', { n, error }), unreachable: t('step.unreachable'),
    });
    if (steps.target.steps.length > 0) setConsoleOpen(true);
  };
  const scale = width > 0 ? Math.min(1, width / vw) : 1;
  const src = previewUrl(previewBase, route);
  const ready = status === 'Ready';
  const screenshot = async () => { await api.post(`/v1/runbox/${sessionId}/screenshot`, { route, viewport: [vw, vh] }); setShot(t('screenshotSent')); };
  return (
    <Card sx={{ p: { xs: 1, sm: 1.5 } }} component="section" aria-label={t('label')}>
      <Stack direction="row" spacing={0.5} alignItems="center" useFlexGap flexWrap="wrap" sx={{ mb: 0.75 }}>
        <Tooltip title={t('back')}><IconButton size="small" aria-label={t('back')} onClick={() => sendPreviewCommand(frame.current, 'back')}><ArrowBack fontSize="small" /></IconButton></Tooltip>
        <Tooltip title={t('forward')}><IconButton size="small" aria-label={t('forward')} onClick={() => sendPreviewCommand(frame.current, 'forward')}><ArrowForwardIcon fontSize="small" /></IconButton></Tooltip>
        <Tooltip title={t('reload')}><IconButton size="small" aria-label={t('reload')} onClick={() => sendPreviewCommand(frame.current, 'reload')}><Refresh fontSize="small" /></IconButton></Tooltip>
        <FormControl size="small" sx={{ minWidth: 150, flex: 1 }}>
          <InputLabel id="rb-route">{t('route')}</InputLabel>
          <Select labelId="rb-route" label={t('route')} value={route} disabled={!!demo} data-testid="runbox-route" onChange={(e) => { setRoute(e.target.value); saveSettings({ ...settings, route: e.target.value }); }}>{[...new Set([...routes, route])].map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}</Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 130 }}>
          <InputLabel id="rb-vp">{t('viewport')}</InputLabel>
          <Select labelId="rb-vp" label={t('viewport')} value={`${vw}x${vh}`} onChange={(e) => saveSettings({ ...settings, viewport: e.target.value.split('x').map(Number) })}>{viewports.map((v) => <MenuItem key={v.join('x')} value={v.join('x')}>{v[0]} × {v[1]}</MenuItem>)}</Select>
        </FormControl>
      </Stack>
      {demo && (
        <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap" sx={{ mb: 1 }} data-testid="runbox-demo-scope">
          <Chip size="small" icon={<Lock fontSize="small" />} label={t('demo.locked', { route: demo.route })} />
          {demo.focus && (
            <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, v) => v && changeView(v)} aria-label={t('demo.view')}>
              <ToggleButton value="component" data-testid="demo-view-component">{t('demo.component')}</ToggleButton>
              <ToggleButton value="route" data-testid="demo-view-route">{t('demo.route')}</ToggleButton>
            </ToggleButtonGroup>
          )}
          {demo.focus && scope && !scope.found && <Typography variant="caption" color="text.secondary">{t('demo.notFound')}</Typography>}
        </Stack>
      )}
      {blocked && <Alert severity="info" onClose={() => setBlocked(null)} sx={{ mb: 1, borderRadius: 1 }}>{t('demo.blocked', { path: blocked })}</Alert>}
      <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap" sx={{ mb: 1 }}>
        <Typography variant="caption" color="text.secondary">{t('info', { w: vw, h: vh, scale: scale < 1 ? t('scaled', { percent: Math.round(scale * 100) }) : '', version: envVersion })}</Typography>
        {!privateTrial && <Button size="small" startIcon={<PhotoCamera />} onClick={screenshot} disabled={!ready}>{t('screenshot')}</Button>}
        {!privateTrial && <Button size="small" startIcon={<Terminal />} onClick={() => setConsoleOpen((o) => !o)}>{t('console', { count: lines.length })}</Button>}
        <Button size="small" startIcon={<OpenInNew />} href={src} target="_blank" rel="noopener noreferrer">{t('openTab')}</Button>
      </Stack>
      {shot && <Alert severity="info" onClose={() => setShot(null)} sx={{ mb: 1, borderRadius: 1 }}>{shot}</Alert>}
      <Box ref={box} sx={{ width: '100%', overflow: 'hidden' }}>
        <Box sx={(t) => ({ width: vw * scale, height: vh * scale, border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, overflow: 'hidden', position: 'relative', bgcolor: '#fff', mx: 'auto' })}>
          {!ready && <Box sx={{ position: 'absolute', inset: 0, zIndex: 1, display: 'grid', placeItems: 'center', bgcolor: 'rgba(237,245,255,0.85)' }}><StatusChip tone={status === 'Failed' ? 'error' : 'info'} label={status === 'Failed' ? t('failed') : status === 'Restarting' ? t('restarting') : t('starting')} /></Box>}
          <iframe ref={frame} key={`${reloadKey}-${route}-${steps?.nonce ?? 0}`} title={t('iframe')} src={src} data-testid="runbox-preview" sandbox="allow-scripts allow-forms" referrerPolicy="no-referrer" onLoad={onFrameLoad}
            style={{ width: vw, height: vh, border: 0, transform: `scale(${scale})`, transformOrigin: '0 0', display: 'block' }} />
        </Box>
      </Box>
      {consoleOpen && (
        <Box sx={{ mt: 1, maxHeight: 180, overflow: 'auto', bgcolor: '#172d47', color: '#e6eef8', borderRadius: 1, p: 1, fontFamily: 'monospace', fontSize: 12 }} role="log">
          {lines.length === 0 ? t('noConsole') : lines.map((l, i) => <div key={i} style={{ color: l.level === 'error' ? '#ffa198' : l.level === 'warn' ? '#ffd58a' : undefined }}>v{l.v} [{l.level}] {l.text}</div>)}
        </Box>
      )}
    </Card>
  );
}

/** Terminal: remote commands in the isolated workspace (no network, unprivileged user, time and resource limits). */
export function TerminalTool({ sessionId, events, disabled }: { sessionId: string; events: RunboxEvent[]; disabled: boolean }) {
  const [cmd, setCmd] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [idx, setIdx] = useState(-1);
  const [error, setError] = useState<ApiError | null>(null);
  const out = useRef<HTMLDivElement>(null);
  const t = useTranslations('runbox.terminal');
  const lines = useMemo(() => events.filter((e) => e.type.startsWith('terminal.')), [events]);
  useEffect(() => { out.current?.scrollTo({ top: out.current.scrollHeight }); }, [lines.length]);
  const run = async () => {
    const c = cmd.trim(); if (!c) return;
    setHistory((h) => [c, ...h].slice(0, 50)); setIdx(-1); setCmd(''); setError(null);
    try { await api.post(`/v1/runbox/${sessionId}/terminal`, { command: c }); } catch (e) { setError(e as ApiError); }
  };
  return (
    <Card sx={{ p: 1.5 }} component="section" aria-label={t('label')}>
      <Typography variant="caption" color="text.secondary">{t('policy')}</Typography>
      <Box ref={out} role="log" aria-live="polite" data-testid="terminal-output" sx={{ mt: 1, height: { xs: 300, sm: 420 }, overflow: 'auto', bgcolor: '#0b1626', color: '#e6eef8', borderRadius: 1, p: 1.25, fontFamily: '"Roboto Mono", monospace', fontSize: 13, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
        {lines.length === 0 && <span style={{ color: '#8fa3b8' }}>{t('hint')}</span>}
        {lines.map((e) => e.type === 'terminal.command'
          ? <div key={e.seq}><span style={{ color: '#7ee787' }}>runbox</span><span style={{ color: '#8fa3b8' }}>:~/workspace (v{e.version})$ </span>{e.payload.command}</div>
          : e.type === 'terminal.exit'
            ? <div key={e.seq} style={{ color: e.payload.exitCode === 0 ? '#8fa3b8' : '#ffa198' }}>{t('exit', { code: e.payload.exitCode, timeout: e.payload.timedOut ? t('timeout') : '', ms: e.payload.durationMs })}</div>
            : <div key={e.seq} style={{ color: e.payload.stream === 'stderr' ? '#ffd58a' : undefined }}>{e.payload.text}</div>)}
      </Box>
      {error && <ErrorState error={error} />}
      <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
        <TextField value={cmd} disabled={disabled} onChange={(e) => setCmd(e.target.value)} label="$" inputProps={{ 'data-testid': 'terminal-input', style: { fontFamily: 'monospace' } }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); run(); }
            if (e.key === 'ArrowUp' && history.length) { const n = Math.min(idx + 1, history.length - 1); setIdx(n); setCmd(history[n]); e.preventDefault(); }
            if (e.key === 'ArrowDown') { const n = idx - 1; setIdx(n); setCmd(n >= 0 ? history[n] : ''); e.preventDefault(); }
          }} />
        <Button variant="contained" onClick={run} disabled={disabled || !cmd.trim()}>{t('run')}</Button>
      </Stack>
    </Card>
  );
}

interface Pair { k: string; v: string }
const pairs = (o?: Record<string, string> | null): Pair[] => Object.entries(o ?? {}).map(([k, v]) => ({ k, v }));
const obj = (p: Pair[]) => Object.fromEntries(p.filter((x) => x.k.trim()).map((x) => [x.k.trim(), x.v]));

function PairEditor({ label, value, onChange }: { label: string; value: Pair[]; onChange: (p: Pair[]) => void }) {
  const t = useTranslations('runbox.http');
  return (
    <Box>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      {value.map((p, i) => (
        <Stack key={i} direction="row" spacing={1} sx={{ mt: 0.75 }}>
          <TextField label={t('key')} value={p.k} onChange={(e) => onChange(value.map((x, k) => (k === i ? { ...x, k: e.target.value } : x)))} />
          <TextField label={t('value')} value={p.v} onChange={(e) => onChange(value.map((x, k) => (k === i ? { ...x, v: e.target.value } : x)))} />
          <Button color="error" onClick={() => onChange(value.filter((_, k) => k !== i))}>{t('remove')}</Button>
        </Stack>
      ))}
      <Button size="small" onClick={() => onChange([...value, { k: '', v: '' }])}>{t('add')}</Button>
    </Box>
  );
}

/** HTTP: Postman-like tester restricted to the session's own app; agent can prefill sample requests. */
export function HttpTool({ sessionId, events, prefill, disabled, settings, saveSettings }: { sessionId: string; events: RunboxEvent[]; prefill: any; disabled: boolean; settings: any; saveSettings: (s: any) => void }) {
  const [method, setMethod] = useState('GET');
  const [path, setPath] = useState('/api/groups');
  const [query, setQuery] = useState<Pair[]>([]);
  const [headers, setHeaders] = useState<Pair[]>([{ k: 'Content-Type', v: 'application/json' }]);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [res, setRes] = useState<{ version: number; response: any } | null>(null);
  const t = useTranslations('runbox.http');
  useEffect(() => { if (prefill) { setMethod(prefill.method); setPath(prefill.path); setHeaders(pairs(prefill.headers)); setBody(prefill.body ?? ''); } }, [prefill]);
  const send = async () => {
    setBusy(true); setError(null);
    try { setRes(await api.post(`/v1/runbox/${sessionId}/http`, { method, path, query: obj(query), headers: obj(headers), body: body || null })); }
    catch (e) { setError(e as ApiError); } finally { setBusy(false); }
  };
  const history = events.filter((e) => e.type === 'http.exchange').slice(-8).reverse();
  let pretty = res?.response.body ?? '';
  try { pretty = JSON.stringify(JSON.parse(pretty), null, 2); } catch { /* not JSON */ }
  return (
    <Card sx={{ p: 1.5 }} component="section" aria-label={t('label')}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <FormControl size="small" sx={{ minWidth: 110 }}><InputLabel id="m">{t('method')}</InputLabel>
          <Select labelId="m" label={t('method')} value={method} onChange={(e) => setMethod(e.target.value)}>{['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}</Select></FormControl>
        <TextField label={t('url')} value={path} onChange={(e) => setPath(e.target.value)} inputProps={{ 'data-testid': 'http-path' }} />
        <Button variant="contained" onClick={send} disabled={disabled || busy} data-testid="http-send">{busy ? t('sending') : t('send')}</Button>
      </Stack>
      <Stack spacing={1.25} sx={{ mt: 1.25 }}>
        <PairEditor label={t('query')} value={query} onChange={setQuery} />
        <PairEditor label={t('headers')} value={headers} onChange={setHeaders} />
        {method !== 'GET' && <TextField label={t('body')} multiline minRows={3} value={body} onChange={(e) => setBody(e.target.value)} inputProps={{ style: { fontFamily: 'monospace' } }} />}
        <Stack direction="row" spacing={1} alignItems="center"><Chip size="small" label={settings.autoResendWrites ? t('resendOn') : t('resendOff')} onClick={() => saveSettings({ ...settings, autoResendWrites: !settings.autoResendWrites })} /><Typography variant="caption" color="text.secondary">{t('resendNote')}</Typography></Stack>
      </Stack>
      {error && <Box sx={{ mt: 1 }}><ErrorState error={error} /></Box>}
      {res && (
        <Box sx={{ mt: 1.5 }} data-testid="http-response">
          <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap"><StatusChip tone={res.response.status < 400 ? 'success' : 'error'} label={`${res.response.status} ${res.response.reason ?? ''}`} /><Chip size="small" label={`${res.response.timeMs} ms`} /><Chip size="small" label={t('version', { version: res.version })} /></Stack>
          <Box component="details" sx={{ mt: 1 }}><summary>{t('headersCount', { count: Object.keys(res.response.headers).length })}</summary>{Object.entries(res.response.headers).map(([k, v]) => <Typography key={k} variant="caption" display="block" sx={{ fontFamily: 'monospace' }}>{k}: {String(v)}</Typography>)}</Box>
          <Box component="pre" sx={{ mt: 1, p: 1.25, bgcolor: '#0b1626', color: '#e6eef8', borderRadius: 1, overflow: 'auto', maxHeight: 320, fontSize: 13 }}>{pretty}</Box>
        </Box>
      )}
      {history.length > 0 && (
        <Box sx={{ mt: 1.5 }}>
          <Typography variant="subtitle1">{t('history')}</Typography>
          {history.map((e) => <Typography key={e.seq} variant="body2" sx={{ fontFamily: 'monospace' }}>v{e.version}{e.payload.resent ? t('resent') : ''} · {e.payload.request.method ?? e.payload.request.Method} {e.payload.request.path ?? e.payload.request.Path} → {e.payload.response.status} · {e.payload.response.timeMs} ms</Typography>)}
        </Box>
      )}
    </Card>
  );
}
