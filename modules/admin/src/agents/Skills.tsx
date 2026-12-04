import {
  Alert, Autocomplete, Box, Button, Chip, Dialog, DialogContent, DialogTitle, FormControl, FormControlLabel, InputLabel, MenuItem, Select, Stack, Switch, TextField, Typography,
} from '@mui/material';
import { useState } from 'react';
import { ErrorState, GlassButton, LoadingState, PageHeader, Section, StatusChip, formatTime } from '@prq/ui';
import { useTranslations } from '@prq/i18n';
import { api, useApi, useTz, type ApiError } from '@prq/api';

export type Skill = {
  id: string; name: string; kind: string; description?: string | null; currentVersion: number; mandatory: boolean; builtin?: string | null;
  updatedAt: string; content: string; authorName?: string | null; versions: number; roles: string[];
};
type Can = { create: boolean; edit: boolean; delete: boolean; attach: boolean; restore: boolean; mandatory?: boolean };
type Version = { version: number; content: string; note?: string | null; authorName?: string | null; createdAt: string };

const EMPTY = { name: '', kind: 'criteria', description: '', content: '', note: '', roles: [] as string[] };

/**
 * A list of skills with create, edit (every edit a new version), history and restore. Used for the organization's skills and,
 * with another base URL, for one project's skills.
 */
export function SkillList({ base, skills, kinds, roles, can, refetch, mandatoryToggle }: {
  base: string; skills: Skill[]; kinds: string[]; roles: string[]; can: Can; refetch: () => Promise<unknown>; mandatoryToggle?: boolean;
}) {
  const t = useTranslations('admin.skills');
  const tr = useTranslations('admin.providers.role');
  const tz = useTz();
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<(typeof EMPTY & { id?: string }) | null>(null);
  const [history, setHistory] = useState<Skill | null>(null);
  const run = async (f: () => Promise<unknown>) => { setError(null); setBusy(true); try { await f(); await refetch(); return true; } catch (e) { setError(e as ApiError); return false; } finally { setBusy(false); } };
  const roleName = (r: string) => (tr.has(r as any) ? tr(r as any) : r);

  return (
    <>
      {error && <ErrorState error={error} />}
      {can.create && !editing && <Box sx={{ mb: 1.5 }}><GlassButton onClick={() => setEditing({ ...EMPTY })} data-testid="new-skill">{t('create')}</GlassButton></Box>}
      {editing && (
        <Box sx={(th) => ({ border: `1px solid ${th.palette.divider}`, borderRadius: 1, p: 1.5, mb: 2 })} data-testid="skill-editor">
          <Stack spacing={1.5}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <TextField size="small" label={t('name')} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} inputProps={{ maxLength: 80 }} sx={{ minWidth: 220 }} />
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel id="skill-kind">{t('kind')}</InputLabel>
                <Select labelId="skill-kind" label={t('kind')} value={editing.kind} onChange={(e) => setEditing({ ...editing, kind: String(e.target.value) })}>
                  {kinds.map((k) => <MenuItem key={k} value={k}>{t(`kinds.${k}` as any)}</MenuItem>)}
                </Select>
              </FormControl>
              <TextField size="small" label={t('description')} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} sx={{ flex: 1 }} inputProps={{ maxLength: 500 }} />
            </Stack>
            <TextField multiline minRows={6} maxRows={20} label={t('content')} value={editing.content} onChange={(e) => setEditing({ ...editing, content: e.target.value })}
              helperText={t('contentHelp')} inputProps={{ maxLength: 20000, style: { fontFamily: 'monospace', fontSize: 13 } }} />
            {!editing.id && can.attach && (
              <Autocomplete multiple size="small" options={roles} value={editing.roles} getOptionLabel={roleName} onChange={(_, v) => setEditing({ ...editing, roles: v })}
                renderInput={(p) => <TextField {...p} label={t('agents')} />} />
            )}
            {editing.id && <TextField size="small" label={t('note')} value={editing.note} onChange={(e) => setEditing({ ...editing, note: e.target.value })} inputProps={{ maxLength: 300 }} helperText={t('noteHelp')} />}
            <Stack direction="row" spacing={1}>
              <GlassButton disabled={busy || !editing.name.trim() || !editing.content.trim()} onClick={async () => {
                const body = { name: editing.name, kind: editing.kind, description: editing.description, content: editing.content, note: editing.note, roles: editing.roles };
                if (await run(() => (editing.id ? api.put(`${base}/${editing.id}`, body) : api.post(base, body)))) setEditing(null);
              }}>{t('save')}</GlassButton>
              <Button onClick={() => setEditing(null)}>{t('cancel')}</Button>
            </Stack>
          </Stack>
        </Box>
      )}
      {skills.length === 0 && <Typography color="text.secondary">{t('empty')}</Typography>}
      <Stack spacing={1}>
        {skills.map((s) => (
          <Box key={s.id} sx={(th) => ({ border: `1px solid ${th.palette.divider}`, borderRadius: 1, p: 1.5 })} data-skill={s.name}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} sx={{ mb: 0.5 }}>
              <Typography fontWeight={600}>{s.name}</Typography>
              <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap">
                <StatusChip tone="info" label={t(`kinds.${s.kind}` as any)} />
                <StatusChip tone="neutral" label={`v${s.currentVersion}`} />
                {s.builtin && <StatusChip tone="neutral" label={t('builtin')} />}
                {s.mandatory && <StatusChip tone="warn" label={t('mandatory')} />}
              </Stack>
            </Stack>
            {s.description && <Typography variant="body2" color="text.secondary">{s.description}</Typography>}
            <Box component="pre" sx={{ whiteSpace: 'pre-wrap', fontSize: 13, bgcolor: 'action.hover', p: 1, borderRadius: 1, maxHeight: 160, overflow: 'auto', my: 1 }}>{s.content}</Box>
            <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap" sx={{ mb: 0.5 }}>
              {s.roles.length === 0 ? <Typography variant="caption" color="text.secondary">{t('unattached')}</Typography> : s.roles.map((r) => <Chip key={r} size="small" label={roleName(r)} />)}
            </Stack>
            <Typography variant="caption" color="text.secondary" display="block">{t('updated', { time: formatTime(s.updatedAt, tz), author: s.authorName ?? t('app') })}</Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 1 }} useFlexGap flexWrap="wrap" alignItems="center">
              {can.edit && <Button size="small" onClick={() => setEditing({ id: s.id, name: s.name, kind: s.kind, description: s.description ?? '', content: s.content, note: '', roles: s.roles })}>{t('edit')}</Button>}
              <Button size="small" onClick={() => setHistory(s)}>{t('history', { count: s.versions })}</Button>
              {can.delete && !s.builtin && <Button size="small" color="error" disabled={busy} onClick={() => run(() => api.delete(`${base}/${s.id}`))}>{t('delete')}</Button>}
              {mandatoryToggle && (
                <FormControlLabel disabled={!can.mandatory || busy} control={<Switch size="small" checked={s.mandatory} onChange={(e) => run(() => api.put(`${base}/${s.id}/mandatory`, { mandatory: e.target.checked }))} />}
                  label={<Typography variant="body2">{t('mandatoryToggle')}</Typography>} />
              )}
            </Stack>
          </Box>
        ))}
      </Stack>
      {history && <History base={base} skill={history} canRestore={can.restore} onClose={() => setHistory(null)} onRestored={refetch} />}
    </>
  );
}

