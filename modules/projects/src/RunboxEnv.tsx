import { Alert, Box, Button, Collapse, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { AgentIdentity, AgentTrace, AiContent, ErrorState, GlassButton, KeyValue, LoadingState, Section, StatusChip, formatTime } from '@prq/ui';
import { useAction, useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';

const tone = (s: string) => (s === 'ready' ? 'success' : s === 'setting_up' ? 'info' : s === 'none' ? 'neutral' : 'error') as 'success' | 'info' | 'neutral' | 'error';

/**
 * The repository's Runbox environment: set up once by the AI (how to install, build and start it, which variables it
 * needs and which APIs are mocked with what data), repaired automatically later, with its full history.
 */
export function RunboxEnvSection({ repoId, canConfigure }: { repoId: string; canConfigure: boolean }) {
  const t = useTranslations('projects.runboxEnv');
  const tz = useTz();
  const q = useApi<any>(`/v1/repos/${repoId}/runbox-env`, { refetchInterval: (query) => (query.state.data as any)?.status === 'setting_up' ? 4000 : false });
  const setup = useAction('post', `/v1/repos/${repoId}/runbox-env/setup`, [`/v1/repos/${repoId}/runbox-env`]);
  const save = useAction<any>('put', `/v1/repos/${repoId}/runbox-env`, [`/v1/repos/${repoId}/runbox-env`]);
  const [showLog, setShowLog] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [mockOpen, setMockOpen] = useState<string | null>(null);
  if (q.isLoading) return <Section title={t('title')}><LoadingState rows={2} /></Section>;
  if (q.error) return <Section title={t('title')}><ErrorState error={q.error} /></Section>;
  const d = q.data; const p = d.profile;
  const envNames = Object.keys(p.env ?? {});
  const secretNames = Object.keys(p.secretEnv ?? {});
  const localStack: [string, string][] = [];
  if (p.localStack) {
    const { database, migrateCommand, seedCommand, backendCommand } = p.localStack;
    if (database === 'postgres') localStack.push([t('database'), 'PostgreSQL']);
    if (database === 'sqlite') localStack.push([t('database'), 'SQLite']);
    if (migrateCommand) localStack.push([t('migrate'), migrateCommand]);
    if (seedCommand) localStack.push([t('seed'), seedCommand]);
    if (backendCommand) localStack.push([t('backend'), backendCommand]);
  }
  return (
    <Section title={t('title')} actions={<Stack direction="row" spacing={1} alignItems="center"><StatusChip tone={tone(d.status)} label={t(`status.${d.status}` as any)} />{d.version > 0 && <Typography variant="caption">v{d.version}</Typography>}</Stack>}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{t('hint')}</Typography>
      {d.status === 'none' && <Alert severity="info" sx={{ mb: 1.5 }}>{t('noneBody')}</Alert>}
      {d.codeError && d.status === 'code_error' && (
        <Alert severity="error" sx={{ mb: 1.5 }}>
          <b>{t('codeError')}</b>{d.codeError.file ? ` · ${d.codeError.file}${d.codeError.line ? `:${d.codeError.line}` : ''}` : ''}
          <AiContent text={d.codeError.summary} />
          <AiContent variant="body2" text={d.codeError.explanation} />
          {d.codeError.suggestion && <AiContent variant="caption" text={t('suggestion', { text: d.codeError.suggestion })} />}
        </Alert>
      )}
      {d.configured && (
        <KeyValue items={[
          [t('runtime'), p.runtime ?? '—'],
          [t('runner'), p.runnerKind === 'vm' ? t('runnerVm') : t('runnerDefault')],
          [t('browserRoles'), (d.browserRoleNames ?? []).join(', ') || '—'],
          [t('workDir'), p.workDir || t('root')],
          [t('install'), p.installCommand ? `${p.installCommand}${p.cachePaths?.length ? t('cached', { paths: p.cachePaths.join(', ') }) : ''}` : '—'],
          [t('build'), p.buildCommand ?? '—'],
          [t('start'), `${p.startCommand} · ${p.listen === 'tcp' ? t('tcp') : t('socket')}`],
          ...localStack,
          [t('readiness'), t('readinessValue', { path: p.readinessPath, seconds: p.readinessTimeoutSeconds })],
          [t('env'), envNames.length ? envNames.map((k) => `${k}=${p.env[k]}`).join(' · ') : '—'],
          [t('secrets'), secretNames.length ? secretNames.map((k) => `${k} ← ${p.secretEnv[k]}`).join(' · ') : '—'],
          [t('routes'), (p.routes ?? []).join(', ')],
          [t('notes'), p.notes ? <AiContent text={p.notes} /> : '—'],
        ]} />
      )}
      {p.mocks?.length > 0 && (
        <Box sx={{ mt: 2, overflowX: 'auto' }}>
          <Typography variant="h3" component="h3" sx={{ mb: 1 }}>{t('mocks', { count: p.mocks.length })}</Typography>
          <Table size="small">
            <TableHead><TableRow><TableCell>{t('mock')}</TableCell><TableCell>{t('replaces')}</TableCell><TableCell>{t('usedBy')}</TableCell><TableCell>{t('scenarios')}</TableCell></TableRow></TableHead>
            <TableBody>
              {p.mocks.map((m: any) => [
                <TableRow key={m.id} hover sx={{ cursor: 'pointer' }} onClick={() => setMockOpen(mockOpen === m.id ? null : m.id)}>
                  <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{m.name}</Typography><Typography variant="caption" sx={{ fontFamily: 'monospace' }}>{m.method} {m.path}</Typography></TableCell>
                  <TableCell sx={{ minWidth: 220 }}><Typography variant="body2">{m.target === 'app-api' ? t('appApi') : m.target}</Typography><AiContent variant="caption" color="text.secondary" text={m.description} /></TableCell>
                  <TableCell><Typography variant="caption">{(m.usedBy ?? []).join(', ') || '—'}</Typography></TableCell>
                  <TableCell><Typography variant="caption">{[t('defaultScenario', { status: m.status }), ...m.scenarios.map((s: any) => `${s.name} (${s.status})`)].join(' · ')}</Typography></TableCell>
                </TableRow>,
                mockOpen === m.id && <TableRow key={m.id + '-b'}><TableCell colSpan={4}><Box component="pre" sx={{ m: 0, fontSize: 12, whiteSpace: 'pre-wrap', maxHeight: 220, overflow: 'auto' }}>{m.body}</Box></TableCell></TableRow>,
              ])}
            </TableBody>
          </Table>
        </Box>
      )}
      {canConfigure && (
        <Stack direction="row" spacing={1} sx={{ mt: 2 }} useFlexGap flexWrap="wrap">
          <GlassButton disabled={setup.isPending || d.status === 'setting_up'} onClick={() => setup.mutate({})} data-testid="runbox-env-setup">{d.status === 'setting_up' ? t('settingUp') : d.configured ? t('redo') : t('setup')}</GlassButton>
          {d.configured && <Button onClick={() => setEditing(JSON.stringify(p, null, 2))}>{t('edit')}</Button>}
          {d.log && <Button onClick={() => setShowLog((v) => !v)}>{showLog ? t('hideLog') : t('showLog')}</Button>}
        </Stack>
      )}
      {[setup, save].map((a, i) => a.error && <ErrorState key={i} error={a.error} />)}
      <AgentTrace subject={`runbox_env:${repoId}`} pendingRole={d.status === 'setting_up' ? 'runbox_env' : undefined} />
      <Collapse in={showLog}><Box component="pre" sx={{ mt: 1, p: 1, bgcolor: '#0b1626', color: '#e6eef8', borderRadius: 1, fontSize: 12, maxHeight: 300, overflow: 'auto', whiteSpace: 'pre-wrap' }}>{d.log}</Box></Collapse>
      {d.history?.length > 0 && (
        <Box sx={{ mt: 2 }}>
          <Typography variant="h3" component="h3" sx={{ mb: 1 }}>{t('history')}</Typography>
          {d.history.slice(0, 12).map((h: any, i: number) => (
            <Stack key={i} direction="row" spacing={1} alignItems="baseline" sx={{ mb: 0.5 }}>
              <Typography variant="caption" color="text.secondary" sx={{ minWidth: 150 }}>{formatTime(h.at, tz)}</Typography>
              <StatusChip tone={h.ok ? 'success' : 'error'} label={t(`kind.${h.kind}` as any)} />
              <Box sx={{ minWidth: 0 }}>
                {['setup', 'doctor'].includes(h.kind) && <AgentIdentity role="runbox_env" size={24} />}
                <AiContent variant="body2" text={h.summary} />
              </Box>
            </Stack>
          ))}
        </Box>
      )}
      <Dialog open={editing !== null} onClose={() => setEditing(null)} maxWidth="md" fullWidth>
        <DialogTitle>{t('editTitle')}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('editHint')}</Typography>
          <TextField multiline minRows={16} fullWidth value={editing ?? ''} onChange={(e) => { setEditing(e.target.value); setJsonError(null); }} inputProps={{ style: { fontFamily: 'monospace', fontSize: 12 } }} />
          {jsonError && <Alert severity="error" sx={{ mt: 1 }}>{jsonError}</Alert>}
          {save.error && <ErrorState error={save.error} />}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditing(null)}>{t('cancel')}</Button>
          <GlassButton onClick={() => {
            let profile: unknown;
            try { profile = JSON.parse(editing ?? '{}'); } catch (e) { setJsonError(t('invalidJson', { error: (e as Error).message })); return; }
            setJsonError(null);
            save.mutate({ profile }, { onSuccess: () => setEditing(null) });
          }}>{t('save')}</GlassButton>
        </DialogActions>
      </Dialog>
    </Section>
  );
}
