import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Link, Stack, Typography } from '@mui/material';
import CheckCircle from '@mui/icons-material/CheckCircle';
import Cancel from '@mui/icons-material/Cancel';
import HelpOutline from '@mui/icons-material/HelpOutline';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { Link as RouterLink } from 'react-router-dom';
import { AiContent, CriterionChip, Section, StatusChip } from '@prq/ui';
import { useApi } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { usePr } from './PrLayout';

type Mark = 'passed' | 'failed' | 'unknown';
// `why` is the short reason the summary line gives when the row fails or is open.
type Row = { key: string; label: string; mark: Mark; body: string; why?: string; chip?: string; to?: string };

const ACTIVE = ['Queued', 'Reading', 'Reviewing', 'WaitingCi', 'Verifying', 'WaitingQuota', 'Publishing'];

function Icon({ mark }: { mark: Mark }) {
  if (mark === 'passed') return <CheckCircle color="success" fontSize="small" />;
  if (mark === 'failed') return <Cancel color="error" fontSize="small" />;
  return <HelpOutline color="warning" fontSize="small" />;
}

/**
 * What the PR is graded on and where it stands: one row per criterion with a tick, a cross or a question mark and the reason,
 * so a "does not pass" always says which criterion it comes from. A review that did not finish is said plainly to be an error
 * of the run, not a verdict on the code.
 */
export function Verdict() {
  const { data: d } = usePr();
  const t = useTranslations('quality.verdict');
  const latest = d.latestRun;
  const run = d.shownRun;
  const q = useApi<any>(`/v1/pulls/${d.pr.id}/requirements`);
  if (!latest) return null;

  const rows: Row[] = [];
  const failedRun = latest.status === 'Failed';
  const running = ACTIVE.includes(latest.status);
  rows.push({
    key: 'run', label: t('reviewDone'),
    mark: failedRun ? 'failed' : running ? 'unknown' : 'passed',
    why: failedRun ? t('why.runFailed') : running ? t('why.running') : undefined,
    body: failedRun ? (latest.statusDetail ? t('reviewFailedBody', { detail: latest.statusDetail }) : t('systemShort', { code: latest.errorCode })) : running ? t('reviewRunning') : t('reviewDoneOk'),
  });
  const reqs: any[] = (q.data?.items ?? []).filter((i: any) => i.kind === 'requirement');
  for (const r of reqs) {
    rows.push({
      key: r.id, label: t('requirement', { code: r.code, text: r.text }), chip: r.status, to: 'requirements',
      mark: r.status === 'passed' ? 'passed' : r.status === 'failed' ? 'failed' : 'unknown',
      body: r.rationale || t('noReason'),
      why: r.status === 'failed' ? t('why.requirementFailed', { code: r.code }) : t('why.requirementUnknown', { code: r.code }),
    });
  }
  const critical = d.findings?.critical ?? 0;
  const high = d.findings?.high ?? 0;
  if (run) {
    rows.push({ key: 'severe', label: t('severe'), to: 'findings', mark: critical + high > 0 ? 'failed' : 'passed', why: t('why.severe', { count: critical + high, critical, high }), body: critical + high > 0 ? t('severeFail', { critical, high }) : t('severeOk') });
    rows.push({ key: 'security', label: t('security'), mark: run.security ? 'passed' : 'unknown', why: t('why.security'), body: run.security ? t('securityOk') : t('securityMissing') });
  }

  // A run that did not finish says nothing about the code: it leaves the verdict open, it does not make the PR fail.
  const failed = rows.filter((r) => r.mark === 'failed' && r.key !== 'run');
  const unknown = rows.filter((r) => r.mark === 'unknown' || (r.key === 'run' && r.mark === 'failed'));
  const name = (r: Row) => r.why ?? r.label;
  const overall: Mark = failed.length > 0 ? 'failed' : unknown.length > 0 ? 'unknown' : 'passed';

  return (
    <Section title={t('title')}>
      {failedRun && (
        <Alert severity="warning" sx={{ mb: 1.5, borderRadius: 1 }} data-testid="review-failed">
          <Typography fontWeight={600}>{t('reviewFailedTitle')}</Typography>
          <Typography variant="body2" sx={{ mt: 0.5 }} data-testid="error-code">{t('systemCode', { code: latest.errorCode })}</Typography>
          {latest.statusDetail && <Typography variant="body2" sx={{ mt: 0.5, wordBreak: 'break-word' }}>{t('reviewFailedBody', { detail: latest.statusDetail })}</Typography>}
          <Typography variant="body2" sx={{ mt: 0.5 }}>{t('reviewFailedSaved')}</Typography>
        </Alert>
      )}
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }} data-verdict={overall}>
        <Icon mark={overall} />
        <Typography variant="h3" component="p">{overall === 'passed' ? t('pass') : overall === 'failed' ? t('fail') : t('unknown')}</Typography>
      </Stack>
      <Typography variant="body2" sx={{ mb: 0.5 }}>
        {overall === 'passed' ? t('passBody') : overall === 'failed' ? t('failBody', { items: failed.map(name).join('; ') }) : t('unknownBody', { items: unknown.map(name).join('; ') })}
      </Typography>
      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>{t('how')}</Typography>
      {reqs.length === 0 && !q.isLoading && <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('noRequirements')}</Typography>}
      <Box>
        {rows.map((r) => (
          <Accordion key={r.key} disableGutters defaultExpanded={r.mark === 'failed'} data-criterion={r.key} data-mark={r.mark}
            sx={(th) => ({ border: `1px solid ${th.palette.divider}`, borderRadius: 1, mb: 0.75, '&:before': { display: 'none' }, bgcolor: 'transparent', boxShadow: 'none' })}>
            <AccordionSummary expandIcon={<ExpandMore />}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0, width: '100%' }}>
                <Icon mark={r.mark} />
                <AiContent variant="body2" sx={{ flex: 1, minWidth: 0 }} text={r.label} />
                {r.chip ? <CriterionChip value={r.chip} /> : <StatusChip tone={r.mark === 'passed' ? 'success' : r.mark === 'failed' ? 'error' : 'warn'} label={t(`item.${r.mark}`)} />}
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ pt: 0 }}>
              <AiContent variant="body2" color="text.secondary" text={r.body} />
              {r.to && <Link component={RouterLink} to={r.to} variant="body2">{r.to === 'findings' ? t('openFindings') : t('openRequirements')}</Link>}
            </AccordionDetails>
          </Accordion>
        ))}
      </Box>
    </Section>
  );
}
