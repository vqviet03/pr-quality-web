import Lock from '@mui/icons-material/Lock';
import { Box, Button, Checkbox, FormControl, InputLabel, MenuItem, Select, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ErrorState, GlassButton, LoadingState, PageHeader, Section, StatusChip } from '@prq/ui';
import { api, useApi, type ApiError } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { RepoTabs } from './common';

type Role = { id: string; name: string; description?: string; builtin?: string; actions: string[]; assigned: number; locked?: string[] };
type Group = { id: string; name: string; members: string[] };
type Assignment = { subjectKind: 'user' | 'group'; subjectId: string; roleId: string };

/** GIT-09 · /projects/:id/access — what I may do here; for repository admins: roles, groups and who has which role. */
export function AccessPage() {
  const { id } = useParams();
  const t = useTranslations('projects.access');
  const ta = useTranslations('projects.access.action');
  const tg = useTranslations('projects.access.group');
  const detail = useApi<any>(`/v1/projects/${id}`);
  const q = useApi<any>(`/v1/repos/${id}/access-control`);
  const [error, setError] = useState<ApiError | null>(null);
  const [saved, setSaved] = useState(false);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [newRole, setNewRole] = useState('');
  const [newGroup, setNewGroup] = useState('');
  useEffect(() => { if (q.data?.assignments) setAssignments(q.data.assignments); }, [q.data]);
  if (q.isLoading || detail.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data; const repo = detail.data?.repo;
  const run = async (f: () => Promise<unknown>) => { setError(null); setSaved(false); try { await f(); await q.refetch(); setSaved(true); } catch (e) { setError(e as ApiError); } };
  const roleOf = (kind: string, sid: string) => assignments.filter((a) => a.subjectKind === kind && a.subjectId === sid).map((a) => a.roleId)[0] ?? '';
  const setRoleOf = (kind: 'user' | 'group', sid: string, roleId: string) =>
    setAssignments((list) => [...list.filter((a) => !(a.subjectKind === kind && a.subjectId === sid)), ...(roleId ? [{ subjectKind: kind, subjectId: sid, roleId }] : [])]);
  const RolePicker = ({ kind, sid, label }: { kind: 'user' | 'group'; sid: string; label: string }) => (
    <FormControl size="small" sx={{ minWidth: 200 }} fullWidth={false}>
      <InputLabel id={`r-${sid}`}>{t('role')}</InputLabel>
      <Select labelId={`r-${sid}`} label={t('role')} value={roleOf(kind, sid) || '__git'} inputProps={{ 'aria-label': `${t('role')} · ${label}`, 'data-testid': `assign-${sid}` }}
        onChange={(e) => setRoleOf(kind, sid, e.target.value === '__git' ? '' : String(e.target.value))}>
        <MenuItem value="__git">{t('byGit')}</MenuItem>
        {d.roles.map((r: Role) => <MenuItem key={r.id} value={r.id}>{r.name}</MenuItem>)}
      </Select>
    </FormControl>
  );
  return (
    <>
      <PageHeader code="GIT-09" title={t('title')} subtitle={repo?.fullName} />
      {repo && <RepoTabs id={id!} canConfigure={repo.actions.includes('configure')} />}
      <Section title={t('mine')}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {d.me.source === 'roles' ? t('mineRoles') : t('mineGit', { perm: d.me.gitPermission ?? '—' })}
        </Typography>
        <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap" data-testid="my-actions">
          {d.me.actions.map((a: string) => <StatusChip key={a} tone="success" label={ta(a as any)} />)}
        </Stack>
      </Section>
      {!d.canManage ? <Typography color="text.secondary">{t('onlyAdmins')}</Typography> : <>
        {error && <ErrorState error={error} />}
        {saved && <Typography color="success.main" sx={{ mb: 1 }} role="status">{t('saved')}</Typography>}
        <Section title={t('roles')}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('rolesNote')}</Typography>
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small" aria-label={t('roles')}>
              <TableHead>
                <TableRow><TableCell />{(d.actionGroups ?? []).map((g: any) => <TableCell key={g.group} align="center" colSpan={g.actions.length} sx={{ fontWeight: 600, borderBottom: 0 }}>{tg(g.group as any)}</TableCell>)}<TableCell /></TableRow>
                <TableRow><TableCell>{t('role')}</TableCell>{d.actions.map((a: string) => <TableCell key={a} align="center" sx={{ whiteSpace: 'nowrap' }}><Tooltip title={ta(`${a}Hint` as any)}><span>{ta(a as any)}</span></Tooltip></TableCell>)}<TableCell /></TableRow>
              </TableHead>
              <TableBody>
                {d.roles.map((r: Role) => (
                  <TableRow key={r.id} data-role={r.builtin ?? r.name}>
                    <TableCell sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{r.name}{r.builtin ? '' : ` · ${t('custom')}`}<Typography variant="caption" display="block" color="text.secondary">{t('assignedCount', { count: r.assigned })}</Typography></TableCell>
                    {d.actions.map((a: string) => {
                      // Locked by the organization's template, or not allowed in custom roles: shown, not changeable here.
                      const locked = r.locked?.includes(a) || (!r.builtin && a !== 'read' && !(d.customAllowed ?? d.actions).includes(a));
                      const box = <Checkbox size="small" checked={r.actions.includes(a)} disabled={a === 'read' || locked} inputProps={{ 'aria-label': `${r.name} · ${ta(a as any)}` }}
                        onChange={(e) => run(() => api.put(`/v1/repos/${id}/roles/${r.id}`, { actions: e.target.checked ? [...r.actions, a] : r.actions.filter((x) => x !== a) }))} />;
                      return (
                        <TableCell key={a} align="center" sx={{ whiteSpace: 'nowrap' }}>
                          {locked ? <Tooltip title={t('lockedByOrg')}><span>{box}<Lock sx={{ fontSize: 12, verticalAlign: 'middle', opacity: 0.6 }} /></span></Tooltip> : box}
                        </TableCell>
                      );
                    })}
                    <TableCell>{!r.builtin && <Button size="small" color="error" onClick={() => run(() => api.delete(`/v1/repos/${id}/roles/${r.id}`))}>{t('delete')}</Button>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 1.5 }}>
            <TextField size="small" label={t('newRole')} value={newRole} onChange={(e) => setNewRole(e.target.value)} inputProps={{ maxLength: 80, 'data-testid': 'new-role' }} />
            <GlassButton disabled={!newRole.trim()} onClick={() => run(async () => { await api.post(`/v1/repos/${id}/roles`, { name: newRole, actions: d.readLevel }); setNewRole(''); })}>{t('addRole')}</GlassButton>
          </Stack>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>{t('ceiling')}</Typography>
        </Section>
        <Section title={t('groups')}>
          {d.groups.map((g: Group) => (
            <Stack key={g.id} direction={{ xs: 'column', md: 'row' }} spacing={1} alignItems={{ md: 'center' }} sx={{ mb: 1.5 }} data-group={g.name}>
              <Typography sx={{ fontWeight: 600, minWidth: 140 }}>{g.name}</Typography>
              <FormControl size="small" sx={{ minWidth: 260 }} fullWidth={false}>
                <InputLabel id={`g-${g.id}`}>{t('members')}</InputLabel>
                <Select multiple labelId={`g-${g.id}`} label={t('members')} value={g.members} renderValue={(v) => `${(v as string[]).length} ${t('people')}`}
                  onChange={(e) => run(() => api.put(`/v1/repos/${id}/groups/${g.id}`, { members: e.target.value }))}>
                  {d.members.map((m: any) => <MenuItem key={m.id} value={m.id}><Checkbox size="small" checked={g.members.includes(m.id)} />{m.displayName}{m.login ? ` (@${m.login})` : ''}</MenuItem>)}
                </Select>
              </FormControl>
              <RolePicker kind="group" sid={g.id} label={g.name} />
              <Button size="small" color="error" onClick={() => run(() => api.delete(`/v1/repos/${id}/groups/${g.id}`))}>{t('delete')}</Button>
            </Stack>
          ))}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <TextField size="small" label={t('newGroup')} value={newGroup} onChange={(e) => setNewGroup(e.target.value)} inputProps={{ maxLength: 80 }} />
            <GlassButton disabled={!newGroup.trim()} onClick={() => run(async () => { await api.post(`/v1/repos/${id}/groups`, { name: newGroup, members: [] }); setNewGroup(''); })}>{t('addGroup')}</GlassButton>
          </Stack>
        </Section>
        <Section title={t('people')}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('peopleNote')}</Typography>
          {d.members.map((m: any) => (
            <Stack key={m.id} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} sx={{ mb: 1 }} data-member={m.login ?? m.id}>
              <Typography sx={{ minWidth: 220 }}>{m.displayName}{m.login ? ` (@${m.login})` : ''}</Typography>
              <RolePicker kind="user" sid={m.id} label={m.displayName} />
            </Stack>
          ))}
          <GlassButton data-testid="save-assignments" onClick={() => run(() => api.put(`/v1/repos/${id}/assignments`, { items: assignments }))}>{t('save')}</GlassButton>
        </Section>
      </>}
    </>
  );
}
