import type { ReactNode } from 'react';
import { Box, Link, Stack, Typography } from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { AiContent, AgentTrace, SecurityCoverage, CriterionChip, ExternalLink, GlassButton, KeyValue, RunStatusChip, reviewStatus, Section, SeverityChip, StatusChip, formatTime, shortSha } from '@prq/ui';
import { useAction, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { usePr } from './PrLayout';
import { useReviewBusy } from './busy';
import { Verdict } from './Verdict';

/** REV-03 · /quality/:id (+ ACL-01 read-only / ACL-02 operate). */
export function PrOverview() {
  const { data: d, refetch } = usePr();
  const tz = useTz();
  const navigate = useNavigate();
  const t = useTranslations('quality.overview');
  const trigger = useAction<any, any>('post', `/v1/pulls/${d.pr.id}/review`, ['/v1/pulls']);
  const canTrigger = d.access.actions.includes('trigger');
  const run = d.shownRun;
  const busy = useReviewBusy();
  const latest = d.latestRun;
  const phase = latest?.status;
  const pending = phase === 'Reading' ? 'pr_reader' : phase === 'Verifying' ? 'runner' :
    ['Queued', 'Reviewing'].includes(phase) ? 'reviewer' : undefined;
  return (
    <Box data-screen={d.access.state === 'operate' ? 'ACL-02' : 'ACL-01'}>
      <AgentTrace subject={latest ? `review_run:${latest.id}` : null} pendingRole={pending} pendingMessage={latest?.statusDetail} />
      <Verdict />
      <Section>
        <Typography variant="subtitle1">{t('author', { name: d.pr.author.name ?? d.pr.author.login, login: d.pr.author.login, state: d.pr.state === 'open' ? t('stateOpen') : d.pr.state === 'merged' ? t('stateMerged') : t('stateClosed') })}</Typography>
        <Typography variant="body2" color="text.secondary">{t('times', { created: formatTime(d.pr.createdAt, tz), updated: formatTime(d.pr.updatedAt, tz) })}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{d.pr.headBranch} → {d.pr.baseBranch} · {shortSha(d.pr.headSha)} · {d.repo.server.name}</Typography>
        <Stack spacing={0.5}>
          <ExternalLink href={d.links.pull}>{t('openPull', { number: d.pr.number })}</ExternalLink>
          <ExternalLink href={d.links.review}>{t('openReview')}</ExternalLink>
          {d.topFinding && <ExternalLink href={d.links.topFindingComment}>{t('openComment', { code: d.topFinding.code })}</ExternalLink>}
        </Stack>
      </Section>
      <Section>
        <Stack spacing={0.75}>
          <Link component={RouterLink} to="requirements" sx={{ fontWeight: 600 }}>{t('requirements')}</Link>
          <Link component={RouterLink} to="findings" sx={{ fontWeight: 600 }}>{t('findings', { count: Object.values(d.findings).reduce((a, b) => a + b, 0) })}</Link>
          <Link component={RouterLink} to="evidence" sx={{ fontWeight: 600 }}>{t('evidence')}</Link>
        </Stack>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 1.5 }}>
          {d.access.actions.includes('run_tests') ? <GlassButton onClick={() => navigate(`/runs/new?pr=${d.pr.id}`)}>{t('verify')}</GlassButton> : <StatusChip tone="neutral" label={t('verifyDenied')} />}
          {canTrigger && <GlassButton arrow={false} disabled={trigger.isPending} onClick={() => trigger.mutate({}, { onSuccess: refetch })}>{t('rereview')}</GlassButton>}
        </Stack>
        {trigger.data && <Typography variant="body2" sx={{ mt: 1 }}>{t('triggerResult', { outcome: trigger.data.outcome === 'queued' ? t('queued') : t('skipped'), reason: trigger.data.reason })}</Typography>}
      </Section>
      {d.topFinding && (
        <Section>
          <Typography variant="h3" component="h2">PR Quality · <SeverityChip value={d.topFinding.severity} /> · {d.topFinding.code}</Typography>
          <Typography sx={{ my: 0.75 }}>{d.topFinding.title}. {d.topFinding.stale ? t('topStale') : t('topFresh')}</Typography>
          <Link component={RouterLink} to={`findings/${d.topFinding.id}`} sx={{ fontWeight: 600 }}>{t('openFinding', { code: d.topFinding.code })}</Link>
          <Typography variant="body2" color="text.secondary">{t('location', { file: d.topFinding.filePath ?? '—', line: d.topFinding.line ?? '—', sha: shortSha(d.topFinding.commitSha) })}</Typography>
        </Section>
      )}
      <Section title={t('shownRun')} busy={busy}>
        {run ? (
          <KeyValue items={[
            [t('status'), <RunStatusChip key="s" value={reviewStatus(run.status, run.stale)} />],
            [t('used'), t('usedValue', { sha: shortSha(run.headSha), version: run.descVersion })],
            [t('trigger'), `${run.trigger} · ${run.actor} · ${formatTime(run.createdAt, tz)}`],
            [t('summary'), run.summary ? <AiContent text={run.summary} /> : '—'],
            ...(run.verificationDetail ? [[t('verification'), <AiContent text={run.verificationDetail} />] as [string, ReactNode]] : []),
            [t('diffCoverageLabel'), run.diffFilesTotal == null || run.diffFilesLoaded == null
              ? t('diffCoverageUnknown')
              : t(run.diffFilesLoaded < run.diffFilesTotal ? 'diffCoveragePartial' : 'diffCoverage', { loaded: run.diffFilesLoaded, total: run.diffFilesTotal })],
            [t('criteria'), <Stack key="c" direction="row" spacing={0.5} useFlexGap flexWrap="wrap">{Object.entries(d.criteria).map(([k, v]) => <Stack key={k} direction="row" alignItems="center" spacing={0.25}><CriterionChip value={k} /><span>×{v}</span></Stack>)}</Stack>],
            [t('posted'), run.publishedUrl ? (run.publishFellBack ? t('postedFallback') : t('postedInline')) : t('notPosted')],
          ]} />
        ) : <Typography color="text.secondary">{t('noReview')}</Typography>}
      </Section>
      {run && <SecurityCoverage report={run.security} checklist={run.securityChecklist} />}
    </Box>
  );
}
