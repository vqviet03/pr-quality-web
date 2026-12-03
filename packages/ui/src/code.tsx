import { AgentIdentity } from './agent-activity';
import type { AgentRoleId } from './agent-identities';
import { Box, Button, Chip, Link, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { Fragment, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useIsMobile } from './layout';
import { useTranslations } from '@prq/i18n';

export interface DiffLine { kind: 'context' | 'add' | 'del'; oldLine?: number | null; newLine?: number | null; text: string }

/** A code block the AI flagged, on lines of the new file, with the explanation shown under it. */
export interface DiffAnnotation { findingId?: string; code: string; title: string; severity: string; line: number; endLine: number; message: string }

/** Unified patch text (Git "patch" of one file) to diff lines. */
export function parsePatch(patch?: string | null): DiffLine[] {
  const out: DiffLine[] = [];
  let o = 0; let n = 0;
  for (const raw of (patch ?? '').replace(/\r\n/g, '\n').split('\n')) {
    const h = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(raw);
    if (h) { o = Number(h[1]); n = Number(h[2]); continue; }
    if (raw.startsWith('\\')) continue;
    if (raw.startsWith('+')) out.push({ kind: 'add', newLine: n++, text: raw.slice(1) });
    else if (raw.startsWith('-')) out.push({ kind: 'del', oldLine: o++, text: raw.slice(1) });
    else if (o > 0 || n > 0) out.push({ kind: 'context', oldLine: o++, newLine: n++, text: raw.slice(1) });
  }
  return out;
}

const sevColor: Record<string, string> = { critical: '#ff7b72', high: '#ff7b72', medium: '#ffb454', low: '#9ccfff', info: '#8fa3b8' };

function AnnotationBox({ a, onOpen }: { a: DiffAnnotation; onOpen?: (a: DiffAnnotation) => void }) {
  const t = useTranslations('ui.diff');
  return (
    <Box role="note" data-annotation={a.code} sx={{ my: 0.5, mx: 1, p: 1.25, borderRadius: 1, borderLeft: `4px solid ${sevColor[a.severity] ?? '#ffb454'}`, bgcolor: 'rgba(255,255,255,0.06)', fontFamily: 'Roboto, sans-serif', whiteSpace: 'normal', minWidth: 0, maxWidth: 'min(100%, 860px)' }}>
      <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
        <Chip size="small" label={a.code} sx={{ bgcolor: sevColor[a.severity] ?? '#ffb454', color: '#0b1626', fontWeight: 700 }} />
        <Typography variant="body2" sx={{ fontWeight: 700, color: '#e6eef8' }}>{a.title}</Typography>
        <Typography variant="caption" sx={{ color: '#8fa3b8' }}>{t('lines', { from: a.line, to: a.endLine })}</Typography>
        {onOpen && <Button size="small" onClick={() => onOpen(a)} sx={{ color: '#9ccfff' }}>{t('openFinding')}</Button>}
      </Stack>
      <Typography variant="body2" sx={{ mt: 0.5, color: '#d7e2ee', whiteSpace: 'pre-wrap' }}>{a.message}</Typography>
    </Box>
  );
}

const KEYWORDS = /\b(const|let|var|function|return|if|else|await|async|import|export|from|new|class|public|private|static|true|false|null|undefined|for|while|switch|case|break|throw|try|catch)\b/g;

/** Tiny tokenizer for IDE-like coloring (strings, comments, keywords, numbers, CSS properties). */
function highlight(text: string, language: string): ReactNode[] {
  const out: ReactNode[] = [];
  const rx = language === 'css'
    ? /(\/\*.*?\*\/)|("[^"]*"|'[^']*')|([a-z-]+)(?=\s*:)|(#[0-9a-fA-F]{3,8}|\b\d+(?:px|%|rem|em)?\b)/g
    : /(\/\/.*$|\/\*.*?\*\/|<!--.*?-->)|("(?:\\.|[^"])*"|'(?:\\.|[^'])*'|`(?:\\.|[^`])*`)|(\b(?:const|let|var|function|return|if|else|await|async|import|export|from|new|class|public|private|static|true|false|null|undefined|for|while|switch|case|break|throw|try|catch)\b)|(\b\d+(?:\.\d+)?\b)/g;
  let last = 0; let m: RegExpExecArray | null; let i = 0;
  while ((m = rx.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'k' : 'n';
    out.push(<span key={i++} className={`tok-${cls}`}>{m[0]}</span>);
    last = m.index + m[0].length;
    if (m[0].length === 0) rx.lastIndex++;
  }
  if (last < text.length) out.push(text.slice(last));
  void KEYWORDS;
  return out;
}

const codeSx = (t: any) => ({
  fontFamily: '"Roboto Mono", ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 13, lineHeight: '22px',
  bgcolor: t.palette.mode === 'light' ? '#172d47' : '#0b1626', color: '#e6eef8', borderRadius: 1, overflow: 'auto', maxWidth: '100%',
  '& .tok-c': { color: '#8fa3b8', fontStyle: 'italic' }, '& .tok-s': { color: '#a5e3a0' }, '& .tok-k': { color: '#9ccfff' }, '& .tok-n': { color: '#ffd58a' },
});

function Row({ line, language, highlightLine, side, flagged }: { line: DiffLine; language: string; highlightLine?: number | null; side?: 'old' | 'new'; flagged?: string | null }) {
  const t = useTranslations('ui.diff');
  const n = side === 'old' ? line.oldLine : side === 'new' ? line.newLine : (line.newLine ?? line.oldLine);
  const mark = line.kind === 'add' ? '+' : line.kind === 'del' ? '−' : ' ';
  const target = highlightLine != null && line.newLine === highlightLine && line.kind !== 'del';
  return (
    <Box data-line={n ?? undefined} data-kind={line.kind} sx={{
      display: 'grid', gridTemplateColumns: '44px 18px 1fr', minWidth: 'max-content',
      bgcolor: line.kind === 'add' ? 'rgba(46,160,67,0.28)' : line.kind === 'del' ? 'rgba(248,81,73,0.28)' : target ? 'rgba(255,213,138,0.18)' : 'transparent',
      outline: target ? '1px solid #ffd58a' : 'none', boxShadow: flagged ? `inset 4px 0 0 ${sevColor[flagged] ?? '#ffb454'}` : 'none',
    }} data-flagged={flagged ? 'true' : undefined}>
      <Box component="span" sx={{ textAlign: 'right', pr: 1, color: '#8fa3b8', userSelect: 'none' }}>{n ?? ''}</Box>
      <Box component="span" aria-label={line.kind === 'add' ? t('added') : line.kind === 'del' ? t('removed') : undefined} sx={{ color: line.kind === 'add' ? '#7ee787' : '#ffa198', userSelect: 'none' }}>{mark}</Box>
      <Box component="span" sx={{ whiteSpace: 'pre', pr: 2 }}>{highlight(line.text, language)}</Box>
    </Box>
  );
}

/** IDE-like diff: file header, line numbers, +/- rows; split before/after on desktop, unified on mobile. */
const NONE: DiffAnnotation[] = [];

export function DiffView({ path, language = 'text', lines, highlightLine, webUrl, beforeLabel, afterLabel, context = 4, defaultMode, annotations = NONE, onAnnotation }: {
  path: string; language?: string; lines: DiffLine[]; highlightLine?: number | null; webUrl?: string | null; beforeLabel?: string; afterLabel?: string; context?: number; defaultMode?: 'split' | 'unified';
  annotations?: DiffAnnotation[]; onAnnotation?: (a: DiffAnnotation) => void;
}) {
  const mobile = useIsMobile();
  const t = useTranslations('ui.diff');
  beforeLabel ??= t('before'); afterLabel ??= t('after');
  const [mode, setMode] = useState<'split' | 'unified'>(defaultMode ?? (mobile ? 'unified' : 'split'));
  const [expanded, setExpanded] = useState(false);
  const visible = useMemo(() => {
    if (expanded) return lines;
    const keep = new Set<number>();
    const inBlock = (n?: number | null) => n != null && annotations.some((a) => n >= a.line && n <= a.endLine);
    lines.forEach((l, i) => { if (l.kind !== 'context' || (highlightLine != null && l.newLine === highlightLine) || inBlock(l.newLine)) for (let k = i - context; k <= i + context; k++) keep.add(k); });
    return keep.size === 0 ? lines.slice(0, 40) : lines.filter((_, i) => keep.has(i));
  }, [lines, expanded, context, highlightLine, annotations]);
  // Worst severity covering a new-file line, and the annotations to show right after a line (at the end of their block).
  const order = ['critical', 'high', 'medium', 'low', 'info'];
  const flagOf = (l: DiffLine) => l.kind === 'del' || l.newLine == null ? null
    : annotations.filter((a) => l.newLine! >= a.line && l.newLine! <= a.endLine).map((a) => a.severity).sort((x, y) => order.indexOf(x) - order.indexOf(y))[0] ?? null;
  const shownNew = visible.filter((l) => l.kind !== 'del' && l.newLine != null).map((l) => l.newLine!);
  const anchor = (a: DiffAnnotation) => shownNew.filter((n) => n <= a.endLine && n >= a.line).pop() ?? null;
  const after = (l: DiffLine) => l.kind === 'del' || l.newLine == null ? [] : annotations.filter((a) => anchor(a) === l.newLine);
  const outside = annotations.filter((a) => anchor(a) == null);
  const adds = lines.filter((l) => l.kind === 'add').length; const dels = lines.filter((l) => l.kind === 'del').length;
  const effective = mobile ? 'unified' : mode;
  return (
    <Box sx={{ mb: 2 }}>
      <Stack direction="row" alignItems="center" spacing={1} useFlexGap flexWrap="wrap" sx={{ mb: 1 }}>
        <Typography variant="subtitle1" component="h3" sx={{ fontFamily: 'monospace', overflowWrap: 'anywhere' }}>{path}</Typography>
        <Chip size="small" label={language} variant="outlined" />
        <Chip size="small" label={`+${adds}`} sx={{ color: 'success.main' }} variant="outlined" />
        <Chip size="small" label={`−${dels}`} sx={{ color: 'error.main' }} variant="outlined" />
        <Box sx={{ flex: 1 }} />
        {!mobile && (
          <ToggleButtonGroup size="small" exclusive value={mode} onChange={(_, v) => v && setMode(v)} aria-label={t('mode')}>
            <ToggleButton value="split">{t('split')}</ToggleButton>
            <ToggleButton value="unified">{t('unified')}</ToggleButton>
          </ToggleButtonGroup>
        )}
        <Button size="small" onClick={() => setExpanded((e) => !e)}>{expanded ? t('collapse') : t('expand')}</Button>
        {annotations.length > 0 && <Chip size="small" color="warning" label={t('flagged', { count: annotations.length })} />}
        {webUrl && <Link href={webUrl} target="_blank" rel="noopener noreferrer" sx={{ fontWeight: 600 }}>{t('openGit')}</Link>}
      </Stack>
      {outside.length > 0 && <Box sx={(th) => ({ ...codeSx(th), mb: 1, py: 0.5 })}>{outside.map((a) => <AnnotationBox key={a.code + a.line} a={a} onOpen={onAnnotation} />)}</Box>}
      {effective === 'unified' ? (
        <Box role="table" aria-label={`Diff ${path}`} sx={codeSx}>{visible.map((l, i) => <Fragment key={i}><Row line={l} language={language} highlightLine={highlightLine} flagged={flagOf(l)} />{after(l).map((a) => <AnnotationBox key={a.code + a.line} a={a} onOpen={onAnnotation} />)}</Fragment>)}</Box>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
          {(['old', 'new'] as const).map((side) => (
            <Box key={side} sx={{ minWidth: 0 }}>
              <Typography variant="caption" color="text.secondary">{side === 'old' ? beforeLabel : afterLabel}</Typography>
              <Box role="table" aria-label={`${side === 'old' ? beforeLabel : afterLabel} · ${path}`} sx={codeSx}>
                {visible.filter((l) => (side === 'old' ? l.kind !== 'add' : l.kind !== 'del')).map((l, i) => <Fragment key={i}><Row line={l} language={language} highlightLine={side === 'new' ? highlightLine : null} side={side} flagged={side === 'new' ? flagOf(l) : null} />{side === 'new' && after(l).map((a) => <AnnotationBox key={a.code + a.line} a={a} onOpen={onAnnotation} />)}</Fragment>)}
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}

export interface LogLine { id?: number | string; source: string; level: string; text: string; scenario?: string; createdAt?: string; version?: string | number; agentRole?: AgentRoleId }

const levelColor: Record<string, string> = { error: '#ffa198', warn: '#ffd58a', debug: '#c8a8ff', info: '#e6eef8' };

/** Logs by source (Browser, stdout, stderr, HTTP) with jumps to the next warning, error or leftover debug line. */
/** Clock time (HH:mm:ss) of a log line, in the user's time zone when given. */
const clock = (iso: string, timeZone?: string) => new Date(iso).toLocaleTimeString('en-GB', { hour12: false, timeZone: timeZone || undefined });

export function LogView({ lines, empty, height = 360, timeZone }: { lines: LogLine[]; empty?: string; height?: number; timeZone?: string }) {
  const t = useTranslations('ui.log');
  const [source, setSource] = useState<string>('all');
  const ref = useRef<HTMLDivElement>(null);
  const [cursor, setCursor] = useState<Record<string, number>>({});
  // Follows the newest line like a terminal, unless the reader has scrolled up to read older lines.
  const [follow, setFollow] = useState(true);
  const sources = Array.from(new Set(lines.map((l) => l.source)));
  const shown = lines.filter((l) => source === 'all' || l.source === source);
  const toBottom = () => { const el = ref.current; if (el) el.scrollTop = el.scrollHeight; };
  useLayoutEffect(() => { if (follow) toBottom(); }, [shown.length, source, follow]); // eslint-disable-line react-hooks/exhaustive-deps
  const onScroll = () => { const el = ref.current; if (el) setFollow(el.scrollHeight - el.scrollTop - el.clientHeight < 24); };
  const jump = (level: string) => {
    const idx = shown.map((l, i) => (l.level === level ? i : -1)).filter((i) => i >= 0);
    if (idx.length === 0) return;
    const next = idx.find((i) => i > (cursor[level] ?? -1)) ?? idx[0];
    setCursor({ ...cursor, [level]: next });
    setFollow(false);
    const el = ref.current?.querySelector<HTMLElement>(`[data-index="${next}"]`);
    el?.scrollIntoView({ block: 'center' }); el?.focus();
  };
  const count = (lvl: string) => shown.filter((l) => l.level === lvl).length;
  return (
    <Box>
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mb: 1 }}>
        <ToggleButtonGroup size="small" exclusive value={source} onChange={(_, v) => v && setSource(v)} aria-label={t('source')}>
          <ToggleButton value="all">{t('all')}</ToggleButton>
          {sources.map((s) => <ToggleButton key={s} value={s}>{t.has(`sources.${s}` as any) ? t(`sources.${s}` as any) : s}</ToggleButton>)}
        </ToggleButtonGroup>
        <Button size="small" color="error" disabled={!count('error')} onClick={() => jump('error')}>{t('nextError', { count: count('error') })}</Button>
        <Button size="small" color="warning" disabled={!count('warn')} onClick={() => jump('warn')}>{t('warnings', { count: count('warn') })}</Button>
        <Button size="small" disabled={!count('debug')} onClick={() => jump('debug')}>{t('debug', { count: count('debug') })}</Button>
        {!follow && shown.length > 0 && <Button size="small" data-testid="log-latest" onClick={() => { setFollow(true); toBottom(); }}>{t('latest')}</Button>}
      </Stack>
      {shown.length === 0 ? <Typography variant="body2" color="text.secondary">{empty ?? t('empty')}</Typography> : (
        <Box ref={ref} onScroll={onScroll} sx={[codeSx, { maxHeight: height, p: 1 }]} role="log" aria-live="off">
          {shown.map((l, i) => (
            <Box key={l.id ?? i} data-index={i} data-level={l.level} tabIndex={-1} sx={{ display: 'flex', flexWrap: l.agentRole ? 'wrap' : undefined, alignItems: l.agentRole ? 'center' : undefined, gap: 1, color: levelColor[l.level] ?? '#e6eef8', '&:focus': { outline: '1px solid #ffd58a' } }}>
              {l.createdAt && <Box component="span" sx={{ color: '#8fa3b8', flexShrink: 0 }}>{clock(l.createdAt, timeZone)}</Box>}
              <Box component="span" sx={{ color: '#8fa3b8', minWidth: 64, flexShrink: 0 }}>{l.agentRole ? <AgentIdentity role={l.agentRole} size={21} /> : t.has(`sources.${l.source}` as any) ? t(`sources.${l.source}` as any) : l.source}{l.version != null ? ` · ${l.version}` : ''}</Box>
              <Box component="span" sx={{ minWidth: 44, flexShrink: 0, textTransform: 'uppercase', fontSize: 11 }}>{l.level}</Box>
              <Box component="span" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{l.scenario ? <Fragment><Box component="span" sx={{ color: '#9ccfff' }}>[{l.scenario}] </Box>{l.text}</Fragment> : l.text}</Box>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
