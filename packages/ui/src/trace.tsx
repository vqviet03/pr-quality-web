import { Box, Collapse, Stack, Typography } from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ExpandLess from '@mui/icons-material/ExpandLess';
import Build from '@mui/icons-material/Build';
import CheckCircle from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import PlayArrow from '@mui/icons-material/PlayArrow';
import { useState } from 'react';
import { useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { AgentActivity, AgentIdentity } from './agent-activity';
import { agentIdentities, type AgentRoleId } from './agent-identities';
import { RunStatusChip } from './chips';
import { Section, formatTime } from './layout';

interface Step { seq: number; kind: string; name: string; detail: string; durationMs: number; at: string }
interface Run { id: string; role: AgentRoleId | 'runner'; providerName: string; model: string; status: string; error?: string; errorCode?: string | null; durationMs: number; createdAt: string; costUsd?: number | null; steps: Step[]; progress?: { completed: number; total: number } }
const active = (status: string) => ['Queued', 'Preparing', 'Running'].includes(status);
const statusChip = (status: string) => status === 'Succeeded' ? 'Passed' : status === 'Interrupted' ? 'Error' : status;

export function AgentTrace({ subject, defaultOpen, pendingRole, pendingMessage, progress }: {
  subject: string | null | undefined; defaultOpen?: boolean; pendingRole?: AgentRoleId | 'runner'; pendingMessage?: string;
  progress?: { completed: number; total: number };
}) {
  const t = useTranslations('ui.trace');
  const tz = useTz();
  const q = useApi<Run[]>(subject ? `/v1/agent-runs?subject=${encodeURIComponent(subject)}` : null, {
    refetchInterval: (query) => pendingRole || ((query.state.data as Run[] | undefined) ?? []).some((r) => active(r.status)) ? 2000 : 15000,
  });
  const runs = (q.data ?? []).filter(r => r.role === 'runner' || Object.hasOwn(agentIdentities, r.role));
  const running = runs.filter(r => active(r.status));
  const [expanded, setExpanded] = useState<boolean>();
  const open = expanded ?? Boolean(defaultOpen);
  if (!runs.length && !pendingRole) return null;
  const tool = (name: string) => t.has(`tool.${name}` as any) ? t(`tool.${name}` as any) : name;
  const activity = (name: string) => t.has(`activity.${name}` as any) ? t(`activity.${name}` as any) : t('working');
  const message = (r: Run) => {
    const latest = r.steps.at(-1);
    if (latest?.kind === 'tool_running') return t('using', { tool: tool(latest.name) });
    if (r.role === 'runner' && latest?.detail) return latest.detail;
    return activity(r.steps.find(s => s.kind === 'activity')?.name ?? r.role);
  };
  return (
    <Section title={
      <Box component="button" type="button" onClick={() => setExpanded(!open)} aria-expanded={open} data-testid="agent-trace-toggle"
        sx={{ border: 0, bgcolor: 'transparent', color: 'inherit', font: 'inherit', p: 0, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
        {t('title')}{open ? <ExpandLess fontSize="small" /> : <ExpandMore fontSize="small" />}
      </Box>}>
      <Stack spacing={1.25}>
        {running.map(r => <AgentActivity key={r.id} role={r.role} message={message(r)} busy progress={r.progress ?? progress} />)}
        {running.length === 0 && pendingRole && <AgentActivity role={pendingRole} message={pendingMessage} busy progress={progress} />}
        <Collapse in={open}>
          <Stack spacing={1.5} data-testid="agent-trace">
            {runs.map(r => (
              <Box key={r.id} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1.25 }} data-role={r.role}>
                <AgentIdentity role={r.role}>
                  <RunStatusChip value={statusChip(r.status)} />
                  <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                    {[r.role !== 'runner' && r.providerName, r.model, formatTime(r.createdAt, tz), r.durationMs && `${(r.durationMs / 1000).toFixed(1)} s`, r.costUsd && `$${r.costUsd.toFixed(4)}`].filter(Boolean).join(' · ')}
                  </Typography>
                </AgentIdentity>
                {r.status === 'SystemError' && r.errorCode && <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>{t('systemError', { code: r.errorCode })}</Typography>}
                <Box component="ol" sx={{ mt: 0.75, mb: 0, pl: 0, listStyle: 'none' }}>
                  {r.steps.map(s => {
                    const isTool = s.kind.startsWith('tool');
                    const label = isTool || r.role === 'runner' && ['done', 'error'].includes(s.kind)
                      ? tool(s.name) : s.kind === 'activity' ? activity(s.name) : t(`kind.${s.kind}` as any);
                    const detail = s.detail || (isTool ? t(`kind.${s.kind}` as any) : '');
                    const Icon = isTool ? Build : s.kind === 'done' ? CheckCircle : s.kind === 'error' ? ErrorIcon : PlayArrow;
                    return <Box component="li" key={s.seq} data-kind={s.kind}
                      sx={{ display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr) auto', gap: 1, alignItems: 'start', py: 0.5, borderTop: 1, borderColor: 'divider' }}>
                      <Icon fontSize="small" color="action" />
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{label}</Typography>
                        {detail && <Typography variant="caption" component="div" color="text.secondary" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{detail}</Typography>}
                      </Box>
                      <Typography variant="caption" color="text.secondary">{s.durationMs ? `${s.durationMs} ms` : ''}</Typography>
                    </Box>;
                  })}
                </Box>
              </Box>
            ))}
          </Stack>
        </Collapse>
      </Stack>
    </Section>
  );
}
