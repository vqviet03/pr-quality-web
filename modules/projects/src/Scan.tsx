import { Alert, Box, Checkbox, FormControl, FormControlLabel, InputLabel, MenuItem, Radio, RadioGroup, Select, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AgentTrace, ErrorState, GlassButton, LoadingState, PageHeader, RowItem, RunStatusChip, Section, SeverityChip, formatTime, shortSha , SecurityCoverage } from '@prq/ui';
import { api, useApi, useTz, type ApiError } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { RepoTabs } from './common';


/** GIT-10 · /projects/:id/scan — full project scan: run now, schedule (repository admins), runs and the potential issues found. */
export function ScanPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const tz = useTz();
  const t = useTranslations('projects.scan');
  const detail = useApi<any>(`/v1/projects/${id}`);
  const q = useApi<any>(`/v1/repos/${id}/scan`, { refetchInterval: (query) => ((query.state.data as any)?.runs ?? []).some((r: any) => !['Completed', 'Failed', 'Stale', 'Cancelled'].includes(r.status)) ? 4000 : false });
  const findings = useApi<any>(q.data?.scanId ? `/v1/pulls/${q.data.scanId}/findings` : null);
  const [form, setForm] = useState<{ schedule: string; hour: number; weekday: number; timeZone: string } | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [opts, setOpts] = useState<{ targets: string[]; branch: string; paths: string; focus: string[]; depth: string; save: boolean } | null>(null);
  useEffect(() => {
    const o = q.data?.options;
    if (o && !opts) setOpts({ targets: o.targets ?? ['code'], branch: o.branch ?? '', paths: (o.paths ?? []).join(', '), focus: o.focus ?? [], depth: o.depth ?? 'standard', save: false });
  }, [q.data, opts]);
  useEffect(() => { if (q.data && !form) setForm(q.data.settings); }, [q.data, form]);
  if (q.isLoading || detail.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data; const repo = detail.data?.repo;
  const act = async (f: () => Promise<unknown>, done: string) => { setError(null); setNote(null); try { await f(); setNote(done); await q.refetch(); } catch (e) { setError(e as ApiError); } };
  const items: any[] = findings.data?.items ?? [];
  return (
    <>
      <PageHeader code="GIT-10" title={t('title')} subtitle={`${repo?.fullName ?? ''} · ${t('subtitle')}`}
        actions={d.canScan ? <GlassButton data-testid="scan-now" onClick={() => setChoosing((v) => !v)}>{t('runNow')}</GlassButton> : undefined} />
      {repo && <RepoTabs id={id!} canConfigure={repo.actions.includes('configure')} />}
      {note && <Alert severity="info" sx={{ mb: 2, borderRadius: 1 }} role="status">{note}</Alert>}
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
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
              <TextField size="small" label={t('branch')} placeholder={d.defaultBranch} value={opts.branch} onChange={(e) => setOpts({ ...opts, branch: e.target.value })} helperText={t('branchHint', { branch: d.defaultBranch })} />
              <TextField size="small" label={t('paths')} placeholder="src/, lib/api.ts" value={opts.paths} onChange={(e) => setOpts({ ...opts, paths: e.target.value })} helperText={t('pathsHint')} sx={{ flex: 1 }} inputProps={{ 'data-testid': 'scan-paths' }} />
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
                {(d.depths as string[]).map((k) => <FormControlLabel key={k} value={k} control={<Radio size="small" />} label={<span>{t(`depthLevel.${k}` as any)}<Typography variant="caption" color="text.secondary" display="block">{t(`depthHint.${k}` as any)}</Typography></span>} />)}
              </RadioGroup>
            </Box>
            <FormControlLabel control={<Checkbox checked={opts.save} onChange={(e) => setOpts({ ...opts, save: e.target.checked })} />} label={t('saveDefault')} />
            <Box><GlassButton data-testid="scan-start" disabled={opts.targets.length === 0} onClick={() => act(async () => {
              await api.post(`/v1/repos/${id}/scan`, {
                options: { branch: opts.branch.trim() || null, paths: opts.paths.split(',').map((x) => x.trim()).filter(Boolean), focus: opts.focus, depth: opts.depth, targets: opts.targets },
                saveAsDefault: opts.save,
              });
              setChoosing(false);
            }, t('queued'))}>{t('start')}</GlassButton></Box>
          </Stack>
        </Section>
      )}
      {error && <ErrorState error={error} />}
      {d.scanId && <Typography variant="body2" sx={{ mb: 1 }}><Box component="a" href={`/quality/${d.scanId}/requirements`} onClick={(e: any) => { e.preventDefault(); navigate(`/quality/${d.scanId}/requirements`); }}>{t('requirementsLink')}</Box> · <Box component="a" href={`/projects/${id}/map`} onClick={(e: any) => { e.preventDefault(); navigate(`/projects/${id}/map`); }}>{t('mapLink')}</Box></Typography>}
      <Section title={t('findings', { count: items.length })}>
        {items.length === 0 ? <Typography color="text.secondary">{t('noFindings')}</Typography> : items.map((f) => (
          <RowItem key={f.id} dataId={f.code} onClick={() => navigate(`/quality/${d.scanId}/findings/${f.id}`)} primary={`${f.code} · ${f.title}`}
            secondary={`${f.filePath ?? '—'}${f.line ? `:${f.line}` : ''}`} trailing={<SeverityChip value={f.severity} />} />
        ))}
      </Section>
      {(() => { const r = d.runs.find((x: any) => x.status === 'Completed' && x.security); return r ? <SecurityCoverage report={r.security} checklist={d.securityChecklist} /> : null; })()}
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
            <GlassButton data-testid="scan-save" onClick={() => act(() => api.put(`/v1/repos/${id}/scan-settings`, form), t('saved'))}>{t('save')}</GlassButton>
          </Stack>
        )}
      </Section>
      <AgentTrace subject={d.runs[0] ? `review_run:${d.runs[0].id}` : null} />
      <Section title={t('runs')}>
        {d.runs.length === 0 ? <Typography color="text.secondary">{t('noRuns')}</Typography> : d.runs.map((r: any) => (
          <RowItem key={r.id} primary={r.summary ?? r.statusDetail ?? ''} secondary={t('runRow', { actor: r.actor, sha: shortSha(r.headSha), time: formatTime(r.createdAt, tz) })}
            trailing={<RunStatusChip value={r.status} />} />
        ))}
      </Section>
    </>
  );
}
