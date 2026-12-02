import { Box, Collapse, Stack, Typography } from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ExpandLess from '@mui/icons-material/ExpandLess';
import SmartToy from '@mui/icons-material/SmartToy';
import Build from '@mui/icons-material/Build';
import CheckCircle from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import PlayArrow from '@mui/icons-material/PlayArrow';
import { useEffect, useState } from 'react';
import { useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { RunStatusChip } from './chips';
import { Section, formatTime } from './layout';

interface Step { seq: number; kind: 'start' | 'tool' | 'done' | 'error'; name: string; detail: string; durationMs: number; at: string }
interface Run { id: string; role: string; providerName: string; model: string; status: string; error?: string; durationMs: number; createdAt: string; costUsd: number; steps: Step[] }

const icon = { start: <PlayArrow fontSize="small" />, tool: <Build fontSize="small" />, done: <CheckCircle fontSize="small" color="success" />, error: <ErrorIcon fontSize="small" color="error" /> };

/**
 * What the agents did for one task (review run, scan, solution, finding chat, Runbox session): each run with its steps —
 * started on which model, every file read or search, the result with tokens and cost, or the error. Refreshes while running.
 */
export function AgentTrace({ subject, defaultOpen }: { subject: string | null | undefined; defaultOpen?: boolean }) {
  const t = useTranslations('ui.trace');
  const tz = useTz();
  const q = useApi<Run[]>(subject ? `/v1/agent-runs?subject=${encodeURIComponent(subject)}` : null, {
    refetchInterval: (query) => (((query.state.data as Run[] | undefined) ?? []).some((r) => r.status === 'Running') ? 2500 : 15000),
  });
  const runs = q.data ?? [];
  const running = runs.some((r) => r.status === 'Running');
  const [open, setOpen] = useState(Boolean(defaultOpen));
  useEffect(() => { if (running) setOpen(true); }, [running]);
  if (!subject || runs.length === 0) return null;
  const tool = (name: string) => (t.has(`tool.${name}` as any) ? t(`tool.${name}` as any) : name);
  const role = (name: string) => (t.has(`role.${name}` as any) ? t(`role.${name}` as any) : name);
  return (
    <Section title={
      <Box component="button" type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} data-testid="agent-trace-toggle"
        sx={{ border: 0, bgcolor: 'transparent', color: 'inherit', font: 'inherit', p: 0, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 1 }}>
        <SmartToy fontSize="small" />{t('title', { count: runs.length })}{running && <RunStatusChip value="Running" />}{open ? <ExpandLess /> : <ExpandMore />}
      </Box>}>
      <Collapse in={open}>
        <Stack spacing={1.5} data-testid="agent-trace">
          {runs.map((r) => (
            <Box key={r.id} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1.25 }} data-role={r.role}>
              <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap" sx={{ mb: 0.75 }}>
                <Typography sx={{ fontWeight: 700 }}>{role(r.role)}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {r.providerName} · {r.model} · {formatTime(r.createdAt, tz)}{r.durationMs ? ` · ${(r.durationMs / 1000).toFixed(1)} s` : ''}{r.costUsd ? ` · $${r.costUsd.toFixed(4)}` : ''}
                </Typography>
                <RunStatusChip value={r.status === 'Succeeded' ? 'Passed' : r.status === 'Failed' ? 'Failed' : 'Running'} />
              </Stack>
              <Box component="ol" sx={{ m: 0, pl: 0, listStyle: 'none' }}>
                {r.steps.map((s) => (
                  <Box component="li" key={s.seq} data-kind={s.kind}
                    sx={{ display: 'grid', gridTemplateColumns: '24px 1fr auto', gap: 1, alignItems: 'start', py: 0.4, borderTop: s.seq > 1 ? 1 : 0, borderColor: 'divider' }}>
                    <Box sx={{ pt: 0.25, color: 'text.secondary' }}>{icon[s.kind] ?? icon.tool}</Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{s.kind === 'tool' ? tool(s.name) : t(`kind.${s.kind}` as any)}</Typography>
                      {s.detail && (
                        <Typography variant="caption" component="div" color="text.secondary"
                          sx={{ fontFamily: s.kind === 'tool' ? 'monospace' : undefined, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{s.detail}</Typography>
                      )}
                    </Box>
                    <Typography variant="caption" color="text.secondary">{s.durationMs ? `${s.durationMs} ms` : ''}</Typography>
                  </Box>
                ))}
              </Box>
              {r.error && <Typography variant="body2" color="error" sx={{ mt: 0.5 }}>{r.error}</Typography>}
            </Box>
          ))}
        </Stack>
      </Collapse>
    </Section>
  );
}
