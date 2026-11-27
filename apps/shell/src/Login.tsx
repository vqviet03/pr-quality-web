import { Alert, Box, Button, Card, Chip, FormControl, InputLabel, MenuItem, Select, Stack, TextField, Typography } from '@mui/material';
import GitHub from '@mui/icons-material/GitHub';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { GlassButton, PageHeader, StatusChip, glass } from '@prq/ui';
import { api, useApi } from '@prq/api';
import { useThemePref } from './context';
import { useLocaleSwitch, useTranslations, locales } from '@prq/i18n';

interface Server { id: string; name: string; kind: string; webUrl: string; isDefault: boolean; capabilities: Record<string, boolean>; oauthConfigured: boolean }

const CAPS = ['login', 'api', 'webhook', 'review', 'inlineComments', 'draftPullRequests'];

/** ACC-01 /login (server picker + GitHub) and ACC-03 /login/manager (also shows the password form directly). */
export function LoginPage({ manager }: { manager: boolean }) {
  const [params] = useSearchParams();
  const t = useTranslations('login');
  const tShell = useTranslations('shell');
  const tErr = useTranslations('errors');
  const { locale, setLocale } = useLocaleSwitch();
  const errorKey = params.get('error');
  const returnUrl = params.get('returnUrl') ?? '/';
  const servers = useApi<Server[]>('/v1/auth/servers');
  const [serverId, setServerId] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(errorKey ? (t.has(`errors.${errorKey}` as any) ? t(`errors.${errorKey}` as any) : t('failed')) : null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { mode } = useThemePref();
  useEffect(() => { if (!serverId && servers.data?.length) setServerId((servers.data.find((s) => s.isDefault) ?? servers.data[0]).id); }, [servers.data, serverId]);
  const server = servers.data?.find((s) => s.id === serverId);
  const canLogin = server?.capabilities.login ?? false;

  const github = () => { window.location.assign(api.url(`/v1/auth/github/start?serverId=${serverId}&returnUrl=${encodeURIComponent(returnUrl)}`)); };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null);
    try { await api.post('/v1/auth/manager/login', { username, password }); navigate(returnUrl, { replace: true }); window.location.reload(); }
    catch (err: any) { setError(tErr.has(`messages.${err.code}` as any) ? tErr(`messages.${err.code}` as any) : err.message); } finally { setBusy(false); }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', p: { xs: 1.75, sm: 3 } }} data-screen={manager ? 'ACC-03' : 'ACC-01'}>
      <Box sx={{ maxWidth: 880, mx: 'auto' }}>
        <Box sx={(t) => ({ ...glass(t), borderRadius: 1, px: 2, py: 1.25, mb: 2, display: 'flex', justifyContent: 'space-between' })}>
          <Typography variant="subtitle1" color="primary">{t('notSignedIn')}</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Button size="small" data-testid="locale-switch" onClick={() => setLocale(locales[(locales.indexOf(locale) + 1) % locales.length])}>{locale === 'vi' ? 'English' : 'Tiếng Việt'}</Button>
            <Typography variant="body2" color="text.secondary">{mode === 'light' ? tShell('light') : tShell('dark')}</Typography>
          </Box>
        </Box>
        <PageHeader title={manager ? t('managerTitle') : t('title')} subtitle={manager ? undefined : t('subtitle')} />
        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 1 }}>{error}</Alert>}
        <Card sx={{ p: { xs: 1.75, sm: 2.25 }, mb: 2 }}>
          <Typography variant="h3" component="h2" sx={{ mb: 1.5 }}>GitHub</Typography>
          <FormControl fullWidth size="small" sx={{ mb: 1 }}>
            <InputLabel id="server-label">{t('server')}</InputLabel>
            <Select labelId="server-label" label={t('server')} value={serverId} onChange={(e) => setServerId(e.target.value)} data-testid="server-select">
              {(servers.data ?? []).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
            </Select>
          </FormControl>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('serverHint')}</Typography>
          {server && (
            <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ mb: 1.5 }} aria-label={t('capabilities')}>
              {CAPS.map((k) => <StatusChip key={k} tone={server.capabilities[k] ? 'success' : 'neutral'} label={t(server.capabilities[k] ? 'capYes' : 'capNo', { label: t(`cap.${k}` as any) })} />)}
            </Stack>
          )}
          {server && !canLogin && <Alert severity="info" sx={{ mb: 1.5, borderRadius: 1 }}>{t('loginDisabled')}</Alert>}
          <GlassButton onClick={github} disabled={!canLogin} startIcon={<GitHub />} data-testid="github-login">{t('continueGitHub')}</GlassButton>
        </Card>
        {manager ? (
          <Card component="form" onSubmit={submit} sx={{ p: { xs: 1.75, sm: 2.25 } }} aria-label={t('orManager')}>
            <Typography variant="h3" component="h2" sx={{ mb: 1.5 }}>{t('orManager')}</Typography>
            <Stack spacing={1.25}>
              <TextField label={t('username')} autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required inputProps={{ 'data-testid': 'manager-username' }} />
              <TextField label={t('password')} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required inputProps={{ 'data-testid': 'manager-password' }} />
              <Box><GlassButton type="submit" disabled={busy} data-testid="manager-submit">{t('passwordSubmit')}</GlassButton></Box>
              <Typography variant="caption" color="text.secondary">{t('passwordNote')}</Typography>
            </Stack>
          </Card>
        ) : (
          <Stack direction="row" spacing={1} alignItems="center">
            <Chip label={t('managerQuestion')} variant="outlined" />
            <Button href="/login/manager" onClick={(e) => { e.preventDefault(); navigate(`/login/manager${returnUrl !== '/' ? `?returnUrl=${encodeURIComponent(returnUrl)}` : ''}`); }}>{t('managerLink')}</Button>
          </Stack>
        )}
      </Box>
    </Box>
  );
}
