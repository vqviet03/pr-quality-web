import { Alert, alpha, Box, Button, FormControlLabel, Stack, Switch, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { type VisualEvidence, AgentIdentity, AgentTrace, AiContent, ErrorState, GlassButton, Section, StatusChip, VisualEvidenceDetails, formatTime, Busy } from '@prq/ui';
import { api, useAction, useApi, useTz, type ApiError } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { CheckStage, HttpScene, TerminalScene } from './Stage';

const tone = (st: string) => (st === 'Passed' || st === 'pass' || st === 'passed' ? 'success' : st === 'Running' || st === 'pending' ? 'info' : st === 'Stopped' ? 'neutral' : st === 'fail' || st === 'Failed' ? 'error' : 'warn');

/**
 * One side of the proof: what the agent saw on the old code (red when the problem shows) or on the fix (green when it is gone),
 * in words, screenshots and, for non-UI code, the command output or API exchange with the same data.
 */
function Side({ side, ev, note, reproduce }: { side: 'before' | 'after'; ev: any; note?: string | null; reproduce: boolean }) {
  const t = useTranslations('fix.check');
  const tt = (k: string, v?: any) => (t as any)(k, v);
  if (!ev && !note) return null;
  const st = ev?.status ?? 'skipped';
  // On the old code a failure is the proof (red); on the fix a pass is (green).
  const color = !reproduce ? (st === 'passed' ? 'success' : st === 'skipped' ? 'divider' : 'error') : side === 'before' ? (st === 'failed' ? 'error' : 'warning') : st === 'passed' ? 'success' : 'error';
  const label = reproduce ? tt(`repro.${side}.${st}`) : tt(`run.${st}`);
  return (
    <Box data-testid={`side-${side}`} sx={{ flex: 1, minWidth: 0, p: 1.25, borderRadius: 1, border: '2px solid', borderColor: `${color === 'divider' ? 'divider' : `${color}.main`}`, bgcolor: color === 'divider' ? undefined : (th) => alpha(th.palette[color as 'error'].main, 0.06) }}>
      <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
        <Typography variant="subtitle2">{t(side === 'before' ? 'repro.oldCode' : 'repro.fix')}</Typography>
        <StatusChip tone={color === 'success' ? 'success' : color === 'error' ? 'error' : color === 'warning' ? 'warn' : 'neutral'} label={label} />
      </Stack>
      {note && <Box sx={{ mt: 0.5 }}><AiContent text={note} /></Box>}
      {ev?.error && !note?.includes(ev.error) && <Typography variant="body2" sx={{ mt: 0.5, color: `${color === 'divider' ? 'text' : color}.main`, wordBreak: 'break-word' }}>{ev.error}</Typography>}
      {(ev?.images ?? []).length > 0 && (
        <Stack direction="row" spacing={1} sx={{ mt: 1 }} useFlexGap flexWrap="wrap">
          {ev.images.map((img: any) => (
            <Box key={img.id} sx={{ width: { xs: '100%', sm: 220 } }}>
              <Box component="a" href={api.url(img.url)} target="_blank" rel="noopener" sx={{ display: 'block' }}>
                <Box component="img" src={api.url(img.url)} alt={img.name} loading="lazy" sx={{ width: '100%', borderRadius: 1, border: '1px solid', borderColor: 'divider', display: 'block' }} />
              </Box>
              <VisualEvidenceDetails visual={img.visual} legacy />
            </Box>
          ))}
        </Stack>
      )}
      {ev?.visual?.filter((visual: VisualEvidence) => ['unusable', 'unverified'].includes(visual.status)).map((visual: VisualEvidence, i: number) =>
        <VisualEvidenceDetails key={i} visual={visual} />)}
      {ev?.output && <Box sx={{ mt: 1 }}>{ev.output.kind === 'http' ? <HttpScene url={ev.output.url} /> : <TerminalScene url={ev.output.url} />}</Box>}
    </Box>
  );
}

/** The problem the agent reproduces: with which data, what goes wrong, and what the right result is. */
function ReproCase({ i }: { i: any }) {
  const t = useTranslations('fix.check');
  const rows = [['data', i.data], ['symptom', i.symptom], ['expected', i.expected]].filter(([, v]) => v);
  if (!rows.length) return null;
  return (
    <Box component="dl" sx={{ m: 0, mt: 1, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'max-content 1fr' }, columnGap: 1.5, rowGap: 0.25 }} data-testid="repro-case">
      {rows.map(([k, v]) => [
        <Typography key={`${k}t`} component="dt" variant="body2" color="text.secondary">{t(`repro.${k}` as any)}</Typography>,
        <Typography key={`${k}d`} component="dd" variant="body2" sx={{ m: 0, wordBreak: 'break-word', color: k === 'symptom' ? 'error.main' : k === 'expected' ? 'success.main' : undefined }}>{v}</Typography>,
      ])}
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
            {c.reproAttempts > 0 && <StatusChip tone="warn" label={t('repro.attempts', { n: Math.min(c.reproAttempts + (c.status === 'Running' ? 1 : 0), c.maxReproAttempts), max: c.maxReproAttempts })} />}
          </Stack>
          <AgentTrace subject={`solution:${id}`} pendingRole={['Proposing', 'Reworking'].includes(s.solution.status) || c.status === 'Running' && c.stage === 'fix' ? 'fix_proposer' : c.status === 'Running' ? c.stage === 'env' ? 'runbox_env' : c.stage === 'run' ? 'runner' : 'solution_checker' : undefined}
            pendingMessage={c.log?.filter((l: any) => l.caption).at(-1)?.caption} />
          {c.summary && <AiContent text={c.summary} />}
          {c.status === 'Running' && c.reproAttempts > 0 && <Alert severity="info" sx={{ borderRadius: 1 }} data-testid="repro-retry">{t('repro.retrying')}</Alert>}
          {c.envNote && <Alert severity="warning" sx={{ borderRadius: 1 }}>{c.envNote}</Alert>}

          {(c.impacts ?? []).map((i: any) => (
            <Box key={i.id} data-testid={`impact-${i.id}`} sx={{ p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
              <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                <StatusChip tone="neutral" label={t(`kind.${i.kind}` as any)} />
                {i.reproduce && <StatusChip tone="warn" label={t('repro.title')} />}
                <Typography sx={{ fontWeight: 600, wordBreak: 'break-word' }}>{i.target}</Typography>
                <StatusChip tone={tone(i.status)} label={i.status === 'pending' && c.status === 'Unverified' ? t('status.Unverified') : t(`verdict.${i.status}` as any)} />
                {i.status === 'pending' && c.status === 'Running' && <Busy variant="caption" testId={`impact-busy-${i.id}`} />}
              </Stack>
              <Box sx={{ mt: 0.5, color: 'text.secondary' }}><AiContent text={i.why} /></Box>
              {i.note && <Box sx={{ mt: 0.5 }}><AiContent text={i.note} /></Box>}
              {i.reproduce && <ReproCase i={i} />}
              {(i.before || i.after || i.beforeNote || i.afterNote) && (
                <>
                  {i.reproduce && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>{t('repro.sameData')}</Typography>}
                  <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ mt: 0.75 }}>
                    <Side side="before" ev={i.before} note={i.beforeNote} reproduce={Boolean(i.reproduce)} />
                    <Side side="after" ev={i.after} note={i.afterNote} reproduce={Boolean(i.reproduce)} />
                  </Stack>
                </>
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
