import { Avatar, Badge, Box, Button, Divider, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Menu, MenuItem, Stack, Tooltip, Typography } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import Dashboard from '@mui/icons-material/Dashboard';
import Folder from '@mui/icons-material/Folder';
import RateReview from '@mui/icons-material/RateReview';
import PlayArrow from '@mui/icons-material/PlayArrow';
import Settings from '@mui/icons-material/Settings';
import Search from '@mui/icons-material/Search';
import Forum from '@mui/icons-material/Forum';
import Notifications from '@mui/icons-material/Notifications';
import LightMode from '@mui/icons-material/LightMode';
import DarkMode from '@mui/icons-material/DarkMode';
import { useEffect, useState, type ReactNode } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { glass, useIsMobile } from '@prq/ui';
import { useApi, useMe, useLiveUpdates } from '@prq/api';
import { logout, useThemePref } from './context';
import { useLocaleSwitch, useTranslations, locales } from '@prq/i18n';
import Translate from '@mui/icons-material/Translate';
import ArrowBack from '@mui/icons-material/ArrowBack';

/** Admin pages and the permission each needs (same list as the admin module): the menu shows Admin when any is held. */
const ADMIN_PERMISSIONS = ['members.manage', 'roles.manage', 'git.servers', 'providers.manage', 'secrets.manage', 'usage.view', 'retention.manage', 'audit.view', 'ops.health'];
type MeLike = { gitLinked: boolean; permissions: string[] } | undefined;
/** Repository screens need a linked Git account (the API decides per repository); a management account without one has none. */
const repoScreens = (me: MeLike) => !!me?.gitLinked;

const NAV = [
  { to: '/', key: 'overview', icon: <Dashboard />, match: (p: string) => p === '/', show: (_: MeLike) => true },
  { to: '/projects', key: 'projects', icon: <Folder />, match: (p: string) => p.startsWith('/projects'), show: repoScreens },
  { to: '/quality', key: 'quality', icon: <RateReview />, match: (p: string) => p.startsWith('/quality'), show: repoScreens },
  { to: '/runs', key: 'runs', icon: <PlayArrow />, match: (p: string) => p.startsWith('/runs') || p.startsWith('/activity'), show: repoScreens },
  { to: '/admin', key: 'admin', icon: <Settings />, match: (p: string) => p.startsWith('/admin'), show: (me: MeLike) => !!me?.permissions.some((x) => ADMIN_PERMISSIONS.includes(x)) },
];
const DRAWER = 216;

