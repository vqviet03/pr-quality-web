import { Box, Button, Chip, Link, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { Fragment, useMemo, useRef, useState, type ReactNode } from 'react';
import { useIsMobile } from './layout';
import { useTranslations } from '@prq/i18n';

export interface DiffLine { kind: 'context' | 'add' | 'del'; oldLine?: number | null; newLine?: number | null; text: string }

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

function Row({ line, language, highlightLine, side }: { line: DiffLine; language: string; highlightLine?: number | null; side?: 'old' | 'new' }) {
  const t = useTranslations('ui.diff');
  const n = side === 'old' ? line.oldLine : side === 'new' ? line.newLine : (line.newLine ?? line.oldLine);
  const mark = line.kind === 'add' ? '+' : line.kind === 'del' ? '−' : ' ';
  const target = highlightLine != null && line.newLine === highlightLine && line.kind !== 'del';
  return (
    <Box data-line={n ?? undefined} data-kind={line.kind} sx={{
      display: 'grid', gridTemplateColumns: '44px 18px 1fr', minWidth: 'max-content',
      bgcolor: line.kind === 'add' ? 'rgba(46,160,67,0.28)' : line.kind === 'del' ? 'rgba(248,81,73,0.28)' : target ? 'rgba(255,213,138,0.18)' : 'transparent',
      outline: target ? '1px solid #ffd58a' : 'none',
    }}>
      <Box component="span" sx={{ textAlign: 'right', pr: 1, color: '#8fa3b8', userSelect: 'none' }}>{n ?? ''}</Box>
      <Box component="span" aria-label={line.kind === 'add' ? t('added') : line.kind === 'del' ? t('removed') : undefined} sx={{ color: line.kind === 'add' ? '#7ee787' : '#ffa198', userSelect: 'none' }}>{mark}</Box>
      <Box component="span" sx={{ whiteSpace: 'pre', pr: 2 }}>{highlight(line.text, language)}</Box>
    </Box>
  );
}

/** IDE-like diff: file header, line numbers, +/- rows; split before/after on desktop, unified on mobile. */
export function DiffView({ path, language = 'text', lines, highlightLine, webUrl, beforeLabel, afterLabel, context = 4, defaultMode }: {
  path: string; language?: string; lines: DiffLine[]; highlightLine?: number | null; webUrl?: string | null; beforeLabel?: string; afterLabel?: string; context?: number; defaultMode?: 'split' | 'unified';
}) {
  const mobile = useIsMobile();
  const t = useTranslations('ui.diff');
  beforeLabel ??= t('before'); afterLabel ??= t('after');
  const [mode, setMode] = useState<'split' | 'unified'>(defaultMode ?? (mobile ? 'unified' : 'split'));
  const [expanded, setExpanded] = useState(false);
  const visible = useMemo(() => {
    if (expanded) return lines;
    const keep = new Set<number>();
    lines.forEach((l, i) => { if (l.kind !== 'context' || (highlightLine != null && l.newLine === highlightLine)) for (let k = i - context; k <= i + context; k++) keep.add(k); });
    return keep.size === 0 ? lines.slice(0, 40) : lines.filter((_, i) => keep.has(i));
  }, [lines, expanded, context, highlightLine]);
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
        {webUrl && <Link href={webUrl} target="_blank" rel="noopener noreferrer" sx={{ fontWeight: 600 }}>{t('openGit')}</Link>}
      </Stack>
      {effective === 'unified' ? (
        <Box role="table" aria-label={`Diff ${path}`} sx={codeSx}>{visible.map((l, i) => <Row key={i} line={l} language={language} highlightLine={highlightLine} />)}</Box>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
          {(['old', 'new'] as const).map((side) => (
            <Box key={side} sx={{ minWidth: 0 }}>
              <Typography variant="caption" color="text.secondary">{side === 'old' ? beforeLabel : afterLabel}</Typography>
              <Box role="table" aria-label={`${side === 'old' ? beforeLabel : afterLabel} · ${path}`} sx={codeSx}>
                {visible.filter((l) => (side === 'old' ? l.kind !== 'add' : l.kind !== 'del')).map((l, i) => <Row key={i} line={l} language={language} highlightLine={side === 'new' ? highlightLine : null} side={side} />)}
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}

export interface LogLine { id?: number | string; source: string; level: string; text: string; scenario?: string; createdAt?: string; version?: string | number }

const levelColor: Record<string, string> = { error: '#ffa198', warn: '#ffd58a', debug: '#c8a8ff', info: '#e6eef8' };

/** Logs by source (Browser, stdout, stderr, HTTP) with jumps to the next warning, error or leftover debug line. */
export function LogView({ lines, empty, height = 360 }: { lines: LogLine[]; empty?: string; height?: number }) {
  const t = useTranslations('ui.log');
  const [source, setSource] = useState<string>('all');
  const ref = useRef<HTMLDivElement>(null);
  const [cursor, setCursor] = useState<Record<string, number>>({});
  const sources = Array.from(new Set(lines.map((l) => l.source)));
  const shown = lines.filter((l) => source === 'all' || l.source === source);
  const jump = (level: string) => {
    const idx = shown.map((l, i) => (l.level === level ? i : -1)).filter((i) => i >= 0);
    if (idx.length === 0) return;
    const next = idx.find((i) => i > (cursor[level] ?? -1)) ?? idx[0];
    setCursor({ ...cursor, [level]: next });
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
      </Stack>
      {shown.length === 0 ? <Typography variant="body2" color="text.secondary">{empty ?? t('empty')}</Typography> : (
        <Box ref={ref} sx={[codeSx, { maxHeight: height, p: 1 }]} role="log" aria-live="off">
          {shown.map((l, i) => (
            <Box key={l.id ?? i} data-index={i} data-level={l.level} tabIndex={-1} sx={{ display: 'flex', gap: 1, color: levelColor[l.level] ?? '#e6eef8', '&:focus': { outline: '1px solid #ffd58a' } }}>
              <Box component="span" sx={{ color: '#8fa3b8', minWidth: 64, flexShrink: 0 }}>{l.source}{l.version != null ? `·${l.version}` : ''}</Box>
              <Box component="span" sx={{ minWidth: 44, flexShrink: 0, textTransform: 'uppercase', fontSize: 11 }}>{l.level}</Box>
              <Box component="span" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{l.scenario ? <Fragment><Box component="span" sx={{ color: '#9ccfff' }}>[{l.scenario}] </Box>{l.text}</Fragment> : l.text}</Box>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
