import { Alert, Box, Button, Checkbox, Chip, FormControlLabel, IconButton, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography } from '@mui/material';
import Lock from '@mui/icons-material/Lock';
import LockOpen from '@mui/icons-material/LockOpen';
import { useEffect, useState } from 'react';
import { ErrorState, GlassButton, LoadingState, PageHeader, Section, StatusChip } from '@prq/ui';
import { useTranslations } from '@prq/i18n';
import { api, useApi, type ApiError } from '@prq/api';

type Perm = { key: string; group: string; reserved: boolean };
type Role = { key: string; name: string | null; description?: string | null; builtin: boolean; members: number; locked: boolean; mine: boolean; permissions: string[] };
type RolesData = { catalog: Perm[]; roles: Role[]; mine: string[]; can: { create: boolean; edit: boolean; delete: boolean; assign: boolean } };

/** ADM-02 · /admin/roles — the permission catalog by group, the organization's roles, and the owner's repository role templates. */
export function RolesPage() {
  const t = useTranslations('admin.roles');
  const q = useApi<RolesData>('/v1/admin/roles');
  const [selected, setSelected] = useState<string>('admin');
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState({ name: '', description: '' });
  const [rename, setRename] = useState('');
  const role = q.data?.roles.find((r) => r.key === selected);
  useEffect(() => { setRename(role?.name ?? ''); }, [role?.key, role?.name]);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data!;
  const mine = new Set(d.mine);
  const run = async (f: () => Promise<unknown>) => { setError(null); setBusy(true); try { await f(); await q.refetch(); } catch (e) { setError(e as ApiError); } finally { setBusy(false); } };
  const roleName = (r: Role) => r.name ?? t(`builtin.${r.key}` as any);
  const permLabel = (k: string) => { const key = `perm.${k.replace(/\./g, '_')}` as any; return t.has(key) ? t(key) : k; };
  const groups = [...new Set(d.catalog.map((p) => p.group))];
  // Why a box cannot be changed, if it cannot.
  const lockReason = (r: Role, p: Perm): string | null =>
    p.reserved ? t('reservedHint') : r.locked ? t('ownerLocked') : r.mine ? t('selfLocked') : !d.can.edit ? t('noEdit') : !mine.has(p.key) ? t('notMine') : null;
  const toggle = (r: Role, p: string, on: boolean) =>
    run(() => api.put(`/v1/admin/roles/${r.key}`, { permissions: on ? [...r.permissions, p] : r.permissions.filter((x) => x !== p) }));

  return (
    <>
      <PageHeader code="ADM-02" title={t('title')} subtitle={t('subtitle')} />
      {error && <ErrorState error={error} />}
      <Section title={t('rolesTitle')}>
        <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ mb: 1.5 }} role="tablist" aria-label={t('rolesTitle')}>
          {d.roles.map((r) => (
            <Chip key={r.key} role="tab" aria-selected={r.key === selected} data-testid={`role-${r.key}`} color={r.key === selected ? 'primary' : 'default'} variant={r.key === selected ? 'filled' : 'outlined'}
              icon={r.locked ? <Lock fontSize="small" /> : undefined} label={`${roleName(r)} · ${r.members}`} onClick={() => setSelected(r.key)} />
          ))}
        </Stack>
        {d.can.create && (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 2 }}>
            <TextField size="small" label={t('newName')} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} inputProps={{ maxLength: 80, 'data-testid': 'new-org-role' }} />
            <TextField size="small" label={t('description')} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} sx={{ flex: 1 }} />
            <GlassButton disabled={!draft.name.trim() || busy} onClick={() => run(async () => { const r = await api.post<{ key: string }>('/v1/admin/roles', { ...draft, permissions: [] }); setDraft({ name: '', description: '' }); setSelected(r.key); })}>{t('create')}</GlassButton>
          </Stack>
        )}
        {role && (
          <Box data-testid="role-editor">
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} sx={{ mb: 1 }}>
              {role.builtin ? <Typography variant="h3" component="h2">{roleName(role)}</Typography> : (
                <>
                  <TextField size="small" label={t('name')} value={rename} disabled={!d.can.edit || role.mine} onChange={(e) => setRename(e.target.value)} inputProps={{ maxLength: 80 }} />
                  <Button size="small" disabled={!rename.trim() || rename === role.name || busy} onClick={() => run(() => api.put(`/v1/admin/roles/${role.key}`, { name: rename }))}>{t('rename')}</Button>
                  {d.can.delete && <Button size="small" color="error" disabled={busy || role.mine} onClick={() => run(async () => { await api.delete(`/v1/admin/roles/${role.key}`); setSelected('admin'); })}>{t('delete')}</Button>}
                </>
              )}
              {role.locked && <StatusChip tone="info" label={t('ownerBadge')} />}
              {role.mine && <StatusChip tone="neutral" label={t('mineBadge')} />}
            </Stack>
            {role.description && <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{role.description}</Typography>}
            {role.locked && <Alert severity="info" sx={{ mb: 1.5, borderRadius: 1 }}>{t('ownerNote')}</Alert>}
            <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
              {groups.map((g) => (
                <Box key={g} component="fieldset" sx={(th) => ({ border: `1px solid ${th.palette.divider}`, borderRadius: 1, m: 0, px: 1.5, pb: 1 })} data-group={g}>
                  <Typography component="legend" variant="subtitle2" sx={{ px: 0.5 }}>{t(`group.${g}` as any)}</Typography>
                  {d.catalog.filter((p) => p.group === g).map((p) => {
                    const reason = lockReason(role, p);
                    const box = (
                      <FormControlLabel sx={{ display: 'flex', mr: 0 }} disabled={!!reason || busy}
                        control={<Checkbox size="small" checked={role.permissions.includes(p.key)} onChange={(e) => toggle(role, p.key, e.target.checked)} inputProps={{ 'data-perm': p.key } as any} />}
                        label={<Box><Typography variant="body2">{permLabel(p.key)}{p.reserved && <Lock sx={{ fontSize: 14, ml: 0.5, verticalAlign: 'middle' }} />}</Typography><Typography variant="caption" color="text.secondary">{p.key}</Typography></Box>} />
                    );
                    return reason ? <Tooltip key={p.key} title={reason} placement="top-start"><span>{box}</span></Tooltip> : <Box key={p.key}>{box}</Box>;
                  })}
                </Box>
              ))}
            </Box>
          </Box>
        )}
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1.5 }}>{t('rules')}</Typography>
      </Section>
      <ProjectRoleTemplates />
    </>
  );
}

