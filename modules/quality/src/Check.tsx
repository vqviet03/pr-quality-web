import { Alert, Box, Button, FormControlLabel, Stack, Switch, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { AgentIdentity, AgentTrace, AiContent, ErrorState, GlassButton, Section, StatusChip, formatTime } from '@prq/ui';
import { api, useAction, useApi, useTz, type ApiError } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { CheckStage } from './Stage';

const tone = (st: string) => (st === 'Passed' || st === 'pass' || st === 'passed' ? 'success' : st === 'Running' || st === 'pending' ? 'info' : st === 'Stopped' ? 'neutral' : 'warn');

/** Screenshots of one side (before/after) of an impact, opened full size on click. */
function Shots({ label, ev }: { label: string; ev: any }) {
  if (!ev) return null;
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary">{label}{ev.error ? ` · ${ev.error}` : ''}</Typography>
      <Stack direction="row" spacing={1} sx={{ mt: 0.5 }} useFlexGap flexWrap="wrap">
        {(ev.images ?? []).map((img: any) => (
          <Box key={img.id} component="a" href={api.url(img.url)} target="_blank" rel="noopener" sx={{ display: 'block', width: { xs: 140, sm: 180 } }}>
            <Box component="img" src={api.url(img.url)} alt={img.name} loading="lazy" sx={{ width: '100%', borderRadius: 1, border: '1px solid', borderColor: 'divider', display: 'block' }} />
          </Box>
        ))}
      </Stack>
    </Box>
  );
}

/**
 * FIX-CHK · the agent checks the solution in place of a tester: what the change affects, the tests it ran on the old code and
 * on the fix (with screenshots), its own fixes, and the person's approval. Before writing to Git it can look the fix over again
 * for latent problems and start over with an additional fix.
 */
