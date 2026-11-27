import { Typography } from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { EmptyState, ErrorState, GlassButton, LoadingState, PageHeader, RowItem, Section, StatusChip, formatTime } from '@prq/ui';
import { useApi, useHas, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { accessTone, type RepoDto } from './common';

/** GIT-01 · /projects */
export function ProjectList() {
  const list = useApi<{ repo: RepoDto; openPulls: number; lastActivityAt?: string }[]>('/v1/projects');
  const canConnect = useHas('project.connect');
  const tz = useTz();
  const t = useTranslations('projects.list');
  const tc = useTranslations('common');
  const navigate = useNavigate();
  return (
    <>
      <PageHeader code="GIT-01" title={t('title')} subtitle={t('subtitle')}
        actions={canConnect ? <GlassButton component={RouterLink as any} to="/projects/connect">{t('connect')}</GlassButton> : undefined} />
      {list.error && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.isLoading ? <LoadingState /> : list.data?.length === 0 ? (
        <EmptyState title={t('emptyTitle')} description={t('emptyBody')} />
      ) : (
        <Section title={tc('results')}>
          {list.data?.map(({ repo, openPulls, lastActivityAt }) => (
            <RowItem key={repo.id} onClick={() => navigate(`/projects/${repo.id}`)} primary={repo.fullName}
              secondary={t('row', { server: repo.server.name, branch: repo.defaultBranch, count: openPulls, time: formatTime(lastActivityAt, tz) })}
              trailing={<StatusChip tone={accessTone[repo.access]} label={tc(`access.${repo.access}` as any)} />} />
          ))}
          <Typography variant="caption" color="text.secondary">{t('revokedNote')}</Typography>
        </Section>
      )}
    </>
  );
}
