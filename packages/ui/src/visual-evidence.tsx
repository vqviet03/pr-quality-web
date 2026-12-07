import type { ReactNode } from 'react';
import { Box, Stack, Typography } from '@mui/material';
import { useTranslations } from '@prq/i18n';
import { StatusChip } from './chips';

export interface VisualEvidence {
  status: 'ready' | 'issues' | 'unusable' | 'unverified';
  caption: string;
  route: string;
  viewport: number[];
  purpose: string;
  issues: string[];
  observations?: { location: string; description: string; severity: 'low' | 'medium' | 'high'; certainty: 'confirmed' | 'suspected' }[];
  /** Captures the agent took (it retries with adjusted steps while the image misses the point). */
  attempts?: number;
  /** Regions the AI could not read clearly; they were not judged. */
  unreadable?: string[] | null;
  /** Problems measured on the rendered page without AI. */
  signals?: { kind: string; message: string; element?: string | null; text?: string | null }[] | null;
}

export function VisualEvidenceDetails({ visual, legacy = false }: { visual?: VisualEvidence | null; legacy?: boolean }) {
  const t = useTranslations('visualEvidence');
  const severity = useTranslations('status.severity');
  if (!visual) return legacy ? <Typography variant="caption" color="text.secondary">{t('legacy')}</Typography> : null;
  const tone = visual.status === 'ready' ? 'success' : 'warn';
  return <Stack spacing={0.5} sx={{ mt: 0.75, overflowWrap: 'anywhere', alignItems: 'flex-start' }}>
    <Stack direction="row" spacing={0.75} alignItems="center" useFlexGap flexWrap="wrap">
      <StatusChip tone={tone} label={t(visual.status)} />
      {(visual.attempts ?? 1) > 1 && <Typography variant="caption" color="text.secondary" data-testid="visual-attempts">{t('attempts', { count: visual.attempts! })}</Typography>}
    </Stack>
    <Typography variant="body2">{visual.caption}</Typography>
    {visual.purpose && <Typography variant="caption" color="text.secondary">{t('purpose', { purpose: visual.purpose })}</Typography>}
    {visual.route && <Typography variant="caption" color="text.secondary">{visual.route} · {visual.viewport.join('×')}</Typography>}
    {visual.observations?.map((observation, index) => <Box key={index} sx={{ borderLeft: 2, borderColor: 'divider', pl: 1 }}>
      <Stack direction="row" alignItems="center" spacing={0.5} useFlexGap flexWrap="wrap">
        <Typography variant="subtitle2">{observation.location}</Typography>
        <StatusChip tone={observation.certainty === 'suspected' ? 'warn' : 'neutral'} label={t(observation.certainty)} />
        <StatusChip tone={observation.certainty === 'confirmed' && observation.severity === 'high' ? 'error' : 'neutral'}
          label={severity(observation.severity)} />
      </Stack>
      <Typography variant="body2">{observation.description}</Typography>
    </Box>)}
    {visual.unreadable?.length ? <Box data-testid="visual-unreadable"><Typography variant="subtitle2">{t('unreadable')}</Typography>
      <Box component="ul" sx={{ pl: 2.25, mt: 0.25, mb: 0 }}>{visual.unreadable.map(u => <Typography component="li" key={u} variant="body2">{u}</Typography>)}</Box></Box> : null}
    {visual.signals?.length ? <Box data-testid="visual-signals"><Typography variant="subtitle2">{t('signals')}</Typography>
      <Box component="ol" sx={{ pl: 2.5, mt: 0.25, mb: 0 }}>{visual.signals.map((s, i) => <Typography component="li" key={i} variant="body2">
        <StatusChip size="small" tone={['page_overflow_x', 'broken_image', 'offscreen', 'clipped_text'].includes(s.kind) ? 'error' : 'warn'} label={t(`signal.${s.kind}` as any)} /> {s.message}{s.text ? ` · “${s.text}”` : ''}
      </Typography>)}</Box></Box> : null}
    {!visual.observations?.length && visual.issues.length > 0 && <Box component="ul" sx={{ pl: 2.25, mt: 0.25, mb: 0 }}>
      {visual.issues.map(issue => <Typography component="li" key={issue} variant="body2" color="text.secondary">{issue}</Typography>)}
    </Box>}
  </Stack>;
}

export interface EvidenceImage {
  id: string;
  name: string;
  url?: string;
}

interface EvidenceStep {
  name: string;
  status: string;
  error?: string;
}

export function EvidenceResult({ name, status, checksStatus, visual, steps = [], images = [], children }: {
  name: string;
  status: string;
  checksStatus?: string | null;
  visual?: VisualEvidence | null;
  steps?: EvidenceStep[] | null;
  images?: EvidenceImage[];
  children?: ReactNode;
}) {
  const t = useTranslations('visualEvidence');
  const checks = steps ?? [];
  const problems = checks.filter(step => step.status !== 'passed');
  const linked = images.filter(image => image.url);
  return <Box component="article" sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1.5, mb: 1.5, overflowWrap: 'anywhere' }}>
    <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
      <Typography variant="subtitle1">{name}</Typography>
      <StatusChip tone={status === 'passed' ? 'success' : status === 'failed' ? 'error' : 'warn'}
        label={t(status === 'passed' ? 'passed' : status === 'failed' ? 'failed' : 'inconclusive')} />
      {checksStatus === 'passed' && status === 'error' &&
        <StatusChip tone="success" label={t('checksPassed')} />}
      {children}
    </Stack>
    {problems.map((step, index) => <Typography key={index} variant="body2" sx={{ mt: 0.5 }}>
      <strong>{step.name}</strong>{step.error && <> · {step.error}</>}
    </Typography>)}
    {status !== 'passed' && problems.length === 0 && !visual &&
      <Typography variant="body2" color="text.secondary">{t('noReason')}</Typography>}
    <VisualEvidenceDetails visual={visual} />
    {linked.map(image => <Box component="a" key={image.id} href={image.url} target="_blank" rel="noreferrer"
      sx={{ display: 'block', width: 'fit-content', maxWidth: '100%', mt: 1, color: 'text.primary' }}>
      <Box component="img" loading="lazy" src={image.url} alt={visual?.caption || image.name}
        sx={{ display: 'block', maxWidth: '100%', maxHeight: 420, border: 1, borderColor: 'divider', borderRadius: 1 }} />
      <Typography variant="caption">{t('openImage')}</Typography>
    </Box>)}
    {(visual || images.length > 0) && linked.length === 0 &&
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{t('noImage')}</Typography>}
    {checks.some(step => step.status === 'passed') && <Box component="details" sx={{ mt: 1 }}>
      <Typography component="summary" variant="body2" sx={{ cursor: 'pointer' }}>{t('passedSteps')}</Typography>
      {checks.filter(step => step.status === 'passed').map((step, index) =>
        <Typography key={index} variant="body2" color="text.secondary">{step.name}</Typography>)}
    </Box>}
  </Box>;
}

/** An evidence file shown inline: images (screenshots, the annotated page) and the scenario video. */
export function ArtifactMedia({ kind, src, name, onClick }: { kind: string; src: string; name: string; onClick?: () => void }) {
  if (kind === 'video') return <Box component="video" src={src} controls preload="metadata" sx={{ width: '100%', borderRadius: 1, display: 'block' }} aria-label={name} />;
  if (kind === 'screenshot' || kind === 'annotated' || kind === 'frame')
    return <Box component="img" src={src} alt={name} loading="lazy" onClick={onClick} sx={{ width: '100%', borderRadius: 1, cursor: onClick ? 'zoom-in' : undefined, display: 'block' }} />;
  return null;
}
