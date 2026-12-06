import { Box, Chip, IconButton, InputBase, MenuItem, Select, Stack, Tooltip, Typography } from '@mui/material';
import ContentCopy from '@mui/icons-material/ContentCopy';
import Search from '@mui/icons-material/Search';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { RunboxEvent } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { AgentAvatar, useAgents } from './agent-avatar';
import { agentIdentities, type AgentRoleId } from './agent-identities';

type Category = 'chat' | 'commands' | 'output';
type Level = 'info' | 'warn' | 'error' | 'debug';

export interface TerminalLine {
  id: string | number;
  at?: string;
  version?: string;
  kind: string;
  source?: string;
  stream?: string;
  level?: string;
  text?: string;
  data?: any;
  role?: AgentRoleId;
}

const environmentMessages = ['env.setup', 'env.profile', 'env.diagnosing', 'env.repaired', 'env.code_error'];

type RunLog = { id: number; createdAt: string; source: string; scenario?: string; level: string; text: string };

export function terminalFromRunLogs(lines: RunLog[], version?: string): TerminalLine[] {
  return lines.map(l => {
    const base = { id: l.id, at: l.createdAt, level: l.level, version };
    if (l.source === 'agent') {
      let data;
      try { data = JSON.parse(l.text); } catch { /* Older rows may be plain text. */ }
      return data && typeof data === 'object' && l.scenario?.startsWith('agent.')
        ? { ...base, kind: l.scenario, role: 'runbox_env', data }
        : { ...base, kind: 'chat', role: 'runbox_env', text: l.text };
    }
    if (l.source === 'system' && l.scenario && environmentMessages.includes(l.scenario))
      return { ...base, kind: 'chat', role: 'runbox_env', text: l.text };
    return { ...base, kind: l.source === 'system' ? 'system' : 'output', source: l.source, stream: l.source, text: l.text, data: { scenario: l.scenario } };
  });
}

export function terminalFromRunboxEvents(events: RunboxEvent[]): TerminalLine[] {
  return events.flatMap((e): TerminalLine[] => {
    const p = e.payload ?? {};
    const base = { id: e.seq, at: e.createdAt, version: `v${e.version}` };
    if (e.type === 'env.output' || e.type === 'terminal.output')
      return [{ ...base, kind: 'output', source: p.source ?? 'terminal', stream: p.stream, text: p.text }];
    if (e.type === 'terminal.command' || e.type === 'terminal.exit' || e.type === 'http.exchange')
      return [{ ...base, kind: e.type, source: e.type === 'http.exchange' ? 'http' : 'terminal', data: p }];
    if (e.type === 'log') return [{ ...base, kind: 'output', source: p.source, level: p.level, text: p.text, data: { scenario: p.scenario } }];
    if (e.channel === 'env' && e.type.startsWith('agent.')) return [{ ...base, kind: e.type, role: 'runbox_env', data: p }];
    if (e.channel === 'env' && e.type.startsWith('env.')) {
      const role = environmentMessages.includes(e.type) ? 'runbox_env' : undefined;
      const level = ['env.failed', 'env.code_error', 'env.unresolved'].includes(e.type) ? 'error' : e.type === 'env.repaired' ? 'warn' : 'info';
      return [{ ...base, kind: role ? 'chat' : 'system', role, level, text: p.message ?? e.type }];
    }
    if (e.channel === 'activity') return [{ ...base, kind: 'activity', source: 'activity', level: p.status === 'failed' ? 'error' : 'info', data: p }];
    return [];
  });
}

const colors = {
  bg: '#101722', surface: '#171f2d', border: '#303c4e', text: '#e4edf8', muted: '#a1afc3',
  info: '#9dc9fd', warn: '#f7c675', error: '#ffa198', debug: '#cfafff', success: '#91dbaa',
};

const categoryOf = (line: TerminalLine): Category => {
  if (['chat', 'agent.start', 'agent.note', 'agent.done'].includes(line.kind)) return 'chat';
  if (line.kind !== 'output' && line.kind !== 'system') return 'commands';
  return 'output';
};

function levelOf(line: TerminalLine): Level {
  const d = line.data ?? {};
  if ((typeof d.exitCode === 'number' && d.exitCode !== 0) || d.timedOut ||
    (line.kind === 'agent.browse_result' && d.ready === false) ||
    (line.kind === 'agent.restart_result' && d.ok === false) ||
    (d.status ?? d.response?.status) >= 400) return 'error';
  if (line.level === 'error' || line.level === 'debug' || line.level === 'warn') return line.level;
  return line.stream === 'stderr' ? 'warn' : 'info';
}

