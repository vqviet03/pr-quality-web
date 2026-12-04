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
  /** Captures the agent took (it retries with adjusted steps while the image misses the point). */
  attempts?: number;
}

export function VisualEvidenceDetails({ visual, legacy = false }: { visual?: VisualEvidence | null; legacy?: boolean }) {
  const t = useTranslations('visualEvidence');
  if (!visual) return legacy ? <Typography variant="caption" color="text.secondary">{t('legacy')}</Typography> : null;
  const tone = visual.status === 'ready' ? 'success' : visual.status === 'issues' ? 'error' : 'warn';
  return <Stack spacing={0.5} sx={{ mt: 0.75, overflowWrap: 'anywhere', alignItems: 'flex-start' }}>
    <Stack direction="row" spacing={0.75} alignItems="center" useFlexGap flexWrap="wrap">
      <StatusChip tone={tone} label={t(visual.status)} />
      {(visual.attempts ?? 1) > 1 && <Typography variant="caption" color="text.secondary" data-testid="visual-attempts">{t('attempts', { count: visual.attempts! })}</Typography>}
    </Stack>
    <Typography variant="body2">{visual.caption}</Typography>
    {visual.purpose && <Typography variant="caption" color="text.secondary">{t('purpose', { purpose: visual.purpose })}</Typography>}
    {visual.route && <Typography variant="caption" color="text.secondary">{visual.route} · {visual.viewport.join('×')}</Typography>}
    {visual.issues.length > 0 && <Box component="ul" sx={{ pl: 2.25, mt: 0.25, mb: 0 }}>
      {visual.issues.map(issue => <Typography component="li" key={issue} variant="body2" color="error.main">{issue}</Typography>)}
    </Box>}
  </Stack>;
}
