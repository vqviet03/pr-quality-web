import { Box, Chip, IconButton, InputBase, Stack, Tooltip, Typography } from '@mui/material';
import ContentCopy from '@mui/icons-material/ContentCopy';
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from '@prq/i18n';

/** One line of the VM terminal: an agent step (kind agent.*), an output line or a system message. */
export interface TerminalLine {
  id: string | number;
  at?: string;
  kind: string;
  source?: string;
  stream?: string;
  text?: string;
  data?: any;
}

/** Fixed terminal colours: the terminal stays dark in both themes, like a real one. */
const C = {
  bg: '#0d1117', border: '#30363d', text: '#e6edf3', dim: '#8b949e', time: '#6e7681',
  command: '#3fb950', ok: '#3fb950', error: '#ff7b72', warn: '#f0883e', restart: '#58a6ff', agent: '#d2a8ff', system: '#79c0ff',
  secretBg: '#5a4500', secret: '#f2cc60',
};

const AGENT_OUTPUT = 'agent';
const clock = (at: string, timeZone?: string) => new Intl.DateTimeFormat('en-GB', { timeZone: timeZone || undefined, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(at));
const COLLAPSE_AFTER = 30;

/** Lines from a verification run's logs (GET /v1/runs/:id/logs). */
export function terminalFromRunLogs(lines: any[]): TerminalLine[] {
  return lines.map((l): TerminalLine => {
    if (l.source === 'agent') {
      let data: any = {};
      try { data = JSON.parse(l.text); } catch { data = { message: l.text }; }
      return { id: l.id, at: l.createdAt, kind: l.scenario, data };
    }
    if (l.source === 'system') return { id: l.id, at: l.createdAt, kind: 'system', text: l.text, data: { type: l.scenario, level: l.level } };
    return { id: l.id, at: l.createdAt, kind: 'output', source: l.scenario || l.source, stream: l.source, text: l.text };
  });
}

/** Lines from a Runbox session's events (environment channel). */
export function terminalFromRunboxEvents(events: any[]): TerminalLine[] {
  return events.flatMap((e): TerminalLine[] => {
    if (e.channel !== 'env') return [];
    if (e.type === 'env.output') return [{ id: e.seq, at: e.createdAt, kind: 'output', source: e.payload.source, stream: e.payload.stream, text: e.payload.text }];
    if (e.type.startsWith('agent.')) return [{ id: e.seq, at: e.createdAt, kind: e.type, data: e.payload }];
    if (e.type.startsWith('env.')) return [{ id: e.seq, at: e.createdAt, kind: 'system', text: e.payload.message ?? e.type, data: { type: e.type } }];
    return [];
  });
}

/** Shows "[ẩn]" (a masked secret) highlighted, so it is clear something was hidden there. */
function Masked({ text }: { text: string }) {
  const parts = text.split('[ẩn]');
  return <>{parts.map((p, i) => <Fragment key={i}>{p}{i < parts.length - 1 && <Box component="span" sx={{ bgcolor: C.secretBg, color: C.secret, px: 0.4, borderRadius: 0.5 }}>[ẩn]</Box>}</Fragment>)}</>;
}

type Filter = 'all' | 'agent' | 'errors';
type Block = { head: TerminalLine; output: TerminalLine[]; exit?: TerminalLine };

/**
 * What the environment agent does in the run's VM, as a terminal: each command it runs with its output as it comes and how it
 * ended, each call it makes to the app, each restart it tries, with the app's own install, build and start output dimmed
 * around it. Read only; test secrets arrive already masked.
 */
export function VmTerminal({ lines, live, height = 520, timeZone }: { lines: TerminalLine[]; live?: boolean; height?: number; timeZone?: string }) {
  const t = useTranslations('ui.terminal');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const box = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  // Commands own the output lines that follow them until they exit; everything else is a block of its own.
  const blocks = useMemo(() => {
    const out: Block[] = [];
    const running = new Map<number, Block>();
    let current: Block | undefined;
    for (const l of lines) {
      if (l.kind === 'agent.command') { current = { head: l, output: [] }; running.set(l.data?.id, current); out.push(current); continue; }
      if (l.kind === 'agent.exit') { const b = running.get(l.data?.id); if (b) { b.exit = l; running.delete(l.data?.id); if (b === current) current = undefined; continue; } }
      if (l.kind === 'output' && l.source === AGENT_OUTPUT && current) { current.output.push(l); continue; }
      out.push({ head: l, output: [] });
    }
    return out;
  }, [lines]);

  const isError = (b: Block) => b.head.stream === 'stderr' || (b.exit && b.exit.data?.exitCode !== 0) || b.head.kind === 'agent.restart_result' && !b.head.data?.ok || b.head.kind === 'agent.browse_result' && !b.head.data?.ready ||
    b.head.kind === 'agent.request' && b.head.data?.status >= 400 || b.head.kind === 'system' && /failed|error|unresolved/.test(b.head.data?.type ?? '') || b.output.some(o => o.stream === 'stderr');
  const isAgent = (b: Block) => b.head.kind.startsWith('agent.');
  const text = (b: Block) => [b.head.text, b.head.data && JSON.stringify(b.head.data), ...b.output.map(o => o.text)].join('\n').toLowerCase();
  const shown = blocks.filter(b => (filter === 'all' || (filter === 'agent' ? isAgent(b) : isError(b))) && (!query || text(b).includes(query.toLowerCase())));

  useEffect(() => { if (stick.current && box.current) box.current.scrollTop = box.current.scrollHeight; }, [shown.length, lines.length]);

  const time = (l: TerminalLine) => <Box component="span" sx={{ color: C.time, mr: 1.25, userSelect: 'none', flexShrink: 0 }}>{l.at ? clock(l.at, timeZone) : ''}</Box>;
  const row = (l: TerminalLine, body: ReactNode, extra?: ReactNode) => (
    <Box key={l.id} sx={{ display: 'flex', alignItems: 'flex-start', '&:hover .copy': { opacity: 1 } }} data-kind={l.kind}>{time(l)}<Box sx={{ flex: 1, minWidth: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{body}</Box>{extra}</Box>
  );
  const outLine = (o: TerminalLine) => (
    <Box key={o.id} sx={{ pl: 7.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: o.stream === 'stderr' ? C.error : C.text }} data-kind="agent-output"><Masked text={o.text ?? ''} /></Box>
  );
  const patchText = (p: any) => p && typeof p === 'object' ? Object.entries(p).map(([k, v]) => `${k} = ${typeof v === 'string' ? `"${v}"` : JSON.stringify(v)}`).join(', ') : '';

  function render(b: Block) {
    const l = b.head, d = l.data ?? {};
    switch (l.kind) {
      case 'agent.start': return row(l, <Box component="span" sx={{ color: C.agent, fontWeight: 700 }}>● <Masked text={`${d.message ?? ''}${d.error ? ` · ${d.error}` : ''}`} /></Box>);
      case 'agent.done': return row(l, <Box component="span" sx={{ color: C.agent, fontWeight: 700 }}>● {t('done', { kind: t.has(`kind.${d.kind}` as any) ? t(`kind.${d.kind}` as any) : d.kind ?? '' })}: <Masked text={d.summary ?? ''} />{d.explanation && <Box component="span" sx={{ color: C.dim, fontWeight: 400, display: 'block' }}><Masked text={d.explanation} /></Box>}</Box>);
      case 'agent.note': return row(l, <Box component="span" sx={{ color: C.dim, fontStyle: 'italic' }}><Masked text={d.message ?? ''} /></Box>);
      case 'agent.request': {
        const bad = d.status >= 400;
        return row(l, <Box component="span" sx={{ color: bad ? C.warn : C.ok }}>⇢ {d.method} <Masked text={d.path ?? ''} />  →  {d.status} <Box component="span" sx={{ color: C.dim }}>({d.ms} ms)</Box></Box>);
      }
      case 'agent.restart': return row(l, <Box component="span" sx={{ color: C.restart }}>↻ {t('restart')} <Masked text={patchText(d.patch)} /></Box>);
      case 'agent.restart_result': return row(l, d.ok
        ? <Box component="span" sx={{ color: C.ok }}>✓ {t('ready')}</Box>
        : <Box component="span" sx={{ color: C.error }}>✗ {t('notReady', { step: d.step ?? '' })}: <Masked text={d.message ?? ''} /></Box>);
      case 'agent.browse': return row(l, <Box component="span" sx={{ color: C.system }}>◉ {t('browse')} <Masked text={d.route ?? ''} /> <Box component="span" sx={{ color: C.dim }}>{Array.isArray(d.viewport) ? d.viewport.join('×') : ''}</Box></Box>);
      case 'agent.browse_result': return row(l, <Box component="span" sx={{ color: d.ready ? C.ok : C.error }}>
        {d.ready ? `✓ ${t('pageReady')}` : `✗ ${t('pageNotReady')}`}{d.reason ? <> · <Masked text={d.reason} /></> : null}{d.errors > 0 ? ` · ${t('pageErrors', { count: d.errors })}` : ''}
        {Array.isArray(d.problems) && d.problems.map((p: string, i: number) => <Box key={i} component="span" sx={{ display: 'block', color: C.warn, pl: 2 }}>⚠ <Masked text={p} /></Box>)}
        {d.text ? <Box component="span" sx={{ display: 'block', color: C.dim, pl: 2 }}>“<Masked text={d.text} />”</Box> : null}
      </Box>);
      case 'agent.mocks': return row(l, <Box component="span" sx={{ color: C.restart }}>⇄ {t('mocks', { total: d.total ?? 0 })}{Array.isArray(d.paths) && d.paths.length > 0 ? <>: <Masked text={d.paths.join(', ')} /></> : null}
        {d.reason ? <Box component="span" sx={{ display: 'block', color: C.dim, pl: 2 }}>{t('because')} <Masked text={d.reason} /></Box> : null}</Box>);
      case 'agent.command': {
        const key = String(l.id);
        const many = b.output.length > COLLAPSE_AFTER;
        const expanded = open[key] ?? !many;
        const visible = expanded ? b.output : b.output.slice(-8);
        const e = b.exit?.data;
        return (
          <Box key={key} data-kind="agent.command">
            {row(l, <Box component="span" sx={{ color: C.command, fontWeight: 700 }}>$ <Masked text={d.command ?? ''} />{d.registry && <Box component="span" sx={{ color: C.dim, fontWeight: 400 }}>  ({t('registry')})</Box>}</Box>,
              <Tooltip title={t('copy')}><IconButton className="copy" size="small" aria-label={t('copy')} sx={{ opacity: 0, color: C.dim, p: 0.25 }} onClick={() => navigator.clipboard?.writeText(d.command ?? '')}><ContentCopy sx={{ fontSize: 14 }} /></IconButton></Tooltip>)}
            {many && !expanded && <Box component="button" type="button" onClick={() => setOpen({ ...open, [key]: true })} sx={{ ml: 7.5, color: C.restart, bgcolor: 'transparent', border: 0, p: 0, cursor: 'pointer', font: 'inherit' }}>{t('more', { count: b.output.length - visible.length })}</Box>}
            {visible.map(outLine)}
            {many && expanded && <Box component="button" type="button" onClick={() => setOpen({ ...open, [key]: false })} sx={{ ml: 7.5, color: C.restart, bgcolor: 'transparent', border: 0, p: 0, cursor: 'pointer', font: 'inherit' }}>{t('less')}</Box>}
            <Box sx={{ pl: 7.5, color: !e ? '#e3b341' : e.exitCode === 0 ? C.ok : C.error }}>
              {!e ? `… ${t('running')}` : e.timedOut ? `⏱ ${t('timedOut', { ms: e.ms })}` : e.exitCode === 0 ? `✓ exit 0 · ${e.ms} ms` : `✗ exit ${e.exitCode} · ${e.ms} ms`}
            </Box>
          </Box>
        );
      }
      case 'system': return row(l, <Box component="span" sx={{ color: /failed|error|unresolved/.test(d.type ?? '') ? C.error : C.system }}>› <Masked text={l.text ?? ''} /></Box>);
      case 'output': {
        if (l.source === AGENT_OUTPUT) return row(l, <Box component="span" sx={{ color: l.stream === 'stderr' ? C.error : C.text }}><Masked text={l.text ?? ''} /></Box>);
        return row(l, <Box component="span" sx={{ color: l.stream === 'stderr' ? '#c69026' : C.dim }}>[{l.source}] <Masked text={l.text ?? ''} /></Box>);
      }
      default: return row(l, <Box component="span" sx={{ color: C.dim }}>{l.kind} {l.text ?? ''}</Box>);
    }
  }

  const filters: Filter[] = ['all', 'agent', 'errors'];
  return (
    <Box data-testid="vm-terminal" sx={{ bgcolor: C.bg, border: `1px solid ${C.border}`, borderRadius: 1.5, overflow: 'hidden' }}>
      <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap" sx={{ px: 1.25, py: 0.75, borderBottom: `1px solid ${C.border}` }}>
        <Stack direction="row" spacing={0.6} sx={{ mr: 1 }} aria-hidden="true">{['#ff5f56', '#ffbd2e', '#27c93f'].map(c => <Box key={c} sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: c }} />)}</Stack>
        <Typography variant="caption" sx={{ color: C.dim, fontFamily: 'monospace', flex: 1, minWidth: 120 }}>{t('title')}{live && <Box component="span" sx={{ color: C.ok, ml: 1 }}>● {t('live')}</Box>}</Typography>
        {filters.map(f => <Chip key={f} size="small" label={t(`filter.${f}`)} onClick={() => setFilter(f)} data-testid={`terminal-filter-${f}`}
          sx={{ height: 22, fontSize: 12, color: filter === f ? C.bg : C.dim, bgcolor: filter === f ? C.text : 'transparent', border: `1px solid ${C.border}`, '&:hover': { bgcolor: filter === f ? C.text : '#21262d' } }} />)}
        <InputBase value={query} onChange={e => setQuery(e.target.value)} placeholder={t('search')} inputProps={{ 'aria-label': t('search') }}
          sx={{ color: C.text, fontSize: 12, fontFamily: 'monospace', border: `1px solid ${C.border}`, borderRadius: 1, px: 1, height: 24, width: { xs: '100%', sm: 180 } }} />
      </Stack>
      <Box ref={box} onScroll={e => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; }}
        sx={{ height, overflow: 'auto', p: 1.25, fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12.5, lineHeight: 1.55, color: C.text }}>
        {shown.length === 0
          ? <Typography sx={{ color: C.dim, fontFamily: 'inherit', fontSize: 'inherit' }}>{lines.length === 0 ? t('empty') : t('noMatch')}</Typography>
          : shown.map(b => <Fragment key={b.head.id}>{render(b)}</Fragment>)}
      </Box>
    </Box>
  );
}
