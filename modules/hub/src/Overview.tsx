import { Box, Typography } from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { ErrorState, GlassButton, LoadingState, PageHeader, RowItem, RunStatusChip, Section, StatusChip, formatTime, shortSha } from '@prq/ui';
import { useApi, useMe, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';

interface Overview {
  projects: number; openPulls: number; activeReviews: number; openHighFindings: number; waitingQuota: number;
  recentPulls: { id: string; number: number; title: string; updatedAt: string; repo: string }[];
  recentRuns: { id: string; prNumber?: number; status: string; versionLabel: string; createdAt: string; headSha: string }[];
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: 'error' | 'warn' }) {
  return (
    <Box sx={(t) => ({ border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, p: 1.5, bgcolor: 'background.paper', minWidth: 0 })}>
      <Typography variant="h2" component="p" sx={{ color: tone ? `${tone === 'warn' ? 'warning' : 'error'}.main` : 'primary.main' }}>{value}</Typography>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
    </Box>
  );
}

/** HUB-01 · / */
export function Overview() {
  const me = useMe();
  const t = useTranslations('hub.overview');
  const tz = useTz();
  const navigate = useNavigate();
  const data = useApi<Overview>(me.data?.orgId ? '/v1/overview' : null, { refetchInterval: 15_000 });
  if (me.data && !me.data.orgId)
    return <><PageHeader code="HUB-01" title={t('welcome')} subtitle={t('noOrg')} /></>;
  return (
    <>
      <PageHeader code="HUB-01" title={t('title')} subtitle={t('subtitle', { name: me.data?.displayName ?? '' })}
        actions={<><GlassButton component={RouterLink as any} to="/quality">{t('toReview')}</GlassButton><GlassButton component={RouterLink as any} to="/ask" arrow={false}>{t('ask')}</GlassButton></>} />
      {!me.data?.gitLinked && <ErrorState error={{ code: 'git_identity_required', message: t('linkGit') }} action={<GlassButton size="small" component={RouterLink as any} to="/account/github">{t('link')}</GlassButton>} />}
      {data.error && <ErrorState error={data.error} onRetry={() => data.refetch()} />}
      {data.isLoading ? <LoadingState /> : data.data && (
        <>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(5, 1fr)' }, gap: 1.5, mb: 2 }}>
            <Stat label={t('projects')} value={data.data.projects} />
            <Stat label={t('openPulls')} value={data.data.openPulls} />
            <Stat label={t('activeReviews')} value={data.data.activeReviews} />
            <Stat label={t('highFindings')} value={data.data.openHighFindings} tone="error" />
            <Stat label={t('waitingQuota')} value={data.data.waitingQuota} tone="warn" />
          </Box>
          <Section title={t('recentPulls')}>
            {data.data.recentPulls.length === 0 ? <Typography color="text.secondary">{t('noPulls')}</Typography> :
              data.data.recentPulls.map((p) => <RowItem key={p.id} onClick={() => navigate(`/quality/${p.id}`)} primary={`#${p.number} · ${p.title}`} secondary={t('updated', { repo: p.repo, time: formatTime(p.updatedAt, tz) })} trailing={<StatusChip tone="info" label={t('open')} />} />)}
          </Section>
          <Section title={t('recentRuns')} actions={<GlassButton size="small" component={RouterLink as any} to="/runs">{t('allRuns')}</GlassButton>}>
            {data.data.recentRuns.length === 0 ? <Typography color="text.secondary">{t('noRuns')}</Typography> :
              data.data.recentRuns.map((r) => <RowItem key={r.id} onClick={() => navigate(`/runs/${r.id}`)} primary={`${r.prNumber ? `#${r.prNumber} · ` : ''}${t('runVersion', { version: r.versionLabel })}`} secondary={t('runMeta', { sha: shortSha(r.headSha), time: formatTime(r.createdAt, tz) })} trailing={<RunStatusChip value={r.status} />} />)}
          </Section>
        </>
      )}
    </>
  );
}