// Highlights the original substrings without parsing or rewriting the log.
function LogText({ text, command = false }: { text: string; command?: boolean }) {
  const tokens = command
    ? /(\[ẩn\]|"(?:\\.|[^"\\])*"|'[^']*'|--?[\w-]+\b|(?:^|\s)[A-Za-z_][\w]*(?==)|\$\{[^}]+\}|\$[\w]+|&&|\|\||[|;<>])/g
    : /(\[ẩn\]|"(?:\\.|[^"\\])*"(?=\s*:)|\b[\w.-]+(?==)|\b(?:ERROR|WARN(?:ING)?|DEBUG|INFO|TRACE|FATAL)\b)/gi;
  return <>{text.split(tokens).map((part, index) => {
    if (index % 2 === 0) return part;
    const color = part === '[ẩn]' ? colors.warn
      : /^(error|fatal)$/i.test(part) ? colors.error : /^warn(ing)?$/i.test(part) ? colors.warn
        : part.startsWith('-') ? colors.debug : command && /^['"]/.test(part) ? colors.success : colors.info;
    return <Box key={index} component="span" sx={{ color, fontWeight: 600, bgcolor: part === '[ẩn]' ? '#453822' : undefined }}>{part}</Box>;
  })}</>;
}

const clock = (at?: string, timeZone?: string) => at ? new Date(at).toLocaleTimeString('en-GB', { timeZone, hour12: false }) : '';
const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');

