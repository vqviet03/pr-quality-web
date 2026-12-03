import { Alert, Button, Card, Stack, TextField, Typography } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { api, type ApiError } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { AgentIdentity, ErrorState } from '@prq/ui';

export interface TrialField { name: string; kind: 'text' | 'secret' | 'url' | 'public'; reason: 'example' | 'profile' | 'startup' }

export function TrialInputs({ id, fields, run = false }: { id: string; fields: TrialField[]; run?: boolean }) {
  const t = useTranslations('runbox.trial');
  const [values, setValues] = useState<Record<string, string>>({});
  const [expiresAt, setExpiresAt] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !fields.length) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(`/v1/${run ? 'runs' : 'runbox'}/${id}/inputs`, {
        values: Object.fromEntries(fields.map(f => [f.name, values[f.name] ?? ''])),
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
      });
      setSaved(true);
      setValues({});
    } catch (e) { setError(e as ApiError); }
    finally { setBusy(false); }
  };
  return <Card component="form" onSubmit={submit} sx={{ p: { xs: 1.75, sm: 2.25 }, mb: 2 }} autoComplete="off" data-testid="runbox-trial-inputs">
    <Stack spacing={1.5}>
      <AgentIdentity role="runbox_env" />
      <Typography variant="h3" component="h2">{t('title')}</Typography>
      <Typography variant="body2" color="text.secondary">{t('hint')}</Typography>
      {fields.map(f => <TextField key={f.name} label={f.name} required fullWidth
        type={f.kind === 'secret' ? 'password' : 'text'}
        value={values[f.name] ?? ''} disabled={busy || saved} inputProps={{ maxLength: 4096, autoComplete: 'off' }}
        helperText={t(`reason.${f.reason}`)} onChange={e => setValues(old => ({ ...old, [f.name]: e.target.value }))} />)}
      <TextField type="datetime-local" label={t('expiresAt')} value={expiresAt} disabled={busy || saved}
        slotProps={{ inputLabel: { shrink: true } }} onChange={e => setExpiresAt(e.target.value)} />
      {saved && <Alert severity="success">{t('saved')}</Alert>}
      {fields.some(f => f.kind === 'public') && <Typography variant="caption" color="warning.main">{t('publicHint')}</Typography>}
      {error && <ErrorState error={error} />}
      <Button type="submit" variant="contained" disabled={busy || saved || fields.some(f => !values[f.name]?.trim())}>{t(busy ? 'sending' : 'continue')}</Button>
    </Stack>
  </Card>;
}
