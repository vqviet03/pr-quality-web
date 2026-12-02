import { Alert, Box, Button, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { ErrorState, GlassButton, LoadingState, PageHeader, RowItem, Section, StatusChip, formatTime } from '@prq/ui';
import { useTranslations } from '@prq/i18n';
import { useAction, useApi, useTz } from '@prq/api';

type SecretRow = { name: string; source: 'portal' | 'configuration' | 'missing'; hint?: string | null; updatedAt?: string | null; usedBy: string[] };

/** ADM-09 · /admin/secrets — API keys, OAuth client secrets and webhook secrets, set here and stored encrypted. Values are never shown. */
export function SecretsPage() {
  const t = useTranslations('admin.secrets');
  const tz = useTz();
  const q = useApi<SecretRow[]>('/v1/admin/secrets');
  const save = useAction<{ name: string; value: string }, any>('put', (b) => `/v1/admin/secrets/${encodeURIComponent(b.name)}`, ['/v1/admin/secrets']);
  const remove = useAction<string>('delete', (n) => `/v1/admin/secrets/${encodeURIComponent(n)}`, ['/v1/admin/secrets']);
  const [editing, setEditing] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [newName, setNewName] = useState('');
  const [newValue, setNewValue] = useState('');
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;

  const usage = (u: string) => {
    const [kind, owner, what] = u.split(':');
    return t(`use.${kind}_${what}` as any, { name: owner });
  };
  const submit = (name: string, v: string, done: () => void) => save.mutate({ name, value: v }, { onSuccess: done });

  return (
    <>
      <PageHeader code="ADM-09" title={t('title')} subtitle={t('subtitle')} />
      <Section title={t('list')}>
        {q.data!.length === 0 && <Typography color="text.secondary">{t('empty')}</Typography>}
        {q.data!.map((s) => (
          <Box key={s.name} sx={{ mb: 1 }}>
            <RowItem
              primary={<code>{s.name}</code>}
              secondary={<>
                <span>{s.usedBy.length ? s.usedBy.map(usage).join(' · ') : t('unused')}</span>
                {s.source === 'portal' && <span>{' · '}{t('setOn', { time: formatTime(s.updatedAt ?? null, tz) })}{s.hint ? ` · ${s.hint}` : ''}</span>}
              </>}
              trailing={<Stack direction="row" spacing={1} alignItems="center">
                <StatusChip tone={s.source === 'missing' ? 'error' : s.source === 'portal' ? 'success' : 'info'} label={t(`source.${s.source}`)} />
                <Button size="small" onClick={() => { setEditing(editing === s.name ? null : s.name); setValue(''); }}>{s.source === 'missing' ? t('set') : t('replace')}</Button>
                {s.source === 'portal' && <Button size="small" color="error" disabled={remove.isPending} onClick={() => remove.mutate(s.name)}>{t('remove')}</Button>}
              </Stack>} />
            {editing === s.name && (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 1, ml: { sm: 2 } }}>
                <TextField id={`secret-${s.name}`} type="password" autoComplete="new-password" label={t('value')} value={value} onChange={(e) => setValue(e.target.value)} sx={{ flex: 1 }} />
                <GlassButton disabled={!value || save.isPending} onClick={() => submit(s.name, value, () => { setEditing(null); setValue(''); })}>{t('save')}</GlassButton>
              </Stack>
            )}
          </Box>
        ))}
        {[save, remove].map((a, i) => a.error && <ErrorState key={i} error={a.error} />)}
        {save.data?.webhooks?.length > 0 && (
          <Alert severity={save.data.webhooks.some((w: any) => w.outcome === 'failed') ? 'warning' : 'success'} sx={{ mt: 1 }} data-testid="webhook-sync" onClose={() => save.reset()}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('webhooksSynced')}</Typography>
            {save.data.webhooks.map((w: any) => <Typography key={w.repoId} variant="body2" sx={{ overflowWrap: 'anywhere' }}>{w.repo}: {w.outcome === 'failed' ? t('webhookFailed', { error: w.error }) : t(`webhook.${w.outcome}` as any)}</Typography>)}
          </Alert>
        )}
      </Section>
      <Section title={t('add')}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('addHint')}</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField id="secret-new-name" label={t('name')} placeholder="anthropic-api-key" value={newName} onChange={(e) => setNewName(e.target.value.toLowerCase())} />
          <TextField id="secret-new-value" type="password" autoComplete="new-password" label={t('value')} value={newValue} onChange={(e) => setNewValue(e.target.value)} sx={{ flex: 1 }} />
          <GlassButton disabled={!newName || !newValue || save.isPending} onClick={() => submit(newName, newValue, () => { setNewName(''); setNewValue(''); })}>{t('save')}</GlassButton>
        </Stack>
      </Section>
    </>
  );
}
