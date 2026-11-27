import { Alert, FormControl, InputLabel, MenuItem, Select, Stack } from '@mui/material';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ErrorState, GlassButton, PageHeader, Section } from '@prq/ui';
import { useAction, useApi } from '@prq/api';
import { useTranslations } from '@prq/i18n';

/** REV-02 · /quality/new — manual trigger (subject to the repo's "manual" trigger and permissions). */
export function NewReview() {
  const projects = useApi<any[]>('/v1/projects');
  const [repo, setRepo] = useState('');
  const [pr, setPr] = useState('');
  const pulls = useApi<any>(repo ? `/v1/pulls?repoId=${repo}&state=open&pageSize=100` : null);
  const sync = useAction('post', `/v1/projects/${repo}/sync`, ['/v1/pulls']);
  const trigger = useAction<any, any>('post', `/v1/pulls/${pr}/review`, ['/v1/pulls']);
  const navigate = useNavigate();
  const t = useTranslations('quality.newReview');
  const tc = useTranslations('common');
  return (
    <>
      <PageHeader code="REV-02" title={t('title')} subtitle={t('subtitle')} />
      <Section title={t('pull')}>
        <Stack spacing={1.5}>
          <FormControl size="small" fullWidth><InputLabel id="nr-repo">{tc('repository')}</InputLabel>
            <Select labelId="nr-repo" label={tc('repository')} value={repo} onChange={(e) => { setRepo(e.target.value); setPr(''); }}>{(projects.data ?? []).map((p) => <MenuItem key={p.repo.id} value={p.repo.id} disabled={!p.repo.actions.includes('trigger')}>{p.repo.fullName}{!p.repo.actions.includes('trigger') ? t('noTrigger') : ''}</MenuItem>)}</Select></FormControl>
          <FormControl size="small" fullWidth disabled={!repo}><InputLabel id="nr-pr">{t('pull')}</InputLabel>
            <Select labelId="nr-pr" label={t('pull')} value={pr} onChange={(e) => setPr(e.target.value)}>{(pulls.data?.items ?? []).map((p: any) => <MenuItem key={p.id} value={p.id}>#{p.number} · {p.title}</MenuItem>)}</Select></FormControl>
          {repo && pulls.data?.items.length === 0 && <Alert severity="info" action={<GlassButton size="small" onClick={() => sync.mutate({})}>{t('sync')}</GlassButton>}>{t('noPulls')}</Alert>}
          <Stack direction="row"><GlassButton disabled={!pr || trigger.isPending} onClick={() => trigger.mutate({}, { onSuccess: () => navigate(`/quality/${pr}/history`) })}>{t('run')}</GlassButton></Stack>
          {trigger.data && <Alert severity={trigger.data.outcome === 'queued' ? 'success' : 'info'}>{t(trigger.data.outcome === 'queued' ? 'queued' : 'skipped', { reason: trigger.data.reason })}</Alert>}
          {trigger.error && <ErrorState error={trigger.error} />}
        </Stack>
      </Section>
    </>
  );
}
