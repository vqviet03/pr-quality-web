import { Alert, Box, Button, Card, Chip, FormControl, InputLabel, MenuItem, Select, Stack, TextField, Typography } from '@mui/material';
import GitHub from '@mui/icons-material/GitHub';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { GlassButton, PageHeader, StatusChip, glass } from '@prq/ui';
import { api, useApi } from '@prq/api';
import { useThemePref } from './context';

interface Server { id: string; name: string; kind: string; webUrl: string; isDefault: boolean; capabilities: Record<string, boolean>; oauthConfigured: boolean }

const CAPS: [string, string][] = [['login', 'Đăng nhập'], ['api', 'API'], ['webhook', 'Webhook'], ['review', 'Review'], ['inlineComments', 'Bình luận inline'], ['draftPullRequests', 'Draft PR']];
const ERRORS: Record<string, string> = { state_invalid: 'Phiên đăng nhập đã hết hạn, hãy thử lại.', access_denied: 'Bạn đã từ chối cấp quyền trên máy chủ Git.', identity_in_use: 'Tài khoản GitHub này đã liên kết với người dùng khác.' };

/** ACC-01 /login (server picker + GitHub) and ACC-03 /login/manager (also shows the password form directly). */
export function LoginPage({ manager }: { manager: boolean }) {
  const [params] = useSearchParams();
  const returnUrl = params.get('returnUrl') ?? '/';
  const servers = useApi<Server[]>('/v1/auth/servers');
  const [serverId, setServerId] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(params.get('error') ? ERRORS[params.get('error')!] ?? 'Đăng nhập không thành công.' : null);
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
    catch (err: any) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', p: { xs: 1.75, sm: 3 } }} data-screen={manager ? 'ACC-03' : 'ACC-01'}>
      <Box sx={{ maxWidth: 880, mx: 'auto' }}>
        <Box sx={(t) => ({ ...glass(t), borderRadius: 1, px: 2, py: 1.25, mb: 2, display: 'flex', justifyContent: 'space-between' })}>
          <Typography variant="subtitle1" color="primary">PR Quality · Chưa đăng nhập</Typography>
          <Typography variant="body2" color="text.secondary">{mode === 'light' ? 'Sáng' : 'Tối'}</Typography>
        </Box>
        <PageHeader title={manager ? 'Đăng nhập quản lý' : 'Đăng nhập PR Quality'} subtitle={manager ? undefined : 'Dùng tài khoản GitHub trên máy chủ mà tổ chức của bạn sử dụng.'} />
        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 1 }}>{error}</Alert>}
        <Card sx={{ p: { xs: 1.75, sm: 2.25 }, mb: 2 }}>
          <Typography variant="h3" component="h2" sx={{ mb: 1.5 }}>GitHub</Typography>
          <FormControl fullWidth size="small" sx={{ mb: 1 }}>
            <InputLabel id="server-label">Máy chủ GitHub</InputLabel>
            <Select labelId="server-label" label="Máy chủ GitHub" value={serverId} onChange={(e) => setServerId(e.target.value)} data-testid="server-select">
              {(servers.data ?? []).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
            </Select>
          </FormControl>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Máy chủ nội bộ do quản trị cấu hình, ví dụ git.example.org · tính năng chưa hỗ trợ được ghi rõ</Typography>
          {server && (
            <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ mb: 1.5 }} aria-label="Tính năng khả dụng trên máy chủ">
              {CAPS.map(([k, label]) => <StatusChip key={k} tone={server.capabilities[k] ? 'success' : 'neutral'} label={`${label}: ${server.capabilities[k] ? 'có' : 'chưa hỗ trợ'}`} />)}
            </Stack>
          )}
          {server && !canLogin && <Alert severity="info" sx={{ mb: 1.5, borderRadius: 1 }}>Máy chủ này chưa bật đăng nhập (thiếu cấu hình OAuth). Liên hệ quản trị hoặc chọn máy chủ khác.</Alert>}
          <GlassButton onClick={github} disabled={!canLogin} startIcon={<GitHub />} data-testid="github-login">Tiếp tục với GitHub</GlassButton>
        </Card>
        {manager ? (
          <Card component="form" onSubmit={submit} sx={{ p: { xs: 1.75, sm: 2.25 } }} aria-label="Đăng nhập bằng tài khoản quản lý">
            <Typography variant="h3" component="h2" sx={{ mb: 1.5 }}>Hoặc dùng tài khoản quản lý</Typography>
            <Stack spacing={1.25}>
              <TextField label="Email hoặc tên tài khoản quản lý" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required inputProps={{ 'data-testid': 'manager-username' }} />
              <TextField label="Mật khẩu" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required inputProps={{ 'data-testid': 'manager-password' }} />
              <Box><GlassButton type="submit" disabled={busy} data-testid="manager-submit">Đăng nhập bằng mật khẩu</GlassButton></Box>
              <Typography variant="caption" color="text.secondary">Mật khẩu chỉ dành cho tài khoản quản lý đã được cấp. Để xem repository, cần liên kết GitHub sau khi đăng nhập.</Typography>
            </Stack>
          </Card>
        ) : (
          <Stack direction="row" spacing={1} alignItems="center">
            <Chip label="Tài khoản quản lý?" variant="outlined" />
            <Button href="/login/manager" onClick={(e) => { e.preventDefault(); navigate(`/login/manager${returnUrl !== '/' ? `?returnUrl=${encodeURIComponent(returnUrl)}` : ''}`); }}>Đăng nhập quản lý</Button>
          </Stack>
        )}
      </Box>
    </Box>
  );
}
