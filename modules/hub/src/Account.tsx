import { Alert, Box, Button, FormControl, FormControlLabel, InputLabel, MenuItem, Radio, RadioGroup, Select, Stack, TextField, Typography } from '@mui/material';
import GitHub from '@mui/icons-material/GitHub';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ErrorState, GlassButton, KeyValue, PageHeader, RowItem, Section, StatusChip, formatTime } from '@prq/ui';
import { api, useAction, useApi, useMe, useTz } from '@prq/api';

const ZONES = ['Asia/Ho_Chi_Minh', 'Asia/Bangkok', 'Asia/Singapore', 'Asia/Tokyo', 'Europe/London', 'America/Los_Angeles', 'UTC'];

/** HUB-05 · /account */
export function AccountPage() {
  const me = useMe();
  const tz = useTz();
  const save = useAction<any>('patch', '/v1/me/settings', ['me']);
  const [name, setName] = useState(''); const [zone, setZone] = useState(''); const [theme, setTheme] = useState('system');
  useEffect(() => { if (me.data) { setName(me.data.displayName); setZone(me.data.timeZone); setTheme(me.data.theme); } }, [me.data]);
  if (!me.data) return null;
  return (
    <>
      <PageHeader code="HUB-05" title="Cài đặt cá nhân" subtitle="Tên hiển thị, múi giờ dùng để hiển thị mọi thời điểm và giao diện mặc định." />
      <Section title="Thông tin">
        <Stack spacing={1.5}>
          <TextField label="Tên hiển thị" value={name} onChange={(e) => setName(e.target.value)} />
          <FormControl size="small" fullWidth>
            <InputLabel id="tz">Múi giờ</InputLabel>
            <Select labelId="tz" label="Múi giờ" value={zone} onChange={(e) => setZone(e.target.value)}>{ZONES.map((z) => <MenuItem key={z} value={z}>{z}</MenuItem>)}</Select>
          </FormControl>
          <Box>
            <Typography variant="body2" color="text.secondary">Giao diện</Typography>
            <RadioGroup row value={theme} onChange={(e) => setTheme(e.target.value)}>
              <FormControlLabel value="system" control={<Radio />} label="Theo hệ thống" /><FormControlLabel value="light" control={<Radio />} label="Sáng" /><FormControlLabel value="dark" control={<Radio />} label="Tối" />
            </RadioGroup>
          </Box>
          {save.error && <ErrorState error={save.error} />}
          {save.isSuccess && <Alert severity="success" sx={{ borderRadius: 1 }}>Đã lưu. Thời điểm hiển thị theo {zone}.</Alert>}
          <Box><GlassButton onClick={() => save.mutate({ displayName: name, timeZone: zone, theme })} disabled={save.isPending}>Lưu cài đặt</GlassButton></Box>
        </Stack>
      </Section>
      <Section title="Tài khoản">
        <KeyValue items={[
          ['Kiểu đăng nhập', me.data.authKind === 'password' ? `Tài khoản quản lý (${me.data.managerUsername})` : 'GitHub'],
          ['Vai trò', me.data.role ?? 'Chưa có'],
          ['Tổ chức', me.data.orgs.map((o) => `${o.name} (${o.role})`).join(', ') || 'Chưa thuộc tổ chức'],
          ['Ví dụ giờ hiển thị', formatTime(new Date(), tz)],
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
  const error = params.get('error');
  return (
    <>
      <PageHeader code="ACC-04" title="Kết nối tài khoản GitHub" subtitle="Định danh Git theo máy chủ và ID người dùng trên máy chủ đó. Quyền xem/ghi repository được kiểm tra trực tiếp với máy chủ Git." />
      {error === 'identity_in_use' && <Alert severity="error" sx={{ mb: 2, borderRadius: 1 }}>Tài khoản GitHub này đã liên kết với người dùng khác.</Alert>}
      {me.data?.authKind === 'password' && !me.data.gitLinked && <Alert severity="info" sx={{ mb: 2, borderRadius: 1 }}>Bạn đang dùng tài khoản quản lý: có thể quản trị ứng dụng theo vai trò, nhưng cần liên kết GitHub để xem hoặc thao tác trên repository.</Alert>}
      <Section title="Đã liên kết">
        {me.data?.identities.length === 0 && <Typography color="text.secondary">Chưa liên kết máy chủ nào.</Typography>}
        {me.data?.identities.map((i) => (
          <RowItem key={i.id} primary={`@${i.login} · ${i.serverName}`} secondary={`Liên kết ${formatTime(i.linkedAt, tz)}`}
            trailing={<><StatusChip tone="success" label="Đã liên kết" /><Button size="small" color="error" onClick={() => unlink.mutate(i.id)}>Gỡ</Button></>} />
        ))}
        {unlink.error && <ErrorState error={unlink.error} />}
      </Section>
      <Section title="Liên kết máy chủ">
        {(servers.data ?? []).map((s) => {
          const linked = me.data?.identities.some((i) => i.serverId === s.id);
          return (
            <RowItem key={s.id} primary={s.name} secondary={s.webUrl}
              trailing={linked ? <StatusChip tone="success" label="Đã liên kết" /> : s.capabilities.login
                ? <GlassButton size="small" startIcon={<GitHub />} onClick={() => window.location.assign(api.url(`/v1/auth/github/start?serverId=${s.id}&mode=link&returnUrl=/account/github`))}>Liên kết</GlassButton>
                : <StatusChip tone="neutral" label="Chưa hỗ trợ đăng nhập" />} />
          );
        })}
      </Section>
    </>
  );
}
