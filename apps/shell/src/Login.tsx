import { Alert, Box, Button, Card, Link, Stack, TextField, Typography } from '@mui/material';
import GitHub from '@mui/icons-material/GitHub';
import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { GlassButton } from '@prq/ui';
import { api, useApi } from '@prq/api';
import { useLocaleSwitch, useTranslations, locales } from '@prq/i18n';

interface Server { id: string; name: string; kind: string; webUrl: string; isDefault: boolean; capabilities: Record<string, boolean>; oauthConfigured: boolean }

/**
 * ACC-01 /login: one button, sign in with GitHub on the organization's default server.
 * ACC-03 /login/manager: the password form for manager accounts (reached by its own link, or the small footer link).
 */
export function LoginPage({ manager }: { manager: boolean }) {
  const [params] = useSearchParams();
  const t = useTranslations('login');
  const tErr = useTranslations('errors');
  const { locale, setLocale } = useLocaleSwitch();
  const errorKey = params.get('error');
  const returnUrl = params.get('returnUrl') ?? '/';
  const servers = useApi<Server[]>('/v1/auth/servers');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(errorKey ? (t.has(`errors.${errorKey}` as any) ? t(`errors.${errorKey}` as any) : t('failed')) : null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  // The organization's Git server is fixed by its configuration: the default one, never chosen here.
  const server = servers.data?.find((s) => s.isDefault) ?? servers.data?.[0];
  const canLogin = server?.capabilities.login ?? false;
  const keep = returnUrl !== '/' ? `?returnUrl=${encodeURIComponent(returnUrl)}` : '';

  const github = () => { if (server) window.location.assign(api.url(`/v1/auth/github/start?serverId=${server.id}&returnUrl=${encodeURIComponent(returnUrl)}`)); };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null);
    try { await api.post('/v1/auth/manager/login', { username, password }); navigate(returnUrl, { replace: true }); window.location.reload(); }
    catch (err: any) { setError(tErr.has(`messages.${err.code}` as any) ? tErr(`messages.${err.code}` as any) : err.message); } finally { setBusy(false); }
  };
  const go = (to: string) => (e: React.MouseEvent) => { e.preventDefault(); navigate(to); };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', display: 'flex', flexDirection: 'column', px: 2, py: { xs: 2, sm: 3 } }} data-screen={manager ? 'ACC-03' : 'ACC-01'}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button size="small" data-testid="locale-switch" onClick={() => setLocale(locales[(locales.indexOf(locale) + 1) % locales.length])}>{locale === 'vi' ? 'English' : 'Tiếng Việt'}</Button>
      </Box>
      <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Card sx={{ width: '100%', maxWidth: 400, p: { xs: 2.5, sm: 3.5 }, textAlign: 'center' }}>
          <Typography variant="overline" color="primary" sx={{ letterSpacing: 2, fontWeight: 700 }}>PR Quality</Typography>
          <Typography variant="h2" component="h1" sx={{ mt: 0.5, mb: 1 }}>{manager ? t('managerTitle') : t('title')}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>{manager ? t('managerSubtitle') : t('subtitle')}</Typography>
          {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 1, textAlign: 'left' }}>{error}</Alert>}
          {manager ? (
            <Stack component="form" onSubmit={submit} spacing={1.5} sx={{ textAlign: 'left' }} aria-label={t('managerTitle')}>
              <TextField label={t('username')} autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required inputProps={{ 'data-testid': 'manager-username' }} />
              <TextField label={t('password')} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required inputProps={{ 'data-testid': 'manager-password' }} />
              <GlassButton type="submit" disabled={busy} data-testid="manager-submit" sx={{ width: '100%', justifyContent: 'center' }}>{t('passwordSubmit')}</GlassButton>
            </Stack>
          ) : (
            <>
              {server && !canLogin && <Alert severity="info" sx={{ mb: 2, borderRadius: 1, textAlign: 'left' }}>{t('loginDisabled')}</Alert>}
              <GlassButton onClick={github} disabled={!canLogin} startIcon={<GitHub />} arrow={false} data-testid="github-login" sx={{ width: '100%', justifyContent: 'center' }}>{t('continueGitHub')}</GlassButton>
            </>
          )}
        </Card>
      </Box>
      <Box component="footer" sx={{ textAlign: 'center', pt: 2 }}>
        {manager
          ? <Link href={`/login${keep}`} onClick={go(`/login${keep}`)} variant="caption" color="text.secondary" underline="hover" data-testid="github-login-link">{t('backToGitHub')}</Link>
          : <Link href={`/login/manager${keep}`} onClick={go(`/login/manager${keep}`)} variant="caption" color="text.secondary" underline="hover" data-testid="manager-link">{t('managerLink')}</Link>}
      </Box>
    </Box>
  );
}