export function VmTerminal({ lines, live, height = 540, timeZone }: { lines: TerminalLine[]; live?: boolean; height?: number; timeZone?: string }) {
  const t = useTranslations('ui.terminal');
  const agents = useAgents().data;
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [level, setLevel] = useState<Level | 'all'>('all');
  const [source, setSource] = useState('');
  const [query, setQuery] = useState('');
  const scroll = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const entries = useMemo(() => lines.map(line => {
    const profile = agents?.find(a => a.role === line.role);
    const name = profile?.name ?? (line.role ? agentIdentities[line.role].name : undefined);
    return { line, name, avatar: profile?.avatar ?? line.role, category: categoryOf(line), level: levelOf(line),
      search: normalize([line.text, line.source, line.stream, line.kind, line.version, name, JSON.stringify(line.data ?? '')].join(' ')) };
  }), [agents, lines]);
  const needle = normalize(query.trim());
  const sources = [...new Set(entries.flatMap(({ line }) => [line.source, line.stream].filter((value): value is string => Boolean(value))))].sort();
  const shown = entries.filter(e => (category === 'all' || category === e.category) && (level === 'all' || level === e.level) &&
    (!source || e.line.source === source || e.line.stream === source) && e.search.includes(needle));

  useEffect(() => {
    if (live && following.current && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [lines, live]);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0;
  }, [category, level, needle, source]);

  function content(line: TerminalLine) {
    const d = line.data ?? {};
    switch (line.kind) {
      case 'chat': case 'output': case 'system': return line.text ?? '';
      case 'agent.start': case 'agent.note': return [d.message, d.error].filter(Boolean).join('\n');
      case 'agent.done': return [d.summary, d.explanation].filter(Boolean).join('\n');
      case 'agent.command': case 'terminal.command': return d.command ?? '';
      case 'agent.exit': case 'terminal.exit': return d.timedOut ? t('timedOut', { ms: d.ms ?? d.durationMs }) : t('exit', { code: d.exitCode, ms: d.ms ?? d.durationMs });
      case 'agent.request': return `${d.method} ${d.path} → ${d.status} (${d.ms} ms)`;
      case 'http.exchange': return `${d.request?.method ?? ''} ${d.request?.path ?? ''} → ${d.response?.status ?? ''} (${d.response?.timeMs ?? 0} ms)`;
      case 'agent.restart': return `${t('restart')} ${Object.entries(d.patch ?? {}).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(' ')}`;
      case 'agent.restart_result': return d.ok ? t('ready') : `${t('notReady', { step: d.step ?? '' })} · ${d.message ?? ''}`;
      case 'agent.browse': return `${t('browse')} ${d.route ?? ''} ${d.viewport?.join('×') ?? ''}`.trimEnd();
      case 'agent.browse_result': return [t(d.ready ? 'pageReady' : 'pageNotReady'), d.reason, d.errors > 0 ? t('pageErrors', { count: d.errors }) : '', ...(d.problems ?? []), d.text].filter(Boolean).join('\n');
      case 'agent.mocks': return [t('mocks', { total: d.total ?? 0 }), d.paths?.join(', '), d.reason].filter(Boolean).join('\n');
      default: return [line.text ?? line.kind, d.tool ?? d.name ?? d.title ?? d.path, d.status, d.message].filter(Boolean).join(' · ');
    }
  }

  return (
    <Box data-testid="vm-terminal" sx={{ bgcolor: colors.bg, border: `1px solid ${colors.border}`, borderRadius: 1, minWidth: 0, color: colors.text }}>
      <Stack direction="row" alignItems="center" gap={0.75} useFlexGap flexWrap="wrap" sx={{ p: 1, borderBottom: `1px solid ${colors.border}` }}>
        {(['all', 'chat', 'commands', 'output'] as const).map(f => <Chip key={f} size="small" label={t(`filter.${f}`)} onClick={() => setCategory(f)}
          aria-pressed={category === f} data-testid={`terminal-filter-${f}`}
          sx={{ height: 25, color: category === f ? colors.bg : colors.muted, bgcolor: category === f ? colors.info : colors.surface,
            '&:hover, &:focus-visible': { bgcolor: category === f ? colors.info : colors.border } }} />)}
        <Select size="small" value={level} onChange={e => setLevel(e.target.value as Level | 'all')} inputProps={{ 'aria-label': t('level') }}
          sx={{ color: colors.text, fontSize: 12, height: 27, '& fieldset': { borderColor: colors.border }, '& svg': { color: colors.muted } }}>
          {(['all', 'error', 'warn', 'info', 'debug'] as const).map(v => <MenuItem key={v} value={v}>{t(`severity.${v}`)}</MenuItem>)}
        </Select>
        {sources.length > 1 && <Select size="small" value={source} displayEmpty onChange={e => setSource(e.target.value)} inputProps={{ 'aria-label': t('source') }}
          sx={{ color: colors.text, fontSize: 12, height: 27, '& fieldset': { borderColor: colors.border }, '& svg': { color: colors.muted } }}>
          <MenuItem value="">{t('allSources')}</MenuItem>
          {sources.map(value => <MenuItem key={value} value={value}>{value}</MenuItem>)}
        </Select>}
        <InputBase value={query} onChange={e => setQuery(e.target.value)} placeholder={t('search')} inputProps={{ 'aria-label': t('search') }}
          startAdornment={<Search sx={{ color: colors.muted, mr: 0.5, fontSize: 17 }} />}
          sx={{ color: colors.text, fontSize: 12, border: `1px solid ${colors.border}`, borderRadius: 1, px: 0.75, height: 27, flexGrow: 1, minWidth: 130 }} />
        {live && <Typography variant="caption" sx={{ color: colors.success }}>● {t('live')}</Typography>}
      </Stack>
      <Box ref={scroll} role="log" aria-label={t('title')} onScroll={e => {
        const el = e.currentTarget;
        following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
      }} sx={{ maxHeight: height, minHeight: 90, overflowY: 'auto', fontFamily: '"Roboto Mono", ui-monospace, monospace', fontSize: 12, lineHeight: 1.55 }}>
        {shown.length === 0 && <Box sx={{ p: 1.25, color: colors.muted }}>{lines.length ? t('noMatch') : t('empty')}</Box>}
        {shown.map(({ line, name, avatar, level: severity, category: type }) => {
          const text = content(line);
          const shell = line.kind === 'agent.command' || line.kind === 'terminal.command';
          return <Box key={line.id} data-kind={line.kind} data-category={type} data-level={severity}
            sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 1, px: 1, py: 0.45, '& + &': { borderTop: `1px solid ${colors.surface}` } }}>
            <Box component="span" sx={{ color: colors.muted, minWidth: '8ch' }}>{clock(line.at, timeZone)}</Box>
            <Stack direction="row" gap={0.75} alignItems="center" useFlexGap flexWrap="wrap" sx={{ minWidth: 0, maxWidth: '100%', fontSize: 11 }}>
              {type !== 'chat' && <Box component="span" sx={{ color: colors[severity], textTransform: 'uppercase', fontWeight: 700 }}>{line.stream ?? severity}{line.stream && line.stream !== severity && severity !== 'info' ? ` · ${severity}` : ''}</Box>}
              {line.source && line.source !== line.stream && <Box component="span" sx={{ color: colors.muted, overflowWrap: 'anywhere' }}>{line.source}</Box>}
              {line.version && <Box component="span" sx={{ color: colors.muted, overflowWrap: 'anywhere' }}>{line.version}</Box>}
            </Stack>
            {type === 'chat' ? (
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.75, minWidth: 0, flex: '1 1 200px', my: 0.15 }}>
                {name && <AgentAvatar avatar={avatar} name={name} size={18} />}
                <Box sx={{ minWidth: 0, bgcolor: colors.surface, borderRadius: 1.5, px: 0.9, py: 0.3, fontFamily: 'Roboto, sans-serif', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {(name || line.data?.author) && <Box component="span" sx={{ color: severity === 'error' ? colors.error : colors.debug, fontWeight: 700, mr: 0.75 }}>{name ?? line.data.author}</Box>}
                  <LogText text={text} />
                </Box>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', alignItems: 'flex-start', flex: '1 1 200px', gap: 0.75, minWidth: 0 }}>
                <Box component="span" sx={{ flex: 1, minWidth: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: shell ? colors.success : severity === 'info' ? colors.text : colors[severity] }}>
                  {shell && '$ '}{line.data?.scenario && <Box component="span" sx={{ color: colors.info }}>[{line.data.scenario}] </Box>}<LogText text={text} command={shell} />
                </Box>
                {shell && <Tooltip title={t('copy')}><IconButton size="small" aria-label={t('copy')} sx={{ color: colors.muted, p: 0.25 }} onClick={() => void navigator.clipboard?.writeText(text).catch(() => {})}><ContentCopy sx={{ fontSize: 13 }} /></IconButton></Tooltip>}
              </Box>
            )}
          </Box>;
        })}
      </Box>
    </Box>
  );
}
