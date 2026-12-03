import { Box, Button, IconButton, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { AgentActivity, AgentIdentity, AiContent, DiffView } from '@prq/ui';
import { api } from '@prq/api';
import { useTranslations } from '@prq/i18n';

type Scene =
  | { kind: 'code'; caption: string; file: any }
  | { kind: 'browser'; caption: string; frame: string; viewport: number[]; box?: { x: number; y: number; w: number; h: number }; action?: string; status: string }
  | { kind: 'http' | 'terminal'; caption: string; url: string; status: string }
  | { kind: 'note'; caption: string; text: string };

/** Builds the scenes of a check: reading the change, then each affected part as the agent ran it (the fix side). */
function useScenes(check: any, draft: any, t: (k: string, v?: any) => string): Scene[] {
  return useMemo(() => {
    const scenes: Scene[] = [];
    const log: any[] = check?.log ?? [];
    const caption = (kind: string) => log.find((l) => l.kind === kind)?.caption ?? '';
    for (const f of draft?.files ?? []) scenes.push({ kind: 'code', caption: caption('read') || t('readCode', { path: f.path }), file: f });
    for (const i of check?.impacts ?? []) {
      for (const r of (i.replay ?? []).filter((x: any) => x.side === 'after')) {
        if (r.kind === 'playwright')
          for (const s of r.steps ?? [])
            if (s.frame) scenes.push({ kind: 'browser', frame: s.frame, viewport: r.viewport ?? [1280, 800], box: s.box ?? undefined, action: s.action, status: s.status,
              caption: s.status === 'passed' ? t(`act.${s.action ?? 'step'}`, { name: s.name, route: r.route ?? '' }) : t('failed', { error: s.error ?? s.name }) });
        if (r.exchange) scenes.push({ kind: r.exchange.kind === 'http' ? 'http' : 'terminal', url: r.exchange.url, status: r.status, caption: t(r.exchange.kind === 'http' ? 'callApi' : 'runCommand', { name: r.name }) });
      }
      if (i.status !== 'pending') scenes.push({ kind: 'note', caption: i.status === 'pass' ? t('passed', { target: i.target }) : t('notPassed', { target: i.target }), text: i.note || i.why });
    }
    if (check?.status === 'Running' && scenes.length === 0) scenes.push({ kind: 'note', caption: log[log.length - 1]?.caption ?? t('working'), text: log[log.length - 1]?.text ?? '' });
    return scenes;
  }, [check, draft, t]);
}

/** A browser frame with the agent's cursor moving to where it acted, and a ripple when it clicked or typed. */
function BrowserScene({ s }: { s: Extract<Scene, { kind: 'browser' }> }) {
  const [at, setAt] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.08 });
  const [press, setPress] = useState(false);
  useEffect(() => {
    setPress(false);
    const target = s.box ? { x: (s.box.x + s.box.w / 2) / s.viewport[0], y: (s.box.y + s.box.h / 2) / s.viewport[1] } : { x: 0.5, y: 0.08 };
    const move = setTimeout(() => setAt(target), 60);
    const click = setTimeout(() => setPress(Boolean(s.box && (s.action === 'click' || s.action === 'fill'))), 700);
    return () => { clearTimeout(move); clearTimeout(click); };
  }, [s]);
  return (
    // Phone frames stay phone-sized; any frame fits in about two thirds of the screen height.
    <Box sx={{ position: 'relative', borderRadius: 1, overflow: 'hidden', border: '1px solid', borderColor: 'divider', bgcolor: 'background.default', mx: 'auto',
      width: '100%', maxWidth: `min(${s.viewport[0] <= 600 ? 340 : 1280}px, calc(65vh * ${s.viewport[0] / s.viewport[1]}))` }}>
      <Box sx={{ px: 1, py: 0.5, fontSize: 12, color: 'text.secondary', borderBottom: '1px solid', borderColor: 'divider', fontFamily: 'monospace' }}>● ● ● {s.viewport[0]}×{s.viewport[1]}</Box>
      <Box sx={{ position: 'relative' }}>
        <Box component="img" src={api.url(s.frame)} alt="" sx={{ width: '100%', display: 'block' }} />
        {s.box && <Box sx={{ position: 'absolute', left: `${(s.box.x / s.viewport[0]) * 100}%`, top: `${(s.box.y / s.viewport[1]) * 100}%`, width: `${(s.box.w / s.viewport[0]) * 100}%`, height: `${(s.box.h / s.viewport[1]) * 100}%`,
          outline: '2px solid', outlineColor: s.status === 'passed' ? 'primary.main' : 'error.main', borderRadius: 0.5, pointerEvents: 'none' }} />}
        <Box data-testid="stage-cursor" sx={{ position: 'absolute', left: `${at.x * 100}%`, top: `${at.y * 100}%`, transition: 'left .6s ease, top .6s ease', pointerEvents: 'none', zIndex: 2 }}>
          {press && <Box sx={{ position: 'absolute', left: -14, top: -14, width: 28, height: 28, borderRadius: '50%', bgcolor: 'primary.main', opacity: 0.35, animation: 'prqPing .6s ease-out', '@keyframes prqPing': { from: { transform: 'scale(.3)', opacity: 0.6 }, to: { transform: 'scale(1.4)', opacity: 0 } } }} />}
          <svg width="22" height="22" viewBox="0 0 24 24" style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.5))' }}><path d="M3 2l7 19 2.5-7.5L20 11z" fill="#fff" stroke="#111" strokeWidth="1.5" /></svg>
        </Box>
      </Box>
    </Box>
  );
}

