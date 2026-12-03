import { useEffect, useState } from 'react';
import { Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { ErrorState, KeyValue, Section, StatusChip, formatTime } from '@prq/ui';
import { useTranslations } from '@prq/i18n';
import { useAction, useApi, useHas, useTz } from '@prq/api';

const PRESETS = [0, 5, 15, 30, 60];
const STATUSES = ['RUNNING', 'PROVISIONING', 'STAGING', 'STOPPING', 'TERMINATED', 'SUSPENDED', 'MISSING', 'UNKNOWN'];

/** Runbox runner VM: its state, and how long it stays on after the last workspace on it ended (0 = stop at once). */
export function RunnerVmSection() {
  const t = useTranslations('admin.runnerVm');
  const tz = useTz();
  const canEdit = useHas('org.admin');
  const q = useApi<any>('/v1/admin/runner-vm', { refetchInterval: 15_000 });
  const save = useAction<{ idleMinutes: number | null }>('put', '/v1/admin/runner-vm', ['/v1/admin/runner-vm']);
  const [value, setValue] = useState<string>('default');
  const d = q.data;
  useEffect(() => { if (d?.enabled) setValue(d.idleMinutes == null ? 'default' : String(d.idleMinutes)); }, [d?.enabled, d?.idleMinutes]);
  if (q.isLoading || !d) return null;
  if (q.error) return <Section title={t('title')}><ErrorState error={q.error} /></Section>;
  if (!d.enabled) return <Section title={t('title')}><Typography color="text.secondary">{t('disabled')}</Typography></Section>;

  const tone = d.status === 'RUNNING' ? 'success' : d.status === 'TERMINATED' || d.status === 'SUSPENDED' ? 'neutral' : d.status === 'UNKNOWN' || d.status === 'MISSING' ? 'error' : 'warn';
  const minutes = (m: number) => (m === 0 ? t('immediately') : t('minutes', { count: m }));
  const options = Array.from(new Set([...PRESETS, d.idleMinutes ?? 0])).filter((m) => m <= d.maxIdleMinutes).sort((a, b) => a - b);
  const current = value === 'default' ? null : Number(value);
  const changed = current !== (d.idleMinutes ?? null);
  return (
    <Section title={t('title')}>
      <KeyValue items={[
        [t('machine'), d.name],
        [t('state'), <StatusChip key="s" tone={tone} label={STATUSES.includes(d.status) ? t(`status.${d.status}` as any) : d.status} />],
        [t('usage'), d.busy ? t('busy') : d.idleSince ? t('idleSince', { time: formatTime(d.idleSince, tz) }) : '—'],
      ]} />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} sx={{ mt: 2 }}>
        <TextField select size="small" label={t('idleLabel')} value={value} disabled={!canEdit || save.isPending}
          onChange={(e) => setValue(e.target.value)} sx={{ minWidth: 260 }} inputProps={{ 'data-testid': 'runner-vm-idle' }}>
          <MenuItem value="default">{t('default', { value: minutes(d.defaultIdleMinutes) })}</MenuItem>
          {options.map((m) => <MenuItem key={m} value={String(m)}>{minutes(m)}</MenuItem>)}
        </TextField>
        {canEdit && <Button variant="contained" disabled={!changed || save.isPending} onClick={() => save.mutate({ idleMinutes: current })}>{t('save')}</Button>}
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{current === 0 ? t('hintImmediate') : t('hint')}</Typography>
      {!canEdit && <Typography variant="body2" color="text.secondary">{t('readOnly')}</Typography>}
      {save.error && <ErrorState error={save.error} />}
    </Section>
  );
}
