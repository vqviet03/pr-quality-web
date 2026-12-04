import { Alert, Button, FormControl, InputLabel, MenuItem, Select, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { ErrorState, GlassButton, LoadingState, PageHeader, RowItem, Section, StatusChip, formatTime } from '@prq/ui';
import { useTranslations } from '@prq/i18n';
import { useAction, useApi, useHas, useTz } from '@prq/api';


/** ADM-01 · /admin/organizations — members, roles, invitations and manager (password) accounts. */
export function Organizations() {
  const t = useTranslations('admin.org');
  const tc = useTranslations('common');
  const tr = useTranslations('admin.roles');
  const canManagers = useHas('system.manager_accounts');
  const tz = useTz();
  const org = useApi<any>('/v1/admin/organization');
  const role = useAction<{ userId: string; role: string }>('patch', (b) => `/v1/admin/members/${b.userId}`, ['/v1/admin/organization']);
  const remove = useAction<string>('delete', (id) => `/v1/admin/members/${id}`, ['/v1/admin/organization']);
  const invite = useAction<any, any>('post', '/v1/admin/invitations', ['/v1/admin/organization']);
  const manager = useAction<any>('post', '/v1/admin/manager-accounts', ['/v1/admin/organization']);
  const disable = useAction<string>('post', (id) => `/v1/admin/manager-accounts/${id}/disable`, ['/v1/admin/organization']);
  const settings = useAction<{ defaultRole: string }>('patch', '/v1/admin/organization', ['/v1/admin/organization']);
  const [inv, setInv] = useState({ invitee: '', role: 'member' });
  const [acc, setAcc] = useState({ username: '', password: '', displayName: '', email: '', role: 'admin' });
  if (org.isLoading) return <LoadingState />;
  if (org.error) return <ErrorState error={org.error} />;
  const d = org.data;
  const roles: { key: string; name: string | null }[] = d.roles;
  const roleName = (k: string) => { const r = roles.find((x) => x.key === k); return r?.name ?? (tr.has(`builtin.${k}` as any) ? tr(`builtin.${k}` as any) : k); };
  const ROLES = roles.map((r) => r.key);
  return (
    <>
      <PageHeader code="ADM-01" title={t('title')} subtitle={t('subtitle', { name: d.name, members: d.members.length, jobs: d.maxConcurrentJobs })} />
      <Section title={t('defaultRole')}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('defaultRoleHint')}</Typography>
        <Stack direction="row" spacing={1} alignItems="center">
          <FormControl size="small" sx={{ minWidth: 180 }}><InputLabel id="default-role">{tc('role')}</InputLabel>
            <Select labelId="default-role" label={tc('role')} value={d.defaultRole ?? 'member'} disabled={settings.isPending}
              onChange={(e) => settings.mutate({ defaultRole: e.target.value })}>{ROLES.filter((r) => r !== 'owner').map((r) => <MenuItem key={r} value={r}>{roleName(r)}</MenuItem>)}</Select></FormControl>
          {settings.isSuccess && <StatusChip tone="success" label={t('settingsSaved')} />}
        </Stack>
        {settings.error && <ErrorState error={settings.error} />}
      </Section>
      <Section title={t('members')}>
        {d.members.map((m: any) => (
          <RowItem key={m.userId} primary={m.displayName} secondary={`${m.gitLogins.length ? m.gitLogins.map((l: string) => `@${l}`).join(', ') : t('noGit')}${m.manager ? `${t('manager', { username: m.manager.username })}${m.manager.disabled ? t('locked') : ''}` : ''}${t('joined', { time: formatTime(m.joinedAt, tz) })}`}
            trailing={<>
              <FormControl size="small" sx={{ minWidth: 150 }}><InputLabel id={`r-${m.userId}`}>{tc('role')}</InputLabel>
                <Select labelId={`r-${m.userId}`} label={tc('role')} value={m.role} disabled={m.me} onChange={(e) => role.mutate({ userId: m.userId, role: e.target.value })}>{ROLES.map((r) => <MenuItem key={r} value={r}>{roleName(r)}</MenuItem>)}</Select></FormControl>
              {canManagers && !m.me && m.manager && !m.manager.disabled && <Button size="small" onClick={() => disable.mutate(m.userId)}>{t('disablePassword')}</Button>}
              <Button size="small" color="error" disabled={m.me} onClick={() => remove.mutate(m.userId)}>{tc('remove')}</Button>
            </>} />
        ))}
        {[role, remove, disable].map((a, i) => a.error && <ErrorState key={i} error={a.error} />)}
      </Section>
      <Section title={t('invite')}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField label={t('invitee')} value={inv.invitee} onChange={(e) => setInv({ ...inv, invitee: e.target.value })} />
          <FormControl size="small" sx={{ minWidth: 160 }}><InputLabel id="inv-r">{tc('role')}</InputLabel><Select labelId="inv-r" label={tc('role')} value={inv.role} onChange={(e) => setInv({ ...inv, role: e.target.value })}>{ROLES.filter((r) => r !== 'owner').map((r) => <MenuItem key={r} value={r}>{roleName(r)}</MenuItem>)}</Select></FormControl>
          <GlassButton disabled={!inv.invitee} onClick={() => invite.mutate(inv)}>{t('createInvite')}</GlassButton>
        </Stack>
        {invite.data && <Alert severity="success" sx={{ mt: 1, borderRadius: 1 }}>{t('inviteLink', { days: invite.data.expiresInDays })} <code>{invite.data.url}</code></Alert>}
        {invite.error && <ErrorState error={invite.error} />}
        {d.invitations.length > 0 && <Typography variant="body2" sx={{ mt: 1 }}>{t('pending', { list: d.invitations.map((i: any) => `${i.invitee} (${roleName(i.role)})`).join(', ') })}</Typography>}
      </Section>
      {canManagers && <Section title={t('managerTitle')}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('managerNote')}</Typography>
        <Stack spacing={1}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}><TextField label={t('username')} value={acc.username} onChange={(e) => setAcc({ ...acc, username: e.target.value })} /><TextField label={t('displayName')} value={acc.displayName} onChange={(e) => setAcc({ ...acc, displayName: e.target.value })} /></Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}><TextField label={t('email')} value={acc.email} onChange={(e) => setAcc({ ...acc, email: e.target.value })} /><TextField label={t('tempPassword')} type="password" value={acc.password} onChange={(e) => setAcc({ ...acc, password: e.target.value })} /></Stack>
          <Stack direction="row" spacing={1} alignItems="center"><GlassButton disabled={!acc.username || acc.password.length < 12} onClick={() => manager.mutate(acc)}>{t('issue')}</GlassButton>{manager.isSuccess && <StatusChip tone="success" label={t('issued')} />}</Stack>
          {manager.error && <ErrorState error={manager.error} />}
        </Stack>
      </Section>}
    </>
  );
}
