import { Avatar, Badge, Box, Divider, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Menu, MenuItem, Stack, Tooltip, Typography } from '@mui/material';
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
import { useApi, useMe } from '@prq/api';
import { logout, useThemePref } from './context';

const NAV = [
  { to: '/', label: 'Tổng quan', icon: <Dashboard />, match: (p: string) => p === '/' },
  { to: '/projects', label: 'Dự án', icon: <Folder />, match: (p: string) => p.startsWith('/projects') },
  { to: '/quality', label: 'Chất lượng PR', icon: <RateReview />, match: (p: string) => p.startsWith('/quality') },
  { to: '/runs', label: 'Lượt chạy', icon: <PlayArrow />, match: (p: string) => p.startsWith('/runs') || p.startsWith('/activity') },
  { to: '/admin', label: 'Quản trị', icon: <Settings />, match: (p: string) => p.startsWith('/admin') },
];
const DRAWER = 216;

function NavContent({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const me = useMe();
  const org = me.data?.orgs.find((o) => o.id === me.data?.orgId);
  return (
    <Box component="nav" aria-label="Điều hướng workspace" sx={{ p: 2.25, display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Typography variant="h2" component="div" sx={{ color: 'primary.main' }}>PQ / PR Quality</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{org ? `${org.name} Workspace` : 'Chưa chọn workspace'}</Typography>
      <List disablePadding>
        {NAV.map((n) => {
          const active = n.match(pathname);
          return (
            <ListItemButton key={n.to} component={RouterLink} to={n.to} onClick={onNavigate} selected={active} aria-current={active ? 'page' : undefined}
              sx={(t) => ({ mb: 0.75, minHeight: 42, '&.Mui-selected': { bgcolor: t.palette.prq.primary, color: t.palette.prq.ink }, '&.Mui-selected:hover': { bgcolor: t.palette.prq.primary } })}>
              <ListItemIcon sx={{ minWidth: 34, color: 'primary.main' }}>{n.icon}</ListItemIcon>
              <ListItemText primary={n.label} primaryTypographyProps={{ fontWeight: 600, fontSize: 'inherit' }} />
            </ListItemButton>
          );
        })}
      </List>
      <ListItemButton component={RouterLink} to="/ask" onClick={onNavigate} selected={pathname.startsWith('/ask')} sx={(t) => ({ mt: 0.5, flexGrow: 0, '&.Mui-selected': { bgcolor: t.palette.prq.primary } })}>
        <ListItemIcon sx={{ minWidth: 34, color: 'primary.main' }}><Forum /></ListItemIcon>
        <ListItemText primary="Hỏi đáp dự án" primaryTypographyProps={{ fontWeight: 600, fontSize: 'inherit' }} />
      </ListItemButton>
    </Box>
  );
}

/** App shell: owns layout, header, sidebar and session; only the content region changes between modules. */
export function Shell({ children }: { children: ReactNode }) {
  const mobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const me = useMe();
  const { mode, setPref } = useThemePref();
  const notifications = useApi<{ unread: number }>(me.data?.orgId ? '/v1/notifications' : null, { refetchInterval: 60_000 });
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const org = me.data?.orgs.find((o) => o.id === me.data?.orgId);
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => { document.getElementById('main')?.focus({ preventScroll: true }); }, [pathname]);

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <Box component="a" href="#main" sx={{ position: 'absolute', left: -9999, '&:focus': { left: 8, top: 8, zIndex: 2000, bgcolor: 'background.paper', p: 1, borderRadius: 1 } }}>Bỏ qua tới nội dung</Box>
      {mobile ? (
        <Drawer open={open} onClose={() => setOpen(false)} PaperProps={{ sx: { width: 260 } }}><NavContent onNavigate={() => setOpen(false)} /></Drawer>
      ) : (
        <Drawer variant="permanent" PaperProps={{ sx: { width: DRAWER, bgcolor: 'background.paper' } }} sx={{ width: DRAWER, flexShrink: 0 }}><NavContent /></Drawer>
      )}
      <Box sx={{ flex: 1, minWidth: 0, p: { xs: 1.75, sm: 3 }, pt: { xs: 1.75, sm: 3 } }}>
        <Box component="header" sx={(t) => ({ ...glass(t), position: 'sticky', top: { xs: 8, sm: 12 }, zIndex: 10, borderRadius: 1, px: { xs: 1, sm: 2 }, py: 0.75, mb: 2, display: 'flex', alignItems: 'center', gap: 1 })}>
          {mobile && <IconButton aria-label="Mở menu" onClick={() => setOpen(true)} edge="start"><MenuIcon /></IconButton>}
          {!mobile && <IconButton aria-label="Tìm kiếm" onClick={() => navigate('/search')}><Search /></IconButton>}
          <Typography variant="subtitle1" component="div" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {mobile ? 'PR Quality' : `Workspace / ${org?.name ?? '—'}`}
          </Typography>
          {mobile && <IconButton aria-label="Tìm kiếm" onClick={() => navigate('/search')}><Search /></IconButton>}
          <Tooltip title="Thông báo">
            <IconButton aria-label={`Thông báo, ${notifications.data?.unread ?? 0} chưa đọc`} onClick={() => navigate('/notifications')}>
              <Badge color="error" badgeContent={notifications.data?.unread ?? 0} max={99}><Notifications /></Badge>
            </IconButton>
          </Tooltip>
          <Tooltip title={mode === 'light' ? 'Chuyển giao diện tối' : 'Chuyển giao diện sáng'}>
            <IconButton aria-label="Đổi giao diện sáng/tối" onClick={() => setPref(mode === 'light' ? 'dark' : 'light')}>{mode === 'light' ? <DarkMode /> : <LightMode />}</IconButton>
          </Tooltip>
          {!mobile && <Typography variant="body2" color="text.secondary">{mode === 'light' ? 'Sáng' : 'Tối'}</Typography>}
          <IconButton aria-label="Tài khoản" onClick={(e) => setAnchor(e.currentTarget)}>
            <Avatar sx={(t) => ({ width: 30, height: 30, fontSize: 13, bgcolor: t.palette.prq.primary, color: t.palette.prq.primaryInk })}>{me.data?.displayName?.[0] ?? '?'}</Avatar>
          </IconButton>
          <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
            <Stack sx={{ px: 2, py: 1 }}><Typography variant="subtitle1">{me.data?.displayName}</Typography><Typography variant="caption" color="text.secondary">{me.data?.role ?? 'chưa có vai trò'} · {me.data?.authKind === 'password' ? 'tài khoản quản lý' : 'GitHub'}</Typography></Stack>
            <Divider />
            <MenuItem component={RouterLink} to="/account" onClick={() => setAnchor(null)}>Cài đặt cá nhân</MenuItem>
            <MenuItem component={RouterLink} to="/account/github" onClick={() => setAnchor(null)}>Kết nối GitHub</MenuItem>
            <MenuItem onClick={logout}>Đăng xuất</MenuItem>
          </Menu>
        </Box>
        <Box id="main" component="main" tabIndex={-1} sx={{ outline: 'none', maxWidth: 1240 }}>{children}</Box>
      </Box>
    </Box>
  );
}
