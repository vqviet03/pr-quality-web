import { Alert, Button, FormControl, InputLabel, MenuItem, Select, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { ErrorState, GlassButton, LoadingState, PageHeader, RowItem, Section, StatusChip, formatTime } from '@prq/ui';
import { useAction, useApi, useTz } from '@prq/api';

const ROLES = ['admin', 'project_admin', 'approver', 'member', 'operator', 'viewer', 'owner'];

/** ADM-01 · /admin/organizations — members, roles, invitations and manager (password) accounts. */
export function Organizations() {
  const tz = useTz();
  const org = useApi<any>('/v1/admin/organization');
  const role = useAction<{ userId: string; role: string }>('patch', (b) => `/v1/admin/members/${b.userId}`, ['/v1/admin/organization']);
  const remove = useAction<string>('delete', (id) => `/v1/admin/members/${id}`, ['/v1/admin/organization']);
  const invite = useAction<any, any>('post', '/v1/admin/invitations', ['/v1/admin/organization']);
  const manager = useAction<any>('post', '/v1/admin/manager-accounts', ['/v1/admin/organization']);
  const disable = useAction<string>('post', (id) => `/v1/admin/manager-accounts/${id}/disable`, ['/v1/admin/organization']);
  const [inv, setInv] = useState({ invitee: '', role: 'member' });
  const [acc, setAcc] = useState({ username: '', password: '', displayName: '', email: '', role: 'admin' });
  if (org.isLoading) return <LoadingState />;
  if (org.error) return <ErrorState error={org.error} />;
  const d = org.data;
  return (
    <>
      <PageHeader code="ADM-01" title="Tổ chức và thành viên" subtitle={`${d.name} · ${d.members.length} thành viên · tối đa ${d.maxConcurrentJobs} job đồng thời`} />
      <Section title="Thành viên">
        {d.members.map((m: any) => (
          <RowItem key={m.userId} primary={m.displayName} secondary={`${m.gitLogins.length ? m.gitLogins.map((l: string) => `@${l}`).join(', ') : 'chưa liên kết GitHub'}${m.manager ? ` · tài khoản quản lý ${m.manager.username}${m.manager.disabled ? ' (đã khóa)' : ''}` : ''} · tham gia ${formatTime(m.joinedAt, tz)}`}
            trailing={<>
              <FormControl size="small" sx={{ minWidth: 150 }}><InputLabel id={`r-${m.userId}`}>Vai trò</InputLabel>
                <Select labelId={`r-${m.userId}`} label="Vai trò" value={m.role} onChange={(e) => role.mutate({ userId: m.userId, role: e.target.value })}>{ROLES.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}</Select></FormControl>
              {m.manager && !m.manager.disabled && <Button size="small" onClick={() => disable.mutate(m.userId)}>Khóa mật khẩu</Button>}
              <Button size="small" color="error" onClick={() => remove.mutate(m.userId)}>Gỡ</Button>
            </>} />
        ))}
        {[role, remove, disable].map((a, i) => a.error && <ErrorState key={i} error={a.error} />)}
      </Section>
      <Section title="Mời thành viên">
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField label="GitHub login hoặc email" value={inv.invitee} onChange={(e) => setInv({ ...inv, invitee: e.target.value })} />
          <FormControl size="small" sx={{ minWidth: 160 }}><InputLabel id="inv-r">Vai trò</InputLabel><Select labelId="inv-r" label="Vai trò" value={inv.role} onChange={(e) => setInv({ ...inv, role: e.target.value })}>{ROLES.filter((r) => r !== 'owner').map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}</Select></FormControl>
          <GlassButton disabled={!inv.invitee} onClick={() => invite.mutate(inv)}>Tạo lời mời</GlassButton>
        </Stack>
        {invite.data && <Alert severity="success" sx={{ mt: 1, borderRadius: 1 }}>Gửi đường dẫn này cho người được mời (hiệu lực {invite.data.expiresInDays} ngày): <code>{invite.data.url}</code></Alert>}
        {invite.error && <ErrorState error={invite.error} />}
        {d.invitations.length > 0 && <Typography variant="body2" sx={{ mt: 1 }}>Đang chờ: {d.invitations.map((i: any) => `${i.invitee} (${i.role})`).join(', ')}</Typography>}
      </Section>
      <Section title="Cấp tài khoản quản lý (mật khẩu)">
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Tài khoản quản lý đăng nhập tại /login/manager, quản trị theo vai trò; xem repository cần liên kết GitHub.</Typography>
        <Stack spacing={1}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}><TextField label="Tên đăng nhập" value={acc.username} onChange={(e) => setAcc({ ...acc, username: e.target.value })} /><TextField label="Tên hiển thị" value={acc.displayName} onChange={(e) => setAcc({ ...acc, displayName: e.target.value })} /></Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}><TextField label="Email" value={acc.email} onChange={(e) => setAcc({ ...acc, email: e.target.value })} /><TextField label="Mật khẩu tạm (≥ 12 ký tự)" type="password" value={acc.password} onChange={(e) => setAcc({ ...acc, password: e.target.value })} /></Stack>
          <Stack direction="row" spacing={1} alignItems="center"><GlassButton disabled={!acc.username || acc.password.length < 12} onClick={() => manager.mutate(acc)}>Cấp tài khoản</GlassButton>{manager.isSuccess && <StatusChip tone="success" label="Đã cấp" />}</Stack>
          {manager.error && <ErrorState error={manager.error} />}
        </Stack>
      </Section>
    </>
  );
}
