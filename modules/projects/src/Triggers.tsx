import { Alert, Box, Button, FormControlLabel, Stack, Switch, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ErrorState, GlassButton, LoadingState, PageHeader, Section } from '@prq/ui';
import { useAction, useApi } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { RepoTabs } from './common';

interface T { name: string; enabled: boolean; cancelOnNewCommit: boolean; events: string[]; branches: string[]; paths: string[]; labels: string[] }
const EVENTS = ['opened', 'synchronize', 'edited', 'labeled', 'manual'] as const;
const split = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

/** GIT-04 · /projects/:id/settings/triggers */
export function TriggersPage() {
  const { id } = useParams();
  const tr = useTranslations('projects.triggers');
  const tc = useTranslations('common');
  const detail = useApi<any>(`/v1/projects/${id}`);
  const save = useAction<T[]>('put', `/v1/projects/${id}/triggers`, [`/v1/projects/${id}`]);
  const [items, setItems] = useState<T[]>([]);
  useEffect(() => { if (detail.data) setItems(detail.data.triggers); }, [detail.data]);
  if (detail.isLoading) return <LoadingState />;
  if (detail.error) return <ErrorState error={detail.error} />;
  const canConfigure = detail.data.repo.actions.includes('configure');
  const update = (i: number, patch: Partial<T>) => setItems(items.map((t, k) => (k === i ? { ...t, ...patch } : t)));
  return (
    <>
      <PageHeader code="GIT-04" title={tr('title')} subtitle={tr('subtitle', { repo: detail.data.repo.fullName })} />
      <RepoTabs id={id!} canConfigure={canConfigure} />
      {!canConfigure && <ErrorState error={{ code: 'action_denied', message: tc('needsAdmin') }} />}
      {items.map((t, i) => (
        <Section key={i} title={t.name || `Trigger ${i + 1}`} actions={canConfigure ? <Button color="error" onClick={() => setItems(items.filter((_, k) => k !== i))}>{tc('delete')}</Button> : undefined}>
          <Stack spacing={1.5}>
            <TextField label={tc('name')} value={t.name} disabled={!canConfigure} onChange={(e) => update(i, { name: e.target.value })} />
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>{tr('events')}</Typography>
              <ToggleButtonGroup size="small" value={t.events} onChange={(_, v) => update(i, { events: v })} disabled={!canConfigure} sx={{ flexWrap: 'wrap' }} aria-label={tr('eventsLabel')}>
                {EVENTS.map((v) => <ToggleButton key={v} value={v}>{tr(`event.${v}`)}</ToggleButton>)}
              </ToggleButtonGroup>
            </Box>
            <TextField label={tr('branches')} value={t.branches.join(', ')} disabled={!canConfigure} onChange={(e) => update(i, { branches: split(e.target.value) })} />
            <TextField label={tr('paths')} value={t.paths.join(', ')} disabled={!canConfigure} onChange={(e) => update(i, { paths: split(e.target.value) })} />
            <TextField label={tr('labels')} value={t.labels.join(', ')} disabled={!canConfigure} onChange={(e) => update(i, { labels: split(e.target.value) })} />
            <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap">
              <FormControlLabel control={<Switch checked={t.enabled} disabled={!canConfigure} onChange={(e) => update(i, { enabled: e.target.checked })} />} label={tc('enabled')} />
              <FormControlLabel control={<Switch checked={t.cancelOnNewCommit} disabled={!canConfigure} onChange={(e) => update(i, { cancelOnNewCommit: e.target.checked })} />} label={tr('cancelOld')} />
            </Stack>
          </Stack>
        </Section>
      ))}
      {canConfigure && (
        <Stack direction="row" spacing={1}>
          <Button onClick={() => setItems([...items, { name: tr('newName'), enabled: true, cancelOnNewCommit: true, events: ['opened', 'synchronize'], branches: ['*'], paths: [], labels: [] }])}>{tr('add')}</Button>
          <GlassButton onClick={() => save.mutate(items)} disabled={save.isPending}>{tr('save')}</GlassButton>
        </Stack>
      )}
      {save.isSuccess && <Alert severity="success" sx={{ mt: 2, borderRadius: 1 }}>{tr('saved')}</Alert>}
      {save.error && <ErrorState error={save.error} />}
    </>
  );
}
