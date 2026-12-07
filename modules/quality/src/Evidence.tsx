import { Box, Button, Stack, Typography } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { AiContent, CriterionChip, ErrorState, EvidenceResult, ExternalLink, LoadingState, RowItem, RunStatusChip, Section, StatusChip, VisualEvidenceDetails, formatTime, shortSha } from '@prq/ui';
import { api, useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { usePr } from './PrLayout';
import { useReviewBusy } from './busy';
import { ArtifactGrid } from './FindingDetail';

/** REV-07 · /quality/:id/evidence — per criterion and per run; shows what is missing. */
export function EvidencePage() {
  const { data: pr, base } = usePr();
  const busy = useReviewBusy();
  const tz = useTz();
  const navigate = useNavigate();
  const t = useTranslations('quality.evidence');
  const tv = useTranslations('visualEvidence');
  const q = useApi<any>(`/v1/pulls/${pr.pr.id}/evidence`);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data;
  return (
    <>
      <Section title={t('screens')} busy={busy}>
        {(d.screens ?? []).length === 0 ? <Typography variant="body2" color="text.secondary">{t('noScreens')}</Typography> : d.screens.map((sc: any, index: number) => (
          <EvidenceResult key={index} name={sc.name} status={sc.status} checksStatus={sc.checksStatus} visual={sc.visual} steps={sc.steps}
            images={sc.images.map((image: any) => ({ ...image, url: image.url ? api.url(image.url) : undefined }))} />
        ))}
      </Section>
      <Section title={t('byCriterion')}>
        {d.criteria.map((c: any) => (
          <RowItem key={c.code} primary={`${c.code} · ${c.text}`} secondary={c.missing ? <AiContent variant="body2" text={t('missing', { reason: c.missing })} /> : c.evidence.map((e: any) => `${e.type === 'ci' ? t('ci') : t('run')} ${e.name} (${e.versionLabel})`).join(' · ') || t('fromSource')} trailing={<CriterionChip value={c.status} />} />
        ))}
      </Section>
      <Section title={t('ciOn', { sha: shortSha(d.headSha) })}>
        {d.ci.length === 0 && <Typography color="text.secondary">{t('noChecks')}</Typography>}
        {d.ci.map((c: any, i: number) => <RowItem key={i} primary={c.name} secondary={c.summary} trailing={<><RunStatusChip value={c.conclusion === 'success' ? 'Passed' : c.conclusion ? 'Failed' : 'Running'} />{c.detailsUrl && <ExternalLink href={c.detailsUrl}>CI</ExternalLink>}</>} />)}
      </Section>
      {d.runs.map((r: any) => (
        <Section key={r.run.id} title={t('runTitle', { version: r.run.versionLabel })} actions={<Stack direction="row" spacing={0.5}>{r.stale && <StatusChip tone="neutral" label={t('oldVersion')} />}<RunStatusChip value={r.run.status} /><Button size="small" onClick={() => navigate(`/runs/${r.run.id}`)}>{t('details')}</Button></Stack>}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{formatTime(r.run.createdAt, tz)} · {r.run.triggeredBy}</Typography>
          {r.run.results.map((result: any) => (
            <EvidenceResult key={result.scenarioId} {...result} images={r.artifacts
              .filter((artifact: any) => artifact.kind === 'screenshot' && result.evidenceIds?.includes(artifact.id))
              .map((image: any) => ({ ...image, url: image.url ? api.url(image.url) : undefined }))} />
          ))}
          {r.artifacts.some((a: any) => a.kind !== 'screenshot') && <Box component="details">
            <Typography component="summary" sx={{ cursor: 'pointer' }}>{tv('diagnosticFiles')}</Typography>
            <ArtifactGrid artifacts={r.artifacts.filter((a: any) => a.kind !== 'screenshot')} base={base} />
          </Box>}
        </Section>
      ))}
    </>
  );
}

/** REV-08 · /quality/:id/evidence/:artifact — image viewer; signed link is reissued on each open. */
export function ArtifactViewer() {
  const { artifact } = useParams();
  const navigate = useNavigate();
  const tz = useTz();
  const t = useTranslations('quality.evidence');
  const tc = useTranslations('common');
  const q = useApi<any>(`/v1/artifacts/${artifact}`);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const a = q.data;
  return (
    <Section title={a.name} actions={<Button onClick={() => navigate(-1)}>{tc('back')}</Button>}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('meta', { version: a.versionLabel, sha: shortSha(a.commitSha), time: formatTime(a.createdAt, tz), expires: formatTime(a.expiresAt, tz) })}</Typography>
      {a.kind === 'screenshot' && <VisualEvidenceDetails visual={a.visual} legacy />}
      {a.expired ? <StatusChip tone="neutral" label={t('expired')} /> : a.kind === 'screenshot'
        ? <Box component="img" src={api.url(a.url)} alt={a.name} sx={(t) => ({ maxWidth: '100%', border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, display: 'block' })} />
        : <ExternalLink href={api.url(a.url)}>{t('download', { name: a.name })}</ExternalLink>}
    </Section>
  );
}
