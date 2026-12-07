import { Alert, Box, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { Link } from '@mui/material';
import { ArtifactMedia, EmptyState, ErrorState, GlassButton, KeyValue, LoadingState, RunStatusChip, Section, StatusChip, VisualEvidenceDetails, shortSha } from '@prq/ui';
import { api, useAction, useApi } from '@prq/api';
import { useTranslations } from '@prq/i18n';

interface Repair { attempt: number; error: string; cause: string; reason: string; change?: string | null; expectationChange?: string | null; rejected?: string | null; outcome?: string | null; before?: string | null; after?: string | null }
interface TestCase {
  scenarioId: string; runId: string; versionLabel: string; headSha: string; runStatus: string; name: string; kind: string; code: string;
  reason?: string | null; expected?: string | null; route?: string | null; command?: string | null; viewport?: number[] | null; mocks?: Record<string, string> | null;
  steps?: { action: string; selector?: string; value?: string; text?: string; name?: string }[] | null;
  status: string; actual?: string | null; results?: { name: string; status: string; error?: string | null }[] | null; visual?: any;
  reproduced?: number[] | null; baseline?: { status: string; sha: string; failure?: string | null; detail: string } | null; repairs?: Repair[] | null;
  files: { id: string; kind: string; name: string; expired: boolean; url?: string | null }[];
}

/** Tab "Test case" of a finding: how to make the problem appear, what should happen, what happened, how sure we are, and the evidence. */
export function TestCasesTab({ findingId, canRun }: { findingId: string; canRun: boolean }) {
  const t = useTranslations('quality.testCases');
  const q = useApi<{ items: TestCase[] }>(`/v1/findings/${findingId}/testcases`);
  const rerun = useAction<string, any>('post', (scenarioId) => `/v1/findings/${findingId}/testcases/${scenarioId}/rerun`, [`/v1/findings/${findingId}`]);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const items = q.data?.items ?? [];
  if (items.length === 0) return <EmptyState title={t('none')} description={t('noneBody')} />;
  return (
    <Box data-testid="testcases">
      {rerun.data && <Alert severity="info" sx={{ mb: 2, borderRadius: 1 }} onClose={() => rerun.reset()}>{t('rerunQueued')}</Alert>}
      {rerun.error && <ErrorState error={rerun.error} />}
      {items.map((c) => (
        <Section key={`${c.runId}-${c.scenarioId}`} title={c.name}
          actions={<Stack direction="row" spacing={0.75} alignItems="center" useFlexGap flexWrap="wrap">
            <RunStatusChip value={c.status === 'passed' ? 'Passed' : c.status === 'failed' ? 'Failed' : c.status === 'error' ? 'Error' : c.runStatus} />
            {canRun && <GlassButton size="small" arrow={false} disabled={rerun.isPending} data-testid="testcase-rerun" onClick={() => rerun.mutate(c.scenarioId)}>{t('rerun')}</GlassButton>}
          </Stack>}>
          <KeyValue items={[
            [t('why'), c.reason ?? t('noReason')],
            [t('where'), [c.route ?? c.command, c.viewport ? c.viewport.join('×') : null, c.mocks && Object.keys(c.mocks).length ? t('mockData', { list: Object.entries(c.mocks).map(([k, v]) => `${k}=${v}`).join(', ') }) : null].filter(Boolean).join(' · ') || '—'],
            [t('expected'), c.expected ?? '—'],
            [t('actual'), c.actual ?? '—'],
            [t('version'), `${c.versionLabel} · ${shortSha(c.headSha)}`],
            [t('confidence'), <Stack key="conf" spacing={0.25}>
              {c.reproduced && <Typography variant="body2">{t('reproduced', { failed: c.reproduced[0], total: c.reproduced[1] })}</Typography>}
              {c.baseline && <Typography variant="body2" data-testid="testcase-baseline">
                <StatusChip size="small" tone={c.baseline.status === 'passes' ? 'error' : c.baseline.status === 'fails_same' ? 'warn' : 'neutral'} label={t(`baseline.${c.baseline.status}` as any)} /> {c.baseline.detail}
              </Typography>}
              {!c.reproduced && !c.baseline && <Typography variant="body2" color="text.secondary">—</Typography>}
            </Stack>],
          ]} />
          {c.steps && c.steps.length > 0 && (
            <Box sx={{ mt: 1.5 }}>
              <Typography variant="subtitle2" sx={{ mb: 0.5 }}>{t('steps')}</Typography>
              <Box component="ol" sx={{ m: 0, pl: 3 }}>
                {c.steps.map((s, i) => {
                  const r = c.results?.find((x) => x.name === (s.name ?? `${s.action} ${s.selector ?? ''}`.trim()));
                  return <Box component="li" key={i} sx={{ mb: 0.5, overflowWrap: 'anywhere' }}>
                    <Typography variant="body2" component="span">{s.name ?? s.action}</Typography>
                    <Typography variant="caption" color="text.secondary" component="span"> · {s.action}{s.selector ? ` ${s.selector}` : ''}{s.value ? ` = “${s.value}”` : ''}{s.text ? ` · “${s.text}”` : ''}</Typography>
                    {r && <> <RunStatusChip value={r.status === 'passed' ? 'Passed' : r.status === 'failed' ? 'Failed' : 'Error'} />{r.error && <Typography variant="caption" color="error" display="block">{r.error}</Typography>}</>}
                  </Box>;
                })}
              </Box>
            </Box>
          )}
          {c.repairs && c.repairs.length > 0 && (
            <Box sx={{ mt: 1.5 }} data-testid="testcase-repairs">
              <Typography variant="subtitle2" sx={{ mb: 0.5 }}>{t('repairs', { count: c.repairs.length })}</Typography>
              {c.repairs.map((r) => (
                <Box key={r.attempt} sx={{ borderLeft: 2, borderColor: 'divider', pl: 1, mb: 1, overflowWrap: 'anywhere' }}>
                  <Stack direction="row" spacing={0.75} alignItems="center" useFlexGap flexWrap="wrap">
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('attempt', { n: r.attempt })}</Typography>
                    <StatusChip size="small" tone={r.cause === 'product' ? 'error' : r.cause === 'test' ? 'info' : 'warn'} label={t(`cause.${r.cause}` as any)} />
                    {r.outcome && <RunStatusChip value={r.outcome === 'passed' ? 'Passed' : r.outcome === 'failed' ? 'Failed' : 'Error'} />}
                    {r.rejected && <StatusChip size="small" tone="error" label={t('rejected')} />}
                  </Stack>
                  <Typography variant="caption" color="text.secondary" display="block">{t('error')}: {r.error}</Typography>
                  <Typography variant="body2">{r.reason}</Typography>
                  {r.change && <Typography variant="body2">{t('change')}: {r.change}</Typography>}
                  {r.expectationChange && <Typography variant="body2" color="warning.main">{t('expectationChange')}: {r.expectationChange}</Typography>}
                  {r.rejected && <Typography variant="body2" color="error">{r.rejected}</Typography>}
                  {r.before && <Box component="pre" sx={{ m: 0, mt: 0.5, p: 1, bgcolor: 'action.hover', borderRadius: 1, fontSize: 12, whiteSpace: 'pre-wrap' }}>{t('before')}: {r.before}{'\n'}{t('after')}: {r.after}</Box>}
                </Box>
              ))}
            </Box>
          )}
          {c.visual && <Box sx={{ mt: 1.5 }}><VisualEvidenceDetails visual={c.visual} /></Box>}
          {c.files.length > 0 && (
            <Box sx={{ mt: 1.5, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fill, minmax(220px, 1fr))' }, gap: 1 }}>
              {c.files.map((a) => (
                <Box key={a.id} sx={{ minWidth: 0 }}>
                  {a.url && <ArtifactMedia kind={a.kind} src={api.url(a.url)} name={a.name} />}
                  <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{a.expired ? t('expired') : a.name}</Typography>
                </Box>
              ))}
            </Box>
          )}
          <Link component={RouterLink} to={`/runs/${c.runId}`} variant="body2" sx={{ display: 'inline-block', mt: 1 }}>{t('viewRun')}</Link>
        </Section>
      ))}
    </Box>
  );
}