function NavContent({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const me = useMe();
  const t = useTranslations('shell');
  const org = me.data?.orgs.find((o) => o.id === me.data?.orgId);
  return (
    <Box component="nav" aria-label={t('nav.label')} sx={{ p: 2.25, display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Typography variant="h2" component="div" sx={{ color: 'primary.main' }}>PQ / PR Quality</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{org ? t('workspace', { name: org.name }) : t('noWorkspace')}</Typography>
      <List disablePadding>
        {NAV.filter((n) => n.show(me.data)).map((n) => {
          const active = n.match(pathname);
          return (
            <ListItemButton key={n.to} component={RouterLink} to={n.to} onClick={onNavigate} selected={active} aria-current={active ? 'page' : undefined}
              sx={(t) => ({ mb: 0.75, minHeight: 42, '&.Mui-selected': { bgcolor: t.palette.prq.primary, color: t.palette.prq.ink }, '&.Mui-selected:hover': { bgcolor: t.palette.prq.primary } })}>
              <ListItemIcon sx={{ minWidth: 34, color: 'primary.main' }}>{n.icon}</ListItemIcon>
              <ListItemText primary={t(`nav.${n.key}` as any)} primaryTypographyProps={{ fontWeight: 600, fontSize: 'inherit' }} />
            </ListItemButton>
          );
        })}
      </List>
      {repoScreens(me.data) && <ListItemButton component={RouterLink} to="/ask" onClick={onNavigate} selected={pathname.startsWith('/ask')} sx={(t) => ({ mt: 0.5, flexGrow: 0, '&.Mui-selected': { bgcolor: t.palette.prq.primary } })}>
        <ListItemIcon sx={{ minWidth: 34, color: 'primary.main' }}><Forum /></ListItemIcon>
        <ListItemText primary={t('nav.ask')} primaryTypographyProps={{ fontWeight: 600, fontSize: 'inherit' }} />
      </ListItemButton>}
    </Box>
  );
}

/** App shell: owns layout, header, sidebar and session; only the content region changes between modules. */
/**
 * Back to the previous page of this tab's history; on a page opened directly (deep link, new tab) it goes up one level
 * instead (e.g. /quality/:id/findings/:f → /quality/:id/findings). Hidden on top-level pages without history.
 */
function BackButton({ label }: { label: string }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
  const parts = pathname.split('/').filter(Boolean);
  if (idx === 0 && parts.length < 2) return null;
  const up = '/' + parts.slice(0, -1).join('/');
  return (
    <Tooltip title={label}>
      <IconButton aria-label={label} data-testid="nav-back" onClick={() => (idx > 0 ? navigate(-1) : navigate(up))}><ArrowBack /></IconButton>
    </Tooltip>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const mobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const me = useMe();
  useLiveUpdates(!!me.data?.orgId);
  const { mode, setPref } = useThemePref();
  const t = useTranslations('shell');
  const { locale, setLocale } = useLocaleSwitch();
  const notifications = useApi<{ unread: number }>(me.data?.orgId ? '/v1/notifications' : null);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const org = me.data?.orgs.find((o) => o.id === me.data?.orgId);
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => { document.getElementById('main')?.focus({ preventScroll: true }); }, [pathname]);

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <Box component="a" href="#main" sx={{ position: 'absolute', left: -9999, '&:focus': { left: 8, top: 8, zIndex: 2000, bgcolor: 'background.paper', p: 1, borderRadius: 1 } }}>{t('skip')}</Box>
      {mobile ? (
        <Drawer open={open} onClose={() => setOpen(false)} PaperProps={{ sx: { width: 260 } }}><NavContent onNavigate={() => setOpen(false)} /></Drawer>
      ) : (
        <Drawer variant="permanent" PaperProps={{ sx: { width: DRAWER, bgcolor: 'background.paper' } }} sx={{ width: DRAWER, flexShrink: 0 }}><NavContent /></Drawer>
      )}
      <Box sx={{ flex: 1, minWidth: 0, p: { xs: 1.75, sm: 3 }, pt: { xs: 1.75, sm: 3 } }}>
        <Box component="header" sx={(t) => ({ ...glass(t), position: 'sticky', top: { xs: 8, sm: 12 }, zIndex: 10, borderRadius: 1, px: { xs: 1, sm: 2 }, py: 0.75, mb: 2, display: 'flex', alignItems: 'center', gap: 1 })}>
          {mobile && <IconButton aria-label={t('openMenu')} onClick={() => setOpen(true)} edge="start"><MenuIcon /></IconButton>}
          <BackButton label={t('back')} />
          {!mobile && <IconButton aria-label={t('search')} onClick={() => navigate('/search')}><Search /></IconButton>}
          <Typography variant="subtitle1" component="div" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {mobile ? '' : t('breadcrumb', { name: org?.name ?? '—' })}
          </Typography>
          {mobile && <IconButton aria-label={t('search')} onClick={() => navigate('/search')}><Search /></IconButton>}
          <Tooltip title={t('notifications')}>
            <IconButton aria-label={t('notificationsCount', { count: notifications.data?.unread ?? 0 })} onClick={() => navigate('/notifications')}>
              <Badge color="error" badgeContent={notifications.data?.unread ?? 0} max={99}><Notifications /></Badge>
            </IconButton>
          </Tooltip>
          <Tooltip title={t('language')}>
            <Button size="small" startIcon={<Translate />} aria-label={t('language')} data-testid="locale-switch"
              onClick={() => setLocale(locales[(locales.indexOf(locale) + 1) % locales.length])} sx={{ minWidth: 0, px: 1 }}>{locale.toUpperCase()}</Button>
          </Tooltip>
          <Tooltip title={mode === 'light' ? t('toDark') : t('toLight')}>
            <IconButton aria-label={t('toggleTheme')} onClick={() => setPref(mode === 'light' ? 'dark' : 'light')}>{mode === 'light' ? <DarkMode /> : <LightMode />}</IconButton>
          </Tooltip>
          {!mobile && <Typography variant="body2" color="text.secondary">{mode === 'light' ? t('light') : t('dark')}</Typography>}
          <IconButton aria-label={t('account')} onClick={(e) => setAnchor(e.currentTarget)}>
            <Avatar sx={(t) => ({ width: 30, height: 30, fontSize: 13, bgcolor: t.palette.prq.primary, color: t.palette.prq.primaryInk })}>{me.data?.displayName?.[0] ?? '?'}</Avatar>
          </IconButton>
          <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
            <Stack sx={{ px: 2, py: 1 }}><Typography variant="subtitle1">{me.data?.displayName}</Typography><Typography variant="caption" color="text.secondary">{me.data?.role ?? t('noRole')} · {me.data?.authKind === 'password' ? t('managerAccount') : 'GitHub'}</Typography></Stack>
            <Divider />
            <MenuItem component={RouterLink} to="/account" onClick={() => setAnchor(null)}>{t('settings')}</MenuItem>
            <MenuItem component={RouterLink} to="/account/github" onClick={() => setAnchor(null)}>{t('linkGitHub')}</MenuItem>
            <MenuItem onClick={logout}>{t('logout')}</MenuItem>
          </Menu>
        </Box>
        {/* The Runbox workspace (preview, logs, agent) uses the whole width; other pages keep a readable measure. */}
        <Box id="main" component="main" tabIndex={-1} sx={{ outline: 'none', maxWidth: /^\/runs\/[^/]+\/preview/.test(pathname) ? 'none' : 1240 }}>{children}</Box>
      </Box>
    </Box>
  );
}
