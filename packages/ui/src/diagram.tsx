import { alpha, Box, Card, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography, useTheme } from '@mui/material';
import { useMemo, useState, type KeyboardEvent } from 'react';
import { useTranslations } from '@prq/i18n';
import { StatusChip } from './chips';

export interface DiagramCode { path: string; start: number; focus: number; focusEnd: number; lines: string[]; sha: string }
export interface DiagramNode { id: string; label: string; kind: string; path?: string | null; line?: number | null; endLine?: number | null; note?: string | null; bug: boolean; code?: DiagramCode | null }
export interface DiagramEdge { from: string; to: string; label?: string | null; bug: boolean }
export interface Diagram {
  kind: 'flow' | 'sequence' | 'state' | 'dataflow' | 'table';
  title: string; summary: string; nodes: DiagramNode[]; edges: DiagramEdge[];
  table?: { columns: string[]; rows: string[][]; bugRows: number[] } | null;
}

const W = 184, H = 48, GAP_X = 28, GAP_Y = 64, PAD = 16;

/** Layers by longest path from the sources, ignoring edges that close a cycle (drawn as back edges). */
function layered(d: Diagram) {
  const ids = d.nodes.map(n => n.id);
  const out = new Map(ids.map(id => [id, [] as string[]]));
  d.edges.forEach(e => out.get(e.from)?.push(e.to));
  const state = new Map<string, number>(); const back = new Set<string>();
  const visit = (id: string) => {
    state.set(id, 1);
    for (const to of out.get(id) ?? []) {
      if (state.get(to) === 1) back.add(`${id}>${to}`);
      else if (!state.has(to)) visit(to);
    }
    state.set(id, 2);
  };
  const targets = new Set(d.edges.map(e => e.to));
  [...ids.filter(id => !targets.has(id)), ...ids].forEach(id => { if (!state.has(id)) visit(id); });
  const layer = new Map(ids.map(id => [id, 0]));
  for (let i = 0; i < ids.length; i++)
    d.edges.forEach(e => { if (!back.has(`${e.from}>${e.to}`) && layer.get(e.to)! < layer.get(e.from)! + 1) layer.set(e.to, layer.get(e.from)! + 1); });
  const rows: string[][] = [];
  ids.forEach(id => { (rows[layer.get(id)!] ??= []).push(id); });
  const width = Math.max(...rows.map(r => r.length)) * (W + GAP_X) - GAP_X + PAD * 2;
  const pos = new Map<string, { x: number; y: number }>();
  rows.forEach((r, i) => {
    const rowWidth = r.length * (W + GAP_X) - GAP_X;
    r.forEach((id, j) => pos.set(id, { x: (width - rowWidth) / 2 + j * (W + GAP_X), y: PAD + i * (H + GAP_Y) }));
  });
  return { pos, back, width, height: PAD * 2 + rows.length * (H + GAP_Y) - GAP_Y };
}

function wrap(text: string, max = 24): string[] {
  const words = text.split(/\s+/); const lines: string[] = [''];
  for (const w of words) {
    if ((lines[lines.length - 1] + ' ' + w).trim().length > max && lines[lines.length - 1]) lines.push(w);
    else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim();
  }
  return lines.slice(0, 2).map((l, i, all) => i === 1 && all.length === 2 && words.join(' ').length > (all[0].length + l.length + 1) ? l.slice(0, max - 1) + '…' : l);
}

/** Fits the width available, shrinking to 60 % before the frame scrolls sideways. */
const fit = (width: number) => ({ width: '100%', minWidth: Math.round(width * 0.6), maxWidth: width, height: 'auto' });

type Selected = { type: 'node'; id: string } | { type: 'edge'; index: number } | null;

/**
 * An explanation diagram the reader can click through: a step shows its code and note; the path where the problem happens
 * (or where a fix acts) is drawn in the error colour.
 */