/** The API tool: the request the agent sent and what came back. */
export function HttpScene({ url }: { url: string }) {
  const [data, setData] = useState<any>(null);
  useEffect(() => { let on = true; fetch(api.url(url), { credentials: 'include' }).then((r) => r.json()).then((j) => on && setData(j)).catch(() => {}); return () => { on = false; }; }, [url]);
  if (!data) return <Box sx={{ p: 2, color: 'text.secondary' }}>…</Box>;
  return (
    <Box sx={{ fontFamily: 'monospace', fontSize: 13, borderRadius: 1, border: '1px solid', borderColor: 'divider', overflow: 'hidden' }}>
      <Box sx={{ p: 1, bgcolor: 'action.hover' }}><b>{data.request?.method}</b> {data.request?.path}</Box>
      {data.request?.body != null && <Box component="pre" sx={{ m: 0, p: 1, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{JSON.stringify(data.request.body, null, 2)}</Box>}
      <Box sx={{ p: 1, borderTop: '1px solid', borderColor: 'divider' }}><b style={{ color: data.response?.status < 400 ? '#2e7d32' : '#c62828' }}>{data.response?.status}</b> · {data.response?.timeMs} ms</Box>
      <Box component="pre" sx={{ m: 0, p: 1, maxHeight: 260, overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{String(data.response?.body ?? '').slice(0, 4000)}</Box>
    </Box>
  );
}

/** The terminal: the command the agent ran and its output. */
export function TerminalScene({ url }: { url: string }) {
  const [text, setText] = useState('');
  useEffect(() => { let on = true; fetch(api.url(url), { credentials: 'include' }).then((r) => r.text()).then((x) => on && setText(x)).catch(() => {}); return () => { on = false; }; }, [url]);
  return <Box component="pre" sx={{ m: 0, p: 1.5, borderRadius: 1, bgcolor: '#10141c', color: '#d7e0ee', fontSize: 13, maxHeight: 320, overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{text.slice(0, 8000)}</Box>;
}

/**
 * FIX-STAGE · follows the agent as it checks a fix: the code it read, the app it opened (with its cursor), the API it called,
 * the terminal it used; a short caption under each step, the whole conversation on demand, and a box to ask or give it a task.
 */
export function CheckStage({ check, draft, solutionId, canAsk, canTask, onChange }: { check: any; draft: any; solutionId: string; canAsk: boolean; canTask: boolean; onChange: () => void }) {
  const t = useTranslations('fix.stage');
  const tt = (k: string, v?: any) => (t as any)(k, v);
  const scenes = useScenes(check, draft, tt);
  const [n, setN] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [full, setFull] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<"question" | "task" | null>(null);
  const live = check?.status === 'Running';
  // While the agent works, follow the newest scene; otherwise play through and stop at the end.
  useEffect(() => { if (live) setN(Math.max(0, scenes.length - 1)); }, [live, scenes.length]);
  useEffect(() => {
    if (!playing || live || n >= scenes.length - 1) return;
    const timer = setTimeout(() => setN((x) => Math.min(x + 1, scenes.length - 1)), 2600);
    return () => clearTimeout(timer);
  }, [playing, live, n, scenes.length]);
  const s = scenes[Math.min(n, scenes.length - 1)];
  const send = async (task: boolean) => {
    if (!text.trim()) return;
    setBusy(task ? "task" : "question");
    try { await api.post(`/v1/solutions/${solutionId}/check/ask`, { text: text.trim(), task }); setText(''); setFull(true); onChange(); } finally { setBusy(null); }
  };
  const chat = (check?.log ?? []).filter((l: any) => full || l.kind === 'user' || l.kind === 'agent' || l.kind === 'task');
  return (
    <Box data-testid="check-stage" sx={{ mb: 1.5 }}>
      <Box sx={{ minHeight: 120 }}>
        {!s ? <Typography color="text.secondary">{t('empty')}</Typography>
          : s.kind === 'browser' ? <BrowserScene s={s} />
          : s.kind === 'code' ? <DiffView path={s.file.path} language={s.file.language} lines={s.file.diff} beforeLabel={t('before')} afterLabel={t('after')} />
          : s.kind === 'http' ? <HttpScene url={s.url} />
          : s.kind === 'terminal' ? <TerminalScene url={s.url} />
          : s.kind === 'note' ? <Box sx={{ p: 2, borderRadius: 1, bgcolor: 'action.hover' }}><Typography>{s.text}</Typography></Box> : null}
      </Box>
      {/* Subtitle: one short line for the step on screen. */}
      <Box data-testid="stage-caption" sx={{ mt: 1, px: 1.5, py: 1, borderRadius: 1, bgcolor: 'rgba(16,20,28,.86)', color: '#fff', textAlign: 'center', fontSize: 15, minHeight: 40 }}>
        {s?.caption ?? ''}
      </Box>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.75 }} useFlexGap flexWrap="wrap">
        <IconButton size="small" aria-label={t('prev')} disabled={n === 0} onClick={() => { setPlaying(false); setN(n - 1); }}>‹</IconButton>
        <Button size="small" onClick={() => setPlaying(!playing)} disabled={live}>{playing ? t('pause') : t('play')}</Button>
        <IconButton size="small" aria-label={t('next')} disabled={n >= scenes.length - 1} onClick={() => { setPlaying(false); setN(n + 1); }}>›</IconButton>
        <Typography variant="caption" color="text.secondary">{scenes.length ? `${Math.min(n, scenes.length - 1) + 1}/${scenes.length}` : ''}{live ? ` · ${t('live')}` : ''}</Typography>
        <Box sx={{ flex: 1 }} />
        <Button size="small" data-testid="stage-full" onClick={() => setFull(!full)}>{full ? t('less') : t('full')}</Button>
      </Stack>
      {chat.length > 0 && (
        <Box data-testid="stage-chat" sx={{ mt: 1, maxHeight: full ? 480 : 220, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 1 }}>
          {chat.map((l: any, i: number) => (
            <Box key={i} sx={{ alignSelf: l.kind === 'user' || l.kind === 'task' ? 'flex-end' : 'flex-start', maxWidth: '92%', px: 1.25, py: 0.75, borderRadius: 1.5,
              bgcolor: l.kind === 'user' || l.kind === 'task' ? 'primary.main' : 'action.hover', color: l.kind === 'user' || l.kind === 'task' ? 'primary.contrastText' : 'text.primary' }}>
              {l.kind !== 'user' && l.kind !== 'task' && <AgentIdentity size={22}
                role={l.kind === 'agent' ? 'explainer' : l.kind === 'fix' || l.kind === 'draft' ? 'fix_proposer' : l.kind === 'env' ? 'runbox_env' : l.kind === 'run' ? 'runner' : 'solution_checker'} />}
              {l.kind === 'agent' ? <AiContent text={l.text} /> : <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{l.kind === 'task' ? `${t('task')}: ` : ''}{l.caption && l.kind !== 'user' && l.kind !== 'task' ? <b>{l.caption} </b> : null}{l.caption && l.kind !== 'user' && l.kind !== 'task' ? <span style={{ opacity: 0.75 }}>· {l.text}</span> : l.text}</Typography>}
            </Box>
          ))}
        </Box>
      )}
      {busy === "question" && <AgentActivity role="explainer" busy />}
      {(canAsk || canTask) && (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 1 }}>
          <TextField size="small" fullWidth placeholder={t('placeholder')} value={text} onChange={(e) => setText(e.target.value)} inputProps={{ maxLength: 2000, 'data-testid': 'stage-input' }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(false); } }} />
          {canAsk && <Button data-testid="stage-ask" variant="contained" disabled={Boolean(busy) || !text.trim()} onClick={() => send(false)}>{t('ask')}</Button>}
          {canTask && <Button data-testid="stage-task" disabled={Boolean(busy) || !text.trim()} onClick={() => send(true)}>{t('giveTask')}</Button>}
        </Stack>
      )}
    </Box>
  );
}
