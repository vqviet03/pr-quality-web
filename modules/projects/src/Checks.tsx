import { Alert, Button, FormControl, FormControlLabel, InputLabel, MenuItem, Select, Stack, Switch, TextField } from '@mui/material';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ErrorState, GlassButton, LoadingState, PageHeader, Section } from '@prq/ui';
import { useAction, useApi } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { RepoTabs } from './common';

interface S { id?: string; name: string; kind: string; command?: string | null; config: string; criteriaTags: string[]; required: boolean; enabled: boolean }

/** GIT-05 · /projects/:id/settings/checks — scenarios the Verification Planner may choose. */
export function ChecksPage() {
  const { id } = useParams();
  const t = useTranslations('projects.checks');
  const tc = useTranslations('common');
  const detail = useApi<any>(`/v1/projects/${id}`);
  const save = useAction<any[]>('put', `/v1/projects/${id}/checks`, [`/v1/projects/${id}`]);
  const [items, setItems] = useState<S[]>([]);
  const [invalid, setInvalid] = useState<string | null>(null);
  useEffect(() => { if (detail.data) setItems(detail.data.scenarios.map((s: any) => ({ ...s, config: '{}' }))); }, [detail.data]);
  if (detail.isLoading) return <LoadingState />;
  if (detail.error) return <ErrorState error={detail.error} />;
  const canConfigure = detail.data.repo.actions.includes('configure');
  const update = (i: number, patch: Partial<S>) => setItems(items.map((t, k) => (k === i ? { ...t, ...patch } : t)));
  const submit = () => {
    try {
      const body = items.map((s) => ({ id: s.id, name: s.name, kind: s.kind, command: s.command || null, config: JSON.parse(s.config || '{}'), criteriaTags: s.criteriaTags, required: s.required, enabled: s.enabled }));
      setInvalid(null); save.mutate(body);
    } catch { setInvalid(t('invalidJson')); }
  };
  return (
    <>
      <PageHeader code="GIT-05" title={t('title')} subtitle={t('subtitle')} />
      <RepoTabs id={id!} canConfigure={canConfigure} />
      {!canConfigure && <ErrorState error={{ code: 'action_denied', message: tc('needsAdmin') }} />}
      {items.map((s, i) => (
        <Section key={s.id ?? i} title={s.name} actions={canConfigure ? <Button color="error" onClick={() => setItems(items.filter((_, k) => k !== i))}>{tc('delete')}</Button> : undefined}>
          <Stack spacing={1.5}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField label={tc('name')} value={s.name} disabled={!canConfigure} onChange={(e) => update(i, { name: e.target.value })} />
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel id={`k${i}`}>{tc('kind')}</InputLabel>
                <Select labelId={`k${i}`} label={tc('kind')} value={s.kind} disabled={!canConfigure} onChange={(e) => update(i, { kind: e.target.value })}>
                  <MenuItem value="build">Build</MenuItem><MenuItem value="test">Test</MenuItem><MenuItem value="playwright">Playwright</MenuItem><MenuItem value="http">HTTP</MenuItem>
                </Select>
              </FormControl>
            </Stack>
            {(s.kind === 'build' || s.kind === 'test') && <TextField label={t('command')} value={s.command ?? ''} disabled={!canConfigure} onChange={(e) => update(i, { command: e.target.value })} helperText={s.command === null && !canConfigure ? t('commandHidden') : undefined} />}
            {canConfigure && (s.kind === 'playwright' || s.kind === 'http') && <TextField label={t('config')} multiline minRows={2} value={s.config} onChange={(e) => update(i, { config: e.target.value })} />}
            <TextField label={t('tags')} value={s.criteriaTags.join(', ')} disabled={!canConfigure} onChange={(e) => update(i, { criteriaTags: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} />
            <Stack direction="row" spacing={2}>
              <FormControlLabel control={<Switch checked={s.required} disabled={!canConfigure} onChange={(e) => update(i, { required: e.target.checked })} />} label={t('required')} />
              <FormControlLabel control={<Switch checked={s.enabled} disabled={!canConfigure} onChange={(e) => update(i, { enabled: e.target.checked })} />} label={tc('enabled')} />
            </Stack>
          </Stack>
        </Section>
      ))}
      {canConfigure && (
        <Stack direction="row" spacing={1}>
          <Button onClick={() => setItems([...items, { name: t('newName'), kind: 'playwright', config: '{"route":"/","viewport":[1280,800],"steps":[]}', criteriaTags: [], required: false, enabled: true }])}>{t('add')}</Button>
          <GlassButton onClick={submit} disabled={save.isPending}>{t('save')}</GlassButton>
        </Stack>
      )}
      {invalid && <Alert severity="error" sx={{ mt: 2, borderRadius: 1 }}>{invalid}</Alert>}
      {save.isSuccess && <Alert severity="success" sx={{ mt: 2, borderRadius: 1 }}>{t('saved')}</Alert>}
      {save.error && <ErrorState error={save.error} />}
    </>
  );
}