export function AgentCheck({ s, onChange }: { s: any; onChange: () => void }) {
  const id = s.solution.id;
  const tz = useTz();
  const t = useTranslations('fix.check');
  const q = useApi<any>(`/v1/solutions/${id}/check`, { refetchInterval: (x) => ((x.state.data as any)?.check?.status === 'Running' ? 2500 : false) });
  const start = useAction('post', `/v1/solutions/${id}/check`, [`/v1/solutions/${id}`]);
  const stop = useAction('post', `/v1/solutions/${id}/check/stop`, [`/v1/solutions/${id}`]);
  const approve = useAction('post', `/v1/solutions/${id}/check/approve`, [`/v1/solutions/${id}`]);
  const [latentBusy, setLatentBusy] = useState(false);
  const [note, setNote] = useState('');
  const [err, setErr] = useState<ApiError | null>(null);
  const can = (a: string) => s.access.actions.includes(a);
  const c = q.data?.check;
  const draft = s.drafts[0];
  const current = c && draft && c.draftVersion === draft.version;
  const run = async (f: () => Promise<unknown>) => { setErr(null); try { await f(); await q.refetch(); onChange(); } catch (e) { setErr(e as ApiError); } };
  const failing = (c?.impacts ?? []).filter((i: any) => i.status === 'fail');
  const issues = c?.latent?.issues ?? [];
  return (
    <Section title={<AgentIdentity role="solution_checker"><Typography component="span" variant="body2" color="text.secondary">{t('title')}</Typography></AgentIdentity>} actions={
      <FormControlLabel control={<Switch size="small" checked={Boolean(q.data?.trustAi)} onChange={(e) => run(() => api.put('/v1/fix-settings', { trustAi: e.target.checked }))} inputProps={{ 'data-testid': 'trust-ai' } as any} />}
        label={<Typography variant="body2">{t('trust')}</Typography>} />}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{q.data?.trustAi ? t('trustOn') : t('intro')}</Typography>
      {err && <ErrorState error={err} />}
      {(start.error || stop.error || approve.error) && <ErrorState error={(start.error ?? stop.error ?? approve.error)!} />}

      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mb: 1.5 }}>
        {c?.status !== 'Running' && <GlassButton data-testid="check-start" disabled={!s.solution.accepted || !draft || start.isPending || !can('runbox')} onClick={() => start.mutate({}, { onSuccess: () => { q.refetch(); onChange(); } })}>
          {c ? t('again') : t('start')}</GlassButton>}
        {c?.status === 'Running' && <Button data-testid="check-stop" disabled={stop.isPending} onClick={() => stop.mutate({}, { onSuccess: () => { q.refetch(); onChange(); } })}>{t('stop')}</Button>}
        {!s.solution.accepted && <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center' }}>{t('needAccept')}</Typography>}
      </Stack>

      {c && (
        <Stack spacing={1.5} data-testid="check-result">
          <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
            <StatusChip tone={tone(c.status)} label={t(`status.${c.status}` as any)} />
            <Typography variant="body2" color="text.secondary">{t('meta', { version: c.draftVersion, round: c.round, max: c.maxRounds, time: formatTime(c.updatedAt, tz) })}</Typography>
            {!current && <StatusChip tone="warn" label={t('outdated')} />}
          </Stack>
          <AgentTrace subject={`solution:${id}`} pendingRole={['Proposing', 'Reworking'].includes(s.solution.status) || c.status === 'Running' && c.stage === 'fix' ? 'fix_proposer' : c.status === 'Running' ? c.stage === 'env' ? 'runbox_env' : c.stage === 'run' ? 'runner' : 'solution_checker' : undefined}
            pendingMessage={c.log?.filter((l: any) => l.caption).at(-1)?.caption} />
          {c.summary && <AiContent text={c.summary} />}
          {c.envNote && <Alert severity="warning" sx={{ borderRadius: 1 }}>{c.envNote}</Alert>}

          {(c.impacts ?? []).map((i: any) => (
            <Box key={i.id} data-testid={`impact-${i.id}`} sx={{ p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
              <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                <StatusChip tone="neutral" label={t(`kind.${i.kind}` as any)} />
                <Typography sx={{ fontWeight: 600, wordBreak: 'break-word' }}>{i.target}</Typography>
                <StatusChip tone={tone(i.status)} label={i.status === 'pending' && c.status === 'Unverified' ? t('status.Unverified') : t(`verdict.${i.status}` as any)} />
              </Stack>
              <Box sx={{ mt: 0.5, color: 'text.secondary' }}><AiContent text={i.why} /></Box>
              {i.note && <Box sx={{ mt: 0.5 }}><AiContent text={i.note} /></Box>}
              {(i.before || i.after) && (
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mt: 1 }}>
                  <Shots label={t('before', { status: i.before ? t(`run.${i.before.status}` as any) : '—' })} ev={i.before} />
                  <Shots label={t('after', { status: i.after ? t(`run.${i.after.status}` as any) : '—' })} ev={i.after} />
                </Stack>
              )}
            </Box>
          ))}

          <CheckStage check={c} draft={s.drafts.find((d: any) => d.version === c.draftVersion) ?? draft} solutionId={id} canAsk={can('ai_chat')} canTask={can('runbox')} onChange={() => q.refetch()} />

          {c.status === 'Passed' && current && (c.approved
            ? <Alert severity="success" sx={{ borderRadius: 1 }} data-testid="check-approved">{c.approved.byTrust ? t('approvedTrust', { name: c.approved.name }) : t('approved', { name: c.approved.name, time: formatTime(c.approved.at, tz) })}</Alert>
            : can('accept') ? <Box><GlassButton data-testid="check-approve" disabled={approve.isPending} onClick={() => approve.mutate({}, { onSuccess: () => { q.refetch(); onChange(); } })}>{t('approve')}</GlassButton></Box>
              : <Typography variant="caption" color="text.secondary">{t('approveDenied')}</Typography>)}

          {(c.status === 'Passed' || c.status === 'Failed') && current && can('runbox') && (
            <Box>
              <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                <Button data-testid="latent" disabled={latentBusy} onClick={async () => { setLatentBusy(true); await run(() => api.post(`/v1/solutions/${id}/latent`, {})); setLatentBusy(false); }}>{latentBusy ? t('latentBusy') : t('latent')}</Button>
              </Stack>
              {c.latent && (issues.length === 0
                ? <Alert severity="success" sx={{ mt: 1, borderRadius: 1 }} data-testid="latent-none">{t('latentNone')}</Alert>
                : <Alert severity="warning" sx={{ mt: 1, borderRadius: 1 }} data-testid="latent-issues">
                  <Typography variant="subtitle2">{t('latentFound', { count: issues.length })}</Typography>
                  <Box component="ul" sx={{ pl: 2.5, my: 0.5 }}>{issues.map((x: any, n: number) => <li key={n}><b>{x.title}</b>{x.path ? ` (${x.path}${x.line ? `:${x.line}` : ''})` : ''}: {x.detail}</li>)}</Box>
                </Alert>)}
              {(issues.length > 0 || failing.length > 0 || c.status === 'Failed') && (
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 1 }} alignItems={{ sm: 'center' }}>
                  <TextField size="small" label={t('reworkNote')} value={note} onChange={(e) => setNote(e.target.value)} sx={{ flex: 1 }} inputProps={{ maxLength: 1000 }} />
                  <GlassButton data-testid="rework" onClick={() => run(() => api.post(`/v1/solutions/${id}/rework`, { note: note.trim() || null }))}>{t('rework')}</GlassButton>
                </Stack>
              )}
            </Box>
          )}
        </Stack>
      )}
    </Section>
  );
}
