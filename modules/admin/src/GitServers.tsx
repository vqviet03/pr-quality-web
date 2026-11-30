import { Alert, Button, FormControlLabel, Stack, Switch, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { ErrorState, GlassButton, LoadingState, PageHeader, Section, StatusChip, formatTime } from '@prq/ui';
import { useTranslations } from '@prq/i18n';
import { useAction, useApi, useTz } from '@prq/api';

const CAPS = ['login', 'api', 'webhook', 'review', 'inlineComments', 'checks', 'draftPullRequests'] as const;

/** ADM-08 · /admin/git-servers — GitHub.com and internal GitHub-compatible servers; capabilities are probed before use. */
export function GitServers() {
  const t = useTranslations('admin.git');
  const tc = useTranslations('common');
  const tl = useTranslations('login.cap');
  const th = useTranslations('admin.health');
  const tz = useTz();
  const q = useApi<any[]>('/v1/admin/git-servers');
  const probe = useAction<string, any>('post', (id) => `/v1/admin/git-servers/${id}/probe`, ['/v1/admin/git-servers', '/v1/auth/servers']);
  const create = useAction<any>('post', '/v1/admin/git-servers', ['/v1/admin/git-servers']);
  const update = useAction<any>('patch', (b) => `/v1/admin/git-servers/${b.id}`, ['/v1/admin/git-servers', '/v1/auth/servers']);
  const [form, setForm] = useState({ name: '', webUrl: 'https://', oAuthClientId: '', oAuthClientSecretRef: '', webhookSecretRef: '', appTokenSecretRef: '' });
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <>
      <PageHeader code="ADM-08" title={t('title')} subtitle={t('subtitle')} />
      {q.data!.map(({ server: s, apiUrl, oAuthClientId, secrets }: any) => (
        <Section key={s.id} title={s.name} actions={<Stack direction="row" spacing={1}><StatusChip tone={s.enabled ? 'success' : 'neutral'} label={s.enabled ? t('on') : t('off')} /><GlassButton size="small" disabled={probe.isPending} onClick={() => probe.mutate(s.id)}>{t('probe')}</GlassButton></Stack>}>
          <Typography variant="body2" color="text.secondary">{t('meta', { web: s.webUrl, api: apiUrl, client: oAuthClientId ?? '—', refs: Object.values(secrets).filter(Boolean).join(', ') || '—' })}</Typography>
          <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ my: 1 }}>{CAPS.map((k) => <StatusChip key={k} tone={s.capabilities[k] ? 'success' : 'neutral'} label={t('cap', { label: tl(k), value: s.capabilities[k] ? tc('yes') : tc('no') })} />)}</Stack>
          <FormControlLabel sx={{ display: 'flex', mb: 0.5 }} control={<Switch checked={s.autoJoin ?? true} disabled={update.isPending}
            onChange={(e) => update.mutate({ id: s.id, name: s.name, oAuthClientId, oAuthClientSecretRef: secrets.oauth, webhookSecretRef: secrets.webhook, appTokenSecretRef: secrets.appToken, enabled: s.enabled, autoJoin: e.target.checked })} />}
            label={<span>{t('autoJoin')}<Typography component="span" variant="caption" color="text.secondary" sx={{ display: 'block' }}>{t('autoJoinHint')}</Typography></span>} />
          <Typography variant="caption" color="text.secondary">{t('lastProbe', { time: formatTime(s.lastProbeAt, tz) })}{s.lastProbeError ? th('probeError', { error: s.lastProbeError }) : ''}</Typography>
        </Section>
      ))}
      {probe.error && <ErrorState error={probe.error} />}
      {update.error && <ErrorState error={update.error} />}
      <Section title={t('add')}>
        <Stack spacing={1}>
          <TextField label={t('name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <TextField label={t('web')} value={form.webUrl} onChange={(e) => setForm({ ...form, webUrl: e.target.value })} />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}><TextField label={t('clientId')} value={form.oAuthClientId} onChange={(e) => setForm({ ...form, oAuthClientId: e.target.value })} /><TextField label={t('clientSecret')} value={form.oAuthClientSecretRef} onChange={(e) => setForm({ ...form, oAuthClientSecretRef: e.target.value })} /></Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}><TextField label={t('webhook')} value={form.webhookSecretRef} onChange={(e) => setForm({ ...form, webhookSecretRef: e.target.value })} /><TextField label={t('appToken')} value={form.appTokenSecretRef} onChange={(e) => setForm({ ...form, appTokenSecretRef: e.target.value })} /></Stack>
          <Stack direction="row" spacing={1}><GlassButton disabled={!form.name || create.isPending} onClick={() => create.mutate(form)}>{t('addBtn')}</GlassButton><Button href="https://docs.github.com/enterprise-server" target="_blank">{t('requirements')}</Button></Stack>
          {create.isSuccess && <Alert severity="success" sx={{ borderRadius: 1 }}>{t('added')}</Alert>}
          {create.error && <ErrorState error={create.error} />}
        </Stack>
      </Section>
    </>
  );
}
