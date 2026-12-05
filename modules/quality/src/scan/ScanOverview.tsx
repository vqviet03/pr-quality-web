import { Alert, Box, Checkbox, FormControl, FormControlLabel, InputLabel, MenuItem, Radio, RadioGroup, Select, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AiContent, AgentTrace, ErrorState, GlassButton, RowItem, RunStatusChip, reviewStatus, Section, SecurityCoverage, SeverityChip, formatTime, shortSha } from '@prq/ui';
import { api, useApi, useTz, type ApiError } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { useScan } from './ScanLayout';

type Options = { targets: string[]; branch: string; paths: string; focus: string[]; depth: string; maxCost: string; save: boolean };

/** SCAN · /quality/scans/:repo — start a scan (what, how deep, cost limit), its progress, the schedule and earlier scans. */
export function ScanOverview() {
  const { data: d, refetch, repoId } = useScan();
  const navigate = useNavigate();
  const tz = useTz();
  const t = useTranslations('projects.scan');
  const tv = useTranslations('quality.verdict');
  const ts = useTranslations('quality.scan');
  const top = useApi<any>(d.scanId ? `/v1/pulls/${d.scanId}/findings` : null);
  const [form, setForm] = useState<{ schedule: string; hour: number; weekday: number; timeZone: string } | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [opts, setOpts] = useState<Options | null>(null);
  useEffect(() => {
    const o = d.options;
    if (o && !opts) setOpts({ targets: o.targets ?? ['code'], branch: o.branch ?? '', paths: (o.paths ?? []).join(', '), focus: o.focus ?? [], depth: o.depth ?? 'full', maxCost: String(o.maxCostUsd ?? d.defaultMaxCostUsd ?? 1), save: false });
  }, [d, opts]);
  useEffect(() => { if (!form) setForm(d.settings); }, [d, form]);
  const act = async (f: () => Promise<unknown>, done: string) => { setError(null); setNote(null); try { await f(); setNote(done); refetch(); } catch (e) { setError(e as ApiError); } };
  const last = d.runs[0];
  const running = last && !['Completed', 'Failed', 'Stale', 'Cancelled', 'WaitingQuota'].includes(last.status);
  const items: any[] = (top.data?.items ?? []).filter((f: any) => f.status === 'open' || f.status === 'fixing').slice(0, 5);
  const est = d.estimate;
  const securityRun = d.runs.find((r: any) => r.status === 'Completed' && r.security);
  return (
    <>
      {note && <Alert severity="info" sx={{ mb: 2, borderRadius: 1 }} role="status">{note}</Alert>}
      {error && <ErrorState error={error} />}

      <Section title={ts('lastScan')} actions={d.canScan ? <GlassButton data-testid="scan-now" onClick={() => setChoosing((v) => !v)}>{t('runNow')}</GlassButton> : undefined}>
        {!last ? <Typography color="text.secondary">{t('noRuns')}</Typography> : (
          <Stack spacing={1} data-testid="scan-progress">
            <Stack direction="row" spacing={1} alignItems="center"><RunStatusChip value={reviewStatus(last.status)} /><Typography variant="body2" color="text.secondary">{t('runRow', { actor: last.actor, sha: shortSha(last.headSha), time: formatTime(last.createdAt, tz) })}</Typography></Stack>
            {last.filesTotal != null && (
              <Box>
                <Typography variant="body2">{ts('filesRead', { read: last.filesRead ?? 0, total: last.filesTotal, unchanged: last.filesUnchanged ?? 0 })}</Typography>
              </Box>
            )}
            {last.summary && <AiContent text={last.summary} />}
            {(last.statusDetail || last.errorCode) && <Alert severity={last.status === 'Completed' || last.errorCode ? 'warning' : 'info'} sx={{ borderRadius: 1 }}>{last.statusDetail ?? tv('systemShort', { code: last.errorCode })}</Alert>}
            {last.verificationDetail && <Alert severity="info" icon={false} sx={{ borderRadius: 1 }} data-testid="scan-verification">{ts('verification')}: {last.verificationDetail}</Alert>}
          </Stack>
        )}
      </Section>

      <AgentTrace subject={last ? `review_run:${last.id}` : null}
        pendingRole={running ? last.status === 'Verifying' ? 'runner' : 'reviewer' : undefined}
        progress={running && last.filesTotal > (last.filesRead ?? 0) ? { completed: last.filesRead ?? 0, total: last.filesTotal } : undefined} />

      {choosing && opts && (
        <Section title={t('choose')}>
          <Stack spacing={1.5} data-testid="scan-options">
            <Box>
              <Typography variant="subtitle2">{t('targets')}</Typography>
              <Stack direction="row" useFlexGap flexWrap="wrap">
                {['code', 'structure', 'requirements'].map((k) => (
                  <FormControlLabel key={k} control={<Checkbox checked={opts.targets.includes(k)} onChange={(e) => setOpts({ ...opts, targets: e.target.checked ? [...opts.targets, k] : opts.targets.filter((x) => x !== k) })} inputProps={{ 'data-testid': `target-${k}` } as any} />}
                    label={<span>{t(`target.${k}` as any)}<Typography variant="caption" color="text.secondary" display="block">{t(`targetHint.${k}` as any)}</Typography></span>} />
                ))}
              </Stack>
            </Box>
            <Stack direction="row" useFlexGap flexWrap="wrap" gap={1.5}>
              <TextField size="small" label={t('branch')} placeholder={d.defaultBranch} value={opts.branch} onChange={(e) => setOpts({ ...opts, branch: e.target.value })} helperText={t('branchHint', { branch: d.defaultBranch })} sx={{ flex: '1 1 200px' }} />
              <TextField size="small" label={t('paths')} placeholder="src/, lib/api.ts" value={opts.paths} onChange={(e) => setOpts({ ...opts, paths: e.target.value })} helperText={t('pathsHint')} sx={{ flex: '3 1 260px' }} inputProps={{ 'data-testid': 'scan-paths' }} />
            </Stack>
            {opts.targets.includes('code') && (
              <Box>
                <Typography variant="subtitle2">{t('focus')}</Typography>
                <Stack direction="row" useFlexGap flexWrap="wrap">
                  {(d.focusAreas as string[]).map((k) => (
                    <FormControlLabel key={k} control={<Checkbox size="small" checked={opts.focus.includes(k)} onChange={(e) => setOpts({ ...opts, focus: e.target.checked ? [...opts.focus, k] : opts.focus.filter((x) => x !== k) })} />} label={t(`focusArea.${k}` as any)} />
                  ))}
                </Stack>
              </Box>
            )}
            <Box>
              <Typography variant="subtitle2">{t('depth')}</Typography>
              <RadioGroup row value={opts.depth} onChange={(e) => setOpts({ ...opts, depth: e.target.value })}>
                {(d.depths as string[]).map((k) => <FormControlLabel key={k} value={k} control={<Radio size="small" inputProps={{ 'data-testid': `depth-${k}` } as any} />} label={<span>{t(`depthLevel.${k}` as any)}<Typography variant="caption" color="text.secondary" display="block">{t(`depthHint.${k}` as any)}</Typography></span>} />)}
              </RadioGroup>
            </Box>
            {opts.depth === 'full' && est && (
              <Alert severity="info" icon={false} sx={{ borderRadius: 1 }} data-testid="scan-estimate">
                {est.approxTokens == null
                  ? ts('estimatePlain', { files: est.files, changed: est.changedFiles })
                  : ts('estimate', { files: est.files, changed: est.changedFiles, tokens: est.approxTokens.toLocaleString() })}
              </Alert>
            )}
            {/* Only managers who see costs get the limit from the server; others scan with the saved one. */}
            {d.defaultMaxCostUsd != null && <TextField size="small" type="number" label={ts('maxCost')} value={opts.maxCost} onChange={(e) => setOpts({ ...opts, maxCost: e.target.value })} helperText={ts('maxCostHint')} sx={{ maxWidth: 260 }} inputProps={{ min: 0.05, step: 0.05, 'data-testid': 'scan-max-cost' }} />}
            <FormControlLabel control={<Checkbox checked={opts.save} onChange={(e) => setOpts({ ...opts, save: e.target.checked })} />} label={t('saveDefault')} />
            <Box><GlassButton data-testid="scan-start" disabled={opts.targets.length === 0} onClick={() => act(async () => {
              await api.post(`/v1/repos/${repoId}/scan`, {
                options: { branch: opts.branch.trim() || null, paths: opts.paths.split(',').map((x) => x.trim()).filter(Boolean), focus: opts.focus, depth: opts.depth, targets: opts.targets, maxCostUsd: d.defaultMaxCostUsd != null ? Number(opts.maxCost) || null : null },
                saveAsDefault: opts.save,
              });
              setChoosing(false);
            }, t('queued'))}>{t('start')}</GlassButton></Box>
          </Stack>
        </Section>
      )}

      <Section title={ts('openFindings', { count: Object.values(d.findings as Record<string, number>).reduce((a, b) => a + b, 0) })}
        actions={d.scanId ? <GlassButton size="small" arrow={false} onClick={() => navigate('findings')}>{ts('allFindings')}</GlassButton> : undefined}>
        {items.length === 0 ? <Typography color="text.secondary">{t('noFindings')}</Typography> : items.map((f) => (
          <RowItem key={f.id} dataId={f.code} onClick={() => navigate(`findings/${f.id}`)} primary={`${f.code} · ${f.title}`}
            secondary={`${f.filePath ?? '—'}${f.line ? `:${f.line}` : ''}`} trailing={<SeverityChip value={f.severity} />} />
        ))}
      </Section>
      {securityRun && <SecurityCoverage report={securityRun.security} checklist={d.securityChecklist} />}

      <Section title={t('schedule')}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('scheduleNote')}</Typography>
        <Typography sx={{ mb: 1.5 }} data-testid="next-run">{d.nextRunAt ? t('next', { time: formatTime(d.nextRunAt, tz) }) : t('noNext')}</Typography>
        {!d.canScan ? <Typography variant="body2" color="text.secondary">{t('onlyAdmins')}</Typography> : form && (
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }}>
            <FormControl size="small" sx={{ minWidth: 160 }} fullWidth={false}><InputLabel id="sc-mode">{t('schedule')}</InputLabel>
              <Select labelId="sc-mode" label={t('schedule')} value={form.schedule} onChange={(e) => setForm({ ...form, schedule: String(e.target.value) })} inputProps={{ 'data-testid': 'scan-schedule' }}>
                {['manual', 'daily', 'weekly'].map((m) => <MenuItem key={m} value={m}>{t(`mode.${m}` as any)}</MenuItem>)}</Select></FormControl>
            {form.schedule === 'weekly' && <FormControl size="small" sx={{ minWidth: 150 }} fullWidth={false}><InputLabel id="sc-day">{t('weekday')}</InputLabel>
              <Select labelId="sc-day" label={t('weekday')} value={form.weekday} onChange={(e) => setForm({ ...form, weekday: Number(e.target.value) })}>
                {[1, 2, 3, 4, 5, 6, 0].map((w) => <MenuItem key={w} value={w}>{t(`days.${w}` as any)}</MenuItem>)}</Select></FormControl>}
            {form.schedule !== 'manual' && <FormControl size="small" sx={{ minWidth: 110 }} fullWidth={false}><InputLabel id="sc-hour">{t('hour')}</InputLabel>
              <Select labelId="sc-hour" label={t('hour')} value={form.hour} onChange={(e) => setForm({ ...form, hour: Number(e.target.value) })}>
                {Array.from({ length: 24 }, (_, h) => <MenuItem key={h} value={h}>{`${String(h).padStart(2, '0')}:00`}</MenuItem>)}</Select></FormControl>}
            {form.schedule !== 'manual' && <TextField size="small" label={t('timeZone')} value={form.timeZone} onChange={(e) => setForm({ ...form, timeZone: e.target.value })} sx={{ maxWidth: 220 }} />}
            <GlassButton data-testid="scan-save" onClick={() => act(() => api.put(`/v1/repos/${repoId}/scan-settings`, form), t('saved'))}>{t('save')}</GlassButton>
          </Stack>
        )}
      </Section>



      <Section title={t('runs')}>
        {d.runs.length === 0 ? <Typography color="text.secondary">{t('noRuns')}</Typography> : d.runs.map((r: any) => (
          <RowItem key={r.id} primary={t('runRow', { actor: r.actor, sha: shortSha(r.headSha), time: formatTime(r.createdAt, tz) })} secondary={r.summary ? <AiContent variant="body2" text={r.summary} /> : r.statusDetail ?? (r.errorCode ? tv('systemShort', { code: r.errorCode }) : null)}
            trailing={<RunStatusChip value={reviewStatus(r.status)} />} />
        ))}
      </Section>
    </>
  );
}