export function DiagramView({ diagram, testId = 'diagram', tone = 'error' }: { diagram: Diagram; testId?: string; tone?: 'error' | 'success' }) {
  const t = useTranslations('diagram');
  const theme = useTheme();
  const [selected, setSelected] = useState<Selected>(() => {
    const first = diagram.nodes.find(n => n.bug && n.code) ?? diagram.nodes.find(n => n.code);
    return first ? { type: 'node', id: first.id } : null;
  });
  const hot = theme.palette[tone].main;
  const line = theme.palette.text.secondary;
  const node = selected?.type === 'node' ? diagram.nodes.find(n => n.id === selected.id) : undefined;
  const edge = selected?.type === 'edge' ? diagram.edges[selected.index] : undefined;
  const label = (id: string) => diagram.nodes.find(n => n.id === id)?.label ?? id;
  const key = (fn: () => void) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } };
  const marker = (id: string, color: string) => <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={color} /></marker>;
  const uid = useMemo(() => `${testId}-${Math.random().toString(36).slice(2, 8)}`, [testId]);

  const box = (n: DiagramNode, x: number, y: number) => {
    const active = selected?.type === 'node' && selected.id === n.id;
    const shape = n.kind === 'decision' ? 'diamond' : n.kind === 'state' ? 'round' : n.kind === 'data' ? 'data' : 'rect';
    const stroke = n.bug ? hot : active ? theme.palette.primary.main : theme.palette.divider;
    const fill = n.bug ? alpha(hot, 0.1) : active ? alpha(theme.palette.primary.main, 0.08) : theme.palette.background.paper;
    const text = wrap(n.label);
    return (
      <g key={n.id} role="button" tabIndex={0} aria-pressed={active} aria-label={`${n.label}${n.bug ? ` · ${t('bugPath')}` : ''}`} data-testid={`${testId}-node-${n.id}`}
        style={{ cursor: 'pointer', outline: 'none' }} onClick={() => setSelected({ type: 'node', id: n.id })} onKeyDown={key(() => setSelected({ type: 'node', id: n.id }))}>
        {shape === 'diamond'
          ? <polygon points={`${x + W / 2},${y - 4} ${x + W + 6},${y + H / 2} ${x + W / 2},${y + H + 4} ${x - 6},${y + H / 2}`} fill={fill} stroke={stroke} strokeWidth={active || n.bug ? 2 : 1} />
          : shape === 'data'
            ? <polygon points={`${x + 10},${y} ${x + W},${y} ${x + W - 10},${y + H} ${x},${y + H}`} fill={fill} stroke={stroke} strokeWidth={active || n.bug ? 2 : 1} />
            : <rect x={x} y={y} width={W} height={H} rx={shape === 'round' ? H / 2 : 8} fill={fill} stroke={stroke} strokeWidth={active || n.bug ? 2 : 1} />}
        {active && <rect x={x - 4} y={y - 4} width={W + 8} height={H + 8} rx={10} fill="none" stroke={theme.palette.primary.main} strokeDasharray="3 3" />}
        {text.map((l, i) => <text key={i} x={x + W / 2} y={y + H / 2 + (i - (text.length - 1) / 2) * 15 + 4} textAnchor="middle" fontSize={12.5} fill={theme.palette.text.primary}>{l}</text>)}
        {n.code && <circle cx={x + W - 8} cy={y + 8} r={3} fill={theme.palette.primary.main}><title>{t('hasCode')}</title></circle>}
      </g>
    );
  };

  let svg: JSX.Element | null = null;
  if (diagram.kind === 'sequence') {
    const colW = W + GAP_X; const top = PAD; const rowH = 46;
    const width = diagram.nodes.length * colW - GAP_X + PAD * 2;
    const height = top + H + 24 + diagram.edges.length * rowH + 12;
    const cx = (id: string) => PAD + diagram.nodes.findIndex(n => n.id === id) * colW + W / 2;
    svg = (
      <svg viewBox={`0 0 ${width} ${height}`} style={fit(width)} role="img" aria-label={diagram.title}>
        <defs>{marker(`${uid}-a`, line)}{marker(`${uid}-b`, hot)}</defs>
        {diagram.nodes.map((n, i) => <line key={`l${n.id}`} x1={PAD + i * colW + W / 2} x2={PAD + i * colW + W / 2} y1={top + H} y2={height - 6} stroke={theme.palette.divider} strokeDasharray="4 4" />)}
        {diagram.edges.map((e, i) => {
          const y = top + H + 30 + i * rowH; const x1 = cx(e.from), x2 = cx(e.to); const self = x1 === x2;
          const active = selected?.type === 'edge' && selected.index === i; const color = e.bug ? hot : active ? theme.palette.primary.main : line;
          return (
            <g key={i} role="button" tabIndex={0} aria-label={`${i + 1}. ${label(e.from)} → ${label(e.to)} ${e.label ?? ''}`} data-testid={`${testId}-edge-${i}`} style={{ cursor: 'pointer', outline: 'none' }}
              onClick={() => setSelected({ type: 'edge', index: i })} onKeyDown={key(() => setSelected({ type: 'edge', index: i }))}>
              <rect x={Math.min(x1, x2) - 8} y={y - 22} width={Math.abs(x2 - x1) + (self ? 60 : 16)} height={30} fill="transparent" />
              {self
                ? <path d={`M${x1},${y - 8} h40 v16 h-38`} fill="none" stroke={color} strokeWidth={e.bug || active ? 2.2 : 1.4} markerEnd={`url(#${uid}-${e.bug ? 'b' : 'a'})`} />
                : <line x1={x1} x2={x2 + (x2 > x1 ? -4 : 4)} y1={y} y2={y} stroke={color} strokeWidth={e.bug || active ? 2.2 : 1.4} markerEnd={`url(#${uid}-${e.bug ? 'b' : 'a'})`} />}
              <text x={(x1 + x2) / 2 + (self ? 46 : 0)} y={y - 7} textAnchor={self ? 'start' : 'middle'} fontSize={12} fill={e.bug ? hot : theme.palette.text.primary}>{`${i + 1}. ${e.label ?? ''}`.slice(0, 48)}</text>
            </g>
          );
        })}
        {diagram.nodes.map((n, i) => box(n, PAD + i * colW, top))}
      </svg>
    );
  } else if (diagram.kind !== 'table') {
    const { pos, back, width: inner, height } = layered(diagram);
    const loops = diagram.edges.some(e => { const a = pos.get(e.from), b = pos.get(e.to); return a && b && (back.has(`${e.from}>${e.to}`) || b.y <= a.y); });
    const width = inner + (loops ? 130 : 0);
    svg = (
      <svg viewBox={`0 0 ${width} ${height}`} style={fit(width)} role="img" aria-label={diagram.title}>
        <defs>{marker(`${uid}-a`, line)}{marker(`${uid}-b`, hot)}</defs>
        {diagram.edges.map((e, i) => {
          const a = pos.get(e.from), b = pos.get(e.to); if (!a || !b) return null;
          const active = selected?.type === 'edge' && selected.index === i; const color = e.bug ? hot : active ? theme.palette.primary.main : line;
          const isBack = back.has(`${e.from}>${e.to}`) || b.y <= a.y;
          const d = isBack
            ? `M${a.x + W},${a.y + H / 2} C${Math.max(a.x, b.x) + W + 40},${a.y + H / 2} ${Math.max(a.x, b.x) + W + 40},${b.y + H / 2} ${b.x + W + 2},${b.y + H / 2}`
            : `M${a.x + W / 2},${a.y + H} C${a.x + W / 2},${a.y + H + GAP_Y / 2} ${b.x + W / 2},${b.y - GAP_Y / 2} ${b.x + W / 2},${b.y - 3}`;
          const mx = isBack ? Math.max(a.x, b.x) + W + 38 : (a.x + b.x) / 2 + W / 2 + 4; const my = isBack ? (a.y + b.y) / 2 + H / 2 : (a.y + H + b.y) / 2 - 6;
          return (
            <g key={i} role="button" tabIndex={0} aria-label={`${label(e.from)} → ${label(e.to)} ${e.label ?? ''}`} data-testid={`${testId}-edge-${i}`} style={{ cursor: 'pointer', outline: 'none' }}
              onClick={() => setSelected({ type: 'edge', index: i })} onKeyDown={key(() => setSelected({ type: 'edge', index: i }))}>
              <path d={d} fill="none" stroke="transparent" strokeWidth={14} />
              <path d={d} fill="none" stroke={color} strokeWidth={e.bug || active ? 2.2 : 1.4} strokeDasharray={isBack ? '5 4' : undefined} markerEnd={`url(#${uid}-${e.bug ? 'b' : 'a'})`} />
              {e.label && <text x={mx + 6} y={my + 4} fontSize={11.5} fill={e.bug ? hot : theme.palette.text.secondary} stroke={theme.palette.background.paper} strokeWidth={3} paintOrder="stroke">{e.label.slice(0, 32)}</text>}
            </g>
          );
        })}
        {diagram.nodes.map(n => { const p = pos.get(n.id)!; return box(n, p.x, p.y); })}
      </svg>
    );
  }

  return (
    <Stack spacing={1.25} data-testid={testId}>
      <Box>
        <Typography variant="subtitle2">{diagram.title}</Typography>
        <Typography variant="body2" color="text.secondary">{diagram.summary}</Typography>
      </Box>
      {diagram.kind === 'table' && diagram.table
        ? <Box sx={{ overflowX: 'auto' }}>
            <Table size="small" aria-label={diagram.title}>
              <TableHead><TableRow>{diagram.table.columns.map(c => <TableCell key={c}>{c}</TableCell>)}</TableRow></TableHead>
              <TableBody>{diagram.table.rows.map((r, i) => {
                const bug = diagram.table!.bugRows.includes(i);
                return <TableRow key={i} data-testid={bug ? `${testId}-bug-row` : undefined} sx={bug ? { bgcolor: alpha(hot, 0.08), '& td': { color: hot, fontWeight: 600 } } : undefined}>{r.map((c, j) => <TableCell key={j}>{c}</TableCell>)}</TableRow>;
              })}</TableBody>
            </Table>
          </Box>
        : svg && <Box sx={{ overflowX: 'auto', border: 1, borderColor: 'divider', borderRadius: 1.5, bgcolor: 'background.default', p: 1, '& svg': { display: 'block', mx: 'auto' } }}>{svg}</Box>}
      {diagram.kind !== 'table' && <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
        <Box component="span" sx={{ width: 18, height: 3, bgcolor: hot, borderRadius: 1 }} />
        <Typography variant="caption" color="text.secondary">{tone === 'error' ? t('bugPath') : t('fixPath')}</Typography>
        <Typography variant="caption" color="text.secondary">· {t('clickHint')}</Typography>
      </Stack>}
      {node && <Card variant="outlined" sx={{ p: 1.25 }} data-testid={`${testId}-detail`}>
        <Stack direction="row" spacing={0.75} alignItems="center" useFlexGap flexWrap="wrap" sx={{ mb: 0.5 }}>
          <Typography variant="subtitle2">{node.label}</Typography>
          <StatusChip tone="neutral" label={t(`kind.${node.kind}` as any)} />
          {node.bug && <StatusChip tone={tone === 'error' ? 'error' : 'success'} label={tone === 'error' ? t('bugPath') : t('fixPath')} />}
        </Stack>
        {node.note && <Typography variant="body2" sx={{ mb: node.code ? 1 : 0 }}>{node.note}</Typography>}
        {node.code ? <CodeExcerpt code={node.code} /> : !node.note && <Typography variant="body2" color="text.secondary">{t('noCode')}</Typography>}
      </Card>}
      {edge && <Card variant="outlined" sx={{ p: 1.25 }} data-testid={`${testId}-detail`}>
        <Typography variant="subtitle2">{label(edge.from)} → {label(edge.to)}</Typography>
        {edge.label && <Typography variant="body2">{edge.label}</Typography>}
        {edge.bug && <StatusChip tone={tone === 'error' ? 'error' : 'success'} label={tone === 'error' ? t('bugPath') : t('fixPath')} />}
      </Card>}
    </Stack>
  );
}

function CodeExcerpt({ code }: { code: DiagramCode }) {
  const theme = useTheme();
  return (
    <Box data-testid="diagram-code">
      <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{code.path}:{code.focus}{code.focusEnd > code.focus ? `-${code.focusEnd}` : ''} · {code.sha.slice(0, 12)}</Typography>
      <Box component="pre" sx={{ m: 0, mt: 0.5, p: 1, borderRadius: 1, bgcolor: 'action.hover', overflowX: 'auto', fontSize: 12.5, lineHeight: 1.55, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
        {code.lines.map((l, i) => {
          const n = code.start + i; const focus = n >= code.focus && n <= code.focusEnd;
          return <Box key={i} component="div" sx={{ display: 'flex', bgcolor: focus ? alpha(theme.palette.warning.main, 0.18) : undefined }}>
            <Box component="span" sx={{ color: 'text.secondary', userSelect: 'none', minWidth: 40, pr: 1.5, textAlign: 'right' }}>{n}</Box>
            <Box component="span" sx={{ whiteSpace: 'pre' }}>{l || ' '}</Box>
          </Box>;
        })}
      </Box>
    </Box>
  );
}
