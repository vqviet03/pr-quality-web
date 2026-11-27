import { Alert, Box, Button, FormControl, FormControlLabel, InputLabel, MenuItem, Radio, RadioGroup, Select, Stack, TextField, Typography } from '@mui/material';
import GitHub from '@mui/icons-material/GitHub';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ErrorState, GlassButton, KeyValue, PageHeader, RowItem, Section, StatusChip, formatTime } from '@prq/ui';
import { api, useAction, useApi, useMe, useTz } from '@prq/api';
import { useLocaleSwitch, useTranslations, type Locale } from '@prq/i18n';

const ZONES = ['Asia/Ho_Chi_Minh', 'Asia/Bangkok', 'Asia/Singapore', 'Asia/Tokyo', 'Europe/London', 'America/Los_Angeles', 'UTC'];

/** HUB-05 · /account */
export function AccountPage() {
  const me = useMe();
  const tz = useTz();
  const t = useTranslations('hub.account');
  const { locale, setLocale } = useLocaleSwitch();
  const save = useAction<any>('patch', '/v1/me/settings', ['me']);
  const [name, setName] = useState(''); const [zone, setZone] = useState(''); const [theme, setTheme] = useState('system');
  useEffect(() => { if (me.data) { setName(me.data.displayName); setZone(me.data.timeZone); setTheme(me.data.theme); } }, [me.data]);
  if (!me.data) return null;
  return (
    <>
      <PageHeader code="HUB-05" title={t('title')} subtitle={t('subtitle')} />
      <Section title={t('info')}>
        <Stack spacing={1.5}>
          <TextField label={t('displayName')} value={name} onChange={(e) => setName(e.target.value)} />
          <FormControl size="small" fullWidth>
            <InputLabel id="tz">{t('timeZone')}</InputLabel>
            <Select labelId="tz" label={t('timeZone')} value={zone} onChange={(e) => setZone(e.target.value)}>{ZONES.map((z) => <MenuItem key={z} value={z}>{z}</MenuItem>)}</Select>
          </FormControl>
          <FormControl size="small" fullWidth>
            <InputLabel id="lang">{t('language')}</InputLabel>
            <Select labelId="lang" label={t('language')} value={locale} onChange={(e) => setLocale(e.target.value as Locale)} data-testid="account-language">
              <MenuItem value="vi">Tiếng Việt</MenuItem><MenuItem value="en">English</MenuItem>
            </Select>
          </FormControl>
          <Box>
            <Typography variant="body2" color="text.secondary">{t('theme')}</Typography>
            <RadioGroup row value={theme} onChange={(e) => setTheme(e.target.value)}>
              <FormControlLabel value="system" control={<Radio />} label={t('system')} /><FormControlLabel value="light" control={<Radio />} label={t('light')} /><FormControlLabel value="dark" control={<Radio />} label={t('dark')} />
            </RadioGroup>
          </Box>
          {save.error && <ErrorState error={save.error} />}
          {save.isSuccess && <Alert severity="success" sx={{ borderRadius: 1 }}>{t('saved', { zone })}</Alert>}
          <Box><GlassButton onClick={() => save.mutate({ displayName: name, timeZone: zone, theme })} disabled={save.isPending}>{t('save')}</GlassButton></Box>
        </Stack>
      </Section>
      <Section title={t('accountSection')}>
        <KeyValue items={[
          [t('authKind'), me.data.authKind === 'password' ? t('manager', { username: me.data.managerUsername ?? '' }) : 'GitHub'],
          [t('role'), me.data.role ?? t('none')],
          [t('orgs'), me.data.orgs.map((o) => `${o.name} (${o.role})`).join(', ') || t('noOrg')],
          [t('example'), formatTime(new Date(), tz)],
        ]} />
      </Section>
    </>
  );
}

/** ACC-04 · /account/github — link Git identities (required to read repositories). */
export function GitHubLinkPage() {
  const me = useMe();
  const [params] = useSearchParams();
  const servers = useApi<any[]>('/v1/auth/servers');
  const unlink = useAction<string>('delete', (id) => `/v1/me/identities/${id}`, ['me']);
  const tz = useTz();
  const t = useTranslations('hub.github');
  const error = params.get('error');
  return (
    <>
      <PageHeader code="ACC-04" title={t('title')} subtitle={t('subtitle')} />
      {error === 'identity_in_use' && <Alert severity="error" sx={{ mb: 2, borderRadius: 1 }}>{t('inUse')}</Alert>}
      {me.data?.authKind === 'password' && !me.data.gitLinked && <Alert severity="info" sx={{ mb: 2, borderRadius: 1 }}>{t('managerNote')}</Alert>}
      <Section title={t('linked')}>
        {me.data?.identities.length === 0 && <Typography color="text.secondary">{t('none')}</Typography>}
        {me.data?.identities.map((i) => (
          <RowItem key={i.id} primary={`@${i.login} · ${i.serverName}`} secondary={t('linkedAt', { time: formatTime(i.linkedAt, tz) })}
            trailing={<><StatusChip tone="success" label={t('linked')} /><Button size="small" color="error" onClick={() => unlink.mutate(i.id)}>{t('unlink')}</Button></>} />
        ))}
        {unlink.error && <ErrorState error={unlink.error} />}
      </Section>
      <Section title={t('servers')}>
        {(servers.data ?? []).map((s) => {
          const linked = me.data?.identities.some((i) => i.serverId === s.id);
          return (
            <RowItem key={s.id} primary={s.name} secondary={s.webUrl}
              trailing={linked ? <StatusChip tone="success" label={t('linked')} /> : s.capabilities.login
                ? <GlassButton size="small" startIcon={<GitHub />} onClick={() => window.location.assign(api.url(`/v1/auth/github/start?serverId=${s.id}&mode=link&returnUrl=/account/github`))}>{t('link')}</GlassButton>
                : <StatusChip tone="neutral" label={t('noLogin')} />} />
          );
        })}
      </Section>
    </>
  );
}