type Template = { builtin: string; name: string; actions: string[]; locked: string[] };

/** The owner's templates of repository roles: new repositories start from them, locked actions bind every repository. */
function ProjectRoleTemplates() {
  const t = useTranslations('admin.roles.project');
  const ta = useTranslations('projects.access.action');
  const tg = useTranslations('projects.access.group');
  const q = useApi<{ actionGroups: { group: string; actions: string[] }[]; canEdit: boolean; templates: Template[] }>('/v1/admin/project-roles');
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return null;
  const d = q.data!;
  const save = (tp: Template, next: Partial<Template>) => {
    setError(null); setBusy(true);
    api.put(`/v1/admin/project-roles/${tp.builtin}`, { actions: next.actions ?? tp.actions, locked: next.locked ?? tp.locked })
      .then(() => q.refetch()).catch((e) => setError(e as ApiError)).finally(() => setBusy(false));
  };
  return (
    <Section title={t('title')}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('note')}</Typography>
      {!d.canEdit && <Alert severity="info" sx={{ mb: 1, borderRadius: 1 }}>{t('ownerOnly')}</Alert>}
      {error && <ErrorState error={error} />}
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small" aria-label={t('title')} data-testid="project-role-templates">
          <TableHead><TableRow><TableCell>{t('action')}</TableCell>{d.templates.map((tp) => <TableCell key={tp.builtin} align="center" sx={{ whiteSpace: 'nowrap' }}>{t(`builtin.${tp.builtin}` as any)}</TableCell>)}</TableRow></TableHead>
          <TableBody>
            {d.actionGroups.map((g) => [
              <TableRow key={`g-${g.group}`}><TableCell colSpan={d.templates.length + 1} sx={{ fontWeight: 600, bgcolor: 'action.hover' }}>{tg(g.group as any)}</TableCell></TableRow>,
              ...g.actions.map((a) => (
                <TableRow key={a}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{ta(a as any)}</TableCell>
                  {d.templates.map((tp) => {
                    const on = tp.actions.includes(a); const locked = tp.locked.includes(a);
                    return (
                      <TableCell key={tp.builtin} align="center" sx={{ whiteSpace: 'nowrap' }}>
                        <Checkbox size="small" checked={on} disabled={!d.canEdit || busy || a === 'read'} inputProps={{ 'aria-label': `${tp.name} · ${ta(a as any)}` }}
                          onChange={(e) => save(tp, { actions: e.target.checked ? [...tp.actions, a] : tp.actions.filter((x) => x !== a) })} />
                        {tp.builtin !== 'custom' && (
                          <Tooltip title={locked ? t('locked') : t('unlocked')}>
                            <span><IconButton size="small" disabled={!d.canEdit || busy} aria-label={`${locked ? t('unlock') : t('lock')} · ${tp.name} · ${ta(a as any)}`} aria-pressed={locked}
                              onClick={() => save(tp, { locked: locked ? tp.locked.filter((x) => x !== a) : [...tp.locked, a] })}>
                              {locked ? <Lock fontSize="small" color="primary" /> : <LockOpen fontSize="small" sx={{ opacity: 0.35 }} />}
                            </IconButton></span>
                          </Tooltip>
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              )),
            ])}
          </TableBody>
        </Table>
      </Box>
    </Section>
  );
}