function History({ base, skill, canRestore, onClose, onRestored }: { base: string; skill: Skill; canRestore: boolean; onClose: () => void; onRestored: () => Promise<unknown> }) {
  const t = useTranslations('admin.skills');
  const tz = useTz();
  const q = useApi<{ currentVersion: number; versions: Version[] }>(`${base}/${skill.id}/versions`);
  const [error, setError] = useState<ApiError | null>(null);
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md" aria-labelledby="skill-history">
      <DialogTitle id="skill-history">{t('historyTitle', { name: skill.name })}</DialogTitle>
      <DialogContent>
        {error && <ErrorState error={error} />}
        {q.isLoading ? <LoadingState /> : q.error ? <ErrorState error={q.error} /> : (
          <Stack spacing={1.5}>
            {q.data!.versions.map((v) => (
              <Box key={v.version} sx={(th) => ({ border: `1px solid ${th.palette.divider}`, borderRadius: 1, p: 1.5 })} data-version={v.version}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography fontWeight={600}>v{v.version}</Typography>
                  {v.version === q.data!.currentVersion && <StatusChip tone="success" label={t('current')} />}
                  <Typography variant="caption" color="text.secondary">{formatTime(v.createdAt, tz)} · {v.authorName ?? t('app')}</Typography>
                </Stack>
                {v.note && <Typography variant="body2" color="text.secondary">{v.note}</Typography>}
                <Box component="pre" sx={{ whiteSpace: 'pre-wrap', fontSize: 13, bgcolor: 'action.hover', p: 1, borderRadius: 1, maxHeight: 200, overflow: 'auto', my: 1 }}>{v.content}</Box>
                {canRestore && v.version !== q.data!.currentVersion && (
                  <Button size="small" onClick={async () => {
                    setError(null);
                    try { await api.post(`${base}/${skill.id}/restore`, { version: v.version }); await q.refetch(); await onRestored(); } catch (e) { setError(e as ApiError); }
                  }}>{t('restore')}</Button>
                )}
              </Box>
            ))}
          </Stack>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** ADM-12 · /admin/skills — the organization's skills: criteria, behaviour, persona and knowledge the agents follow. */
export function SkillsPage() {
  const t = useTranslations('admin.skills');
  const q = useApi<{ skills: Skill[]; kinds: string[]; roles: string[]; can: Can & { mandatory: boolean } }>('/v1/admin/skills');
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data!;
  return (
    <>
      <PageHeader code="ADM-12" title={t('title')} subtitle={t('subtitle')} />
      <Alert severity="info" sx={{ mb: 2, borderRadius: 1 }}>{t('note')}</Alert>
      <Section title={t('listTitle')}>
        <SkillList base="/v1/admin/skills" skills={d.skills} kinds={d.kinds} roles={d.roles} can={d.can} refetch={q.refetch} mandatoryToggle />
      </Section>
    </>
  );
}
