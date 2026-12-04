import { Box, Chip, Link, Stack, Typography } from '@mui/material';
import { AiContent, CriterionChip, EmptyState, ErrorState, LoadingState, Section, StatusChip, shortSha } from '@prq/ui';
import { useApi } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { usePr } from './PrLayout';
import { useReviewBusy } from './busy';

/** REV-04 · /quality/:id/requirements — requirements, author claims and system evidence kept separate. */
export function RequirementsPage() {
  const { data: d } = usePr();
  const busy = useReviewBusy();
  const t = useTranslations('quality.requirements');
  const tp = useTranslations('quality.pr');
  const tc = useTranslations('common');
  const q = useApi<any>(`/v1/pulls/${d.pr.id}/requirements`);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  if (!q.data.run) return <EmptyState title={t('empty')} description={t('emptyBody')} />;
  const reqs = q.data.items.filter((i: any) => i.kind === 'requirement');
  const claims = q.data.items.filter((i: any) => i.kind === 'author_claim');
  const base = d.repo.webUrl;
  return (
    <>
      <Section title={t('title')} busy={busy} actions={<Chip size="small" label={tp('version', { sha: shortSha(q.data.run.headSha), version: q.data.descriptionVersion })} />}>
        <AiContent variant="body2" color="text.secondary" sx={{ mb: 1.5 }} text={q.data.summary} />
        {reqs.map((r: any) => (
          <Box key={r.id} data-code={r.code} sx={(t) => ({ border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, p: 1.5, mb: 1 })}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} justifyContent="space-between" alignItems={{ sm: 'center' }}>
              <Stack sx={{ minWidth: 0 }} direction="row" spacing={1}><Typography variant="subtitle1">{r.code}</Typography><AiContent variant="subtitle1" text={r.text} /></Stack>
              <Stack direction="row" spacing={0.5}>{r.reused && <StatusChip tone="info" label={t('reused')} />}<CriterionChip value={r.status} /></Stack>
            </Stack>
            {r.rationale && <AiContent variant="body2" color="text.secondary" sx={{ mt: 0.5 }} text={r.rationale} />}
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 0.5 }}>
              {r.evidence.map((e: any, i: number) => <Chip key={i} size="small" variant="outlined" label={`${e.type === 'ci' ? t('ci') : e.type === 'run' ? t('run') : t('source')} · ${e.name} · ${e.status} · ${e.versionLabel ?? ''}`} component={e.url ? 'a' : 'div'} href={e.url} clickable={Boolean(e.url)} />)}
              {r.sources.map((s: any, i: number) => <Link key={`s${i}`} href={`${base}/blob/${s.sha ?? q.data.run.headSha}/${s.path}#L${s.line}`} target="_blank" rel="noopener" sx={{ fontFamily: 'monospace', fontSize: 13 }}>{s.path}:{s.line}</Link>)}
              {r.evidence.length === 0 && r.status !== 'needs_clarification' && <Typography variant="caption" color="text.secondary">{t('noEvidence')}</Typography>}
            </Stack>
          </Box>
        ))}
      </Section>
      <Section title={t('claims')} actions={<StatusChip tone="neutral" label={t('notEvidence')} />}>
        {claims.length === 0 ? <Typography color="text.secondary">{tc('none')}</Typography> : claims.map((c: any) => <AiContent key={c.id} sx={{ mb: 0.5 }} text={c.text} />)}
      </Section>
      {q.data.testGuide && <Section title={t('testGuide')}><AiContent text={q.data.testGuide} /></Section>}
      {q.data.plan?.length > 0 && (
        <Section title={t('plan')}>
          {q.data.plan.map((p: any) => <Stack key={p.code} direction="row" spacing={1} sx={{ mb: 0.5 }}><Typography variant="body2">{p.code}</Typography>{p.scenarioIds.length > 0 ? <Typography variant="body2">{t('planned', { count: p.scenarioIds.length })}</Typography> : <AiContent variant="body2" text={p.note} />}</Stack>)}
        </Section>
      )}
    </>
  );
}
