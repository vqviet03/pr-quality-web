import { Alert, FormControl, InputLabel, MenuItem, Select, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AgentTrace, ErrorState, GlassButton, LoadingState, PageHeader, RowItem, RunStatusChip, Section, SeverityChip, formatTime, shortSha } from '@prq/ui';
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
  useEffect(() => { if (q.data && !form) setForm(q.data.settings); }, [q.data, form]);
  if (q.isLoading || detail.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data; const repo = detail.data?.repo;
  const act = async (f: () => Promise<unknown>, done: string) => { setError(null); setNote(null); try { await f(); setNote(done); await q.refetch(); } catch (e) { setError(e as ApiError); } };
  const items: any[] = findings.data?.items ?? [];
  return (
    <>
      <PageHeader code="GIT-10" title={t('title')} subtitle={`${repo?.fullName ?? ''} · ${t('subtitle')}`}
        actions={d.canScan ? <GlassButton data-testid="scan-now" onClick={() => act(() => api.post(`/v1/repos/${id}/scan`, {}), t('queued'))}>{t('runNow')}</GlassButton> : undefined} />
      {repo && <RepoTabs id={id!} canConfigure={repo.actions.includes('configure')} />}
      {note && <Alert severity="info" sx={{ mb: 2, borderRadius: 1 }} role="status">{note}</Alert>}
      {error && <ErrorState error={error} />}
      <Section title={t('findings', { count: items.length })}>
        {items.length === 0 ? <Typography color="text.secondary">{t('noFindings')}</Typography> : items.map((f) => (
          <RowItem key={f.id} dataId={f.code} onClick={() => navigate(`/quality/${d.scanId}/findings/${f.id}`)} primary={`${f.code} · ${f.title}`}
            secondary={`${f.filePath ?? '—'}${f.line ? `:${f.line}` : ''}`} trailing={<SeverityChip value={f.severity} />} />
        ))}
      </Section>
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
