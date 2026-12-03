import { Alert, Button, Chip, FormControl, FormControlLabel, InputLabel, MenuItem, Select, Stack, Switch, Typography } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { ErrorState, ExternalLink, GlassButton, KeyValue, LoadingState, PageHeader, RowItem, RunStatusChip, Section, StatusChip, formatTime, shortSha } from '@prq/ui';
import { useAction, useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { accessTone, RepoTabs, type RepoDto } from './common';
import { RunboxTrial } from './RunboxTrial';
import { RunboxEnvSection } from './RunboxEnv';

/** GIT-03 · /projects/:id — repo overview, PRs, review history, CI and visible configuration. */
export function ProjectDetail() {
  const { id } = useParams();
  const tz = useTz();
  const t = useTranslations('projects.detail');
  const tc = useTranslations('common');
  const navigate = useNavigate();
  const detail = useApi<any>(`/v1/projects/${id}`);
  const ci = useApi<any>(`/v1/projects/${id}/ci`);
  const runs = useApi<any>(`/v1/projects/${id}/trigger-runs`);
  const pulls = useApi<any>(`/v1/pulls?repoId=${id}&pageSize=5`);
  const sync = useAction<any, any>('post', `/v1/projects/${id}/sync`, ['/v1/pulls', `/v1/projects/${id}`]);
  const webhook = useAction<any, any>('post', `/v1/projects/${id}/webhook`, [`/v1/projects/${id}`]);
  const settings = useAction<any>('patch', `/v1/projects/${id}`, [`/v1/projects/${id}`]);
  if (detail.isLoading) return <LoadingState />;
  if (detail.error) return <><PageHeader code="GIT-03" title={t('title')} /><ErrorState error={detail.error} /></>;
  const d = detail.data; const repo: RepoDto = d.repo;
  const canConfigure = repo.actions.includes('configure');
  return (
    <>
      <PageHeader code="GIT-03" title={repo.fullName} subtitle={t('subtitle', { server: repo.server.name, branch: repo.defaultBranch })}
        meta={<Stack direction="row" spacing={1} useFlexGap flexWrap="wrap"><StatusChip tone={accessTone[repo.access]} label={tc(`access.${repo.access}` as any)} /><StatusChip tone={repo.webhookInstalled ? 'success' : 'warn'} label={repo.webhookInstalled ? t('webhookOk') : t('webhookMissing')} />{d.codeIndex && <StatusChip data-testid="code-index" tone={d.codeIndex.status === 'Ready' ? 'success' : d.codeIndex.status === 'Failed' ? 'error' : 'info'} label={d.codeIndex.status === 'Ready' ? t('codeIndexReady', { files: d.codeIndex.files, sha: shortSha(d.codeIndex.commitSha) }) : d.codeIndex.status === 'Failed' ? t('codeIndexFailed') : t('codeIndexRunning')} title={t('codeIndexHint')} />}</Stack>}
        actions={<>{d.runboxTrial && repo.actions.includes('runbox') && <RunboxTrial repoId={id!} canConfigure={canConfigure} />}<GlassButton data-testid="sync-pulls" onClick={() => sync.mutate({})} disabled={sync.isPending}>{sync.isPending ? t('syncing') : t('sync')}</GlassButton>
          {repo.actions.includes('configure') && <GlassButton arrow={false} data-testid="webhook-resync" disabled={webhook.isPending} onClick={() => webhook.mutate({})} title={t('webhookResyncHint')}>{t('webhookResync')}</GlassButton>}
          <GlassButton arrow={false} data-testid="scan-repo" onClick={() => navigate(`/quality/scans/${id}`)}>{t('scan')}</GlassButton><ExternalLink href={repo.webUrl}>{tc('openOnGit')}</ExternalLink></>} />
      <RepoTabs id={id!} canConfigure={canConfigure} />
      {sync.data && <Alert severity="success" sx={{ mb: 2 }} data-testid="sync-result" onClose={() => sync.reset()}>{t('syncResult', { total: sync.data.synced, open: sync.data.open, created: sync.data.created, changed: sync.data.changed, time: formatTime(sync.data.lastSyncAt, tz) })}</Alert>}
      {sync.error && <ErrorState error={sync.error} />}
      {webhook.data && <Alert severity="success" sx={{ mb: 2 }} onClose={() => webhook.reset()}>{t(webhook.data.outcome === 'created' ? 'webhookCreated' : 'webhookUpdated')}</Alert>}
      {webhook.error && <ErrorState error={webhook.error} />}
      <Section title={t('pulls', { count: d.openPulls })} actions={<Button onClick={() => navigate(`/quality?repo=${id}`)}>{tc('seeAll')}</Button>}>
        {pulls.data?.items.length === 0 && <Typography color="text.secondary">{t('noPulls')}</Typography>}
        {pulls.data?.items.map((p: any) => (
          <RowItem key={p.id} onClick={() => navigate(`/quality/${p.id}`)} primary={`#${p.number} · ${p.title}`} secondary={t('pullRow', { author: p.author.login, head: p.headBranch, base: p.baseBranch, time: formatTime(p.updatedAt, tz) })}
            trailing={p.review ? <RunStatusChip value={p.review.stale ? 'Stale' : p.review.status} /> : <StatusChip tone="neutral" label={t('notReviewed')} />} />
        ))}
      </Section>
      <Section title={t('ci')} actions={<Chip size="small" label={`${ci.data?.branch ?? ''} @ ${shortSha(ci.data?.sha)}`} />}>
        {ci.data?.checks.length === 0 && <Typography color="text.secondary">{t('noChecks')}</Typography>}
        {ci.data?.checks.map((c: any, i: number) => <RowItem key={i} primary={c.name} secondary={c.summary} trailing={<RunStatusChip value={c.conclusion === 'success' ? 'Passed' : c.conclusion === 'failure' ? 'Failed' : 'Running'} />} />)}
      </Section>
      <Section title={t('triggerHistory')}>
        {runs.data?.items.length === 0 && <Typography color="text.secondary">{t('noEvents')}</Typography>}
        {runs.data?.items.map((r: any) => (
          <RowItem key={r.id} onClick={r.prId ? () => navigate(`/quality/${r.prId}/history`) : undefined} primary={`${r.event} · #${r.prNumber ?? '—'} · ${r.actor}`} secondary={`${formatTime(r.createdAt, tz)} · ${r.reason ?? ''}`} trailing={<RunStatusChip value={r.outcome} />} />
        ))}
      </Section>
      <Section title={t('visibleConfig')}>
        <KeyValue items={[
          [t('postToGit'), t.has(`policy.${repo.postPolicy}` as any) ? t(`policy.${repo.postPolicy}` as any) : repo.postPolicy],
          [t('triggers'), d.triggers.map((t: any) => `${t.name} (${t.events.join(', ')})`).join('; ') || '—'],
          [t('scenarios'), d.scenarios.map((s: any) => `${s.name}${s.required ? t('required') : ''}`).join('; ') || '—'],
          [t('runboxTools'), (d.runtime?.tools ?? []).join(', ') || t('notConfigured')],
        ]} />
        {canConfigure && (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 2 }} alignItems={{ sm: 'center' }}>
            <FormControl size="small" sx={{ minWidth: 240 }}>
              <InputLabel id="post">{t('postPolicy')}</InputLabel>
              <Select labelId="post" label={t('postPolicy')} value={repo.postPolicy} onChange={(e) => settings.mutate({ postPolicy: e.target.value })}>
                {(['review', 'check', 'comment', 'none'] as const).map((v) => <MenuItem key={v} value={v}>{t(`policy.${v}`)}</MenuItem>)}
              </Select>
            </FormControl>
            <FormControlLabel control={<Switch checked={repo.inlineComments} onChange={(e) => settings.mutate({ inlineComments: e.target.checked })} />} label={t('inline')} />
            <FormControlLabel control={<Switch checked={repo.enabled} onChange={(e) => settings.mutate({ enabled: e.target.checked })} />} label={t('autoReview')} />
          </Stack>
        )}
        {settings.error && <ErrorState error={settings.error} />}
      </Section>
      <RunboxEnvSection repoId={id!} canConfigure={canConfigure} />
    </>
  );
}
