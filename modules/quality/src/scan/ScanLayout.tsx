import { Alert, Box, Button, Stack } from '@mui/material';
import { createContext, useContext } from 'react';
import { Link as RouterLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState, NavTabs, PageHeader, RunStatusChip, reviewStatus, StatusChip, shortSha } from '@prq/ui';
import { useApi } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { EntryProvider, type PrData } from '../PrLayout';

/** The repository's scan state (GET /v1/repos/:id/scan) for the scan pages. */
interface ScanState { data: any; refetch: () => void; repoId: string }
const ScanCtx = createContext<ScanState | null>(null);
export const useScan = () => useContext(ScanCtx)!;

const TABS = [['', 'overview'], ['findings', 'findings'], ['requirements', 'requirements'], ['solutions', 'solutions'], ['evidence', 'evidence']] as const;
// Poll while a scan runs, or while its app check is going (not for an old check that never reported back).
const active = (runs: any[]) => runs.some((r) => !['Completed', 'Failed', 'Stale', 'Cancelled', 'WaitingQuota'].includes(r.status)
  || (r.verifying && r.completedAt && Date.now() - new Date(r.completedAt).getTime() < 30 * 60_000));

/**
 * SCAN · /quality/scans/:repo — the repository's full scan as its own pages (overview, findings, requirements, solutions,
 * evidence), built from the same parts as a pull request's pages; nothing here is tied to a pull request.
 */
export function ScanLayout() {
  const { repo = '' } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const t = useTranslations('quality.scan');
  const tp = useTranslations('quality.pr');
  const detail = useApi<any>(`/v1/projects/${repo}`);
  const scan = useApi<any>(`/v1/repos/${repo}/scan`, { refetchInterval: (q) => active(((q.state.data as any)?.runs ?? [])) ? 4000 : false });
  const scanId: string | null = scan.data?.scanId ?? null;
  const entry = useApi<PrData>(scanId ? `/v1/pulls/${scanId}` : null, { refetchInterval: () => active(scan.data?.runs ?? []) ? 6000 : false });
  if (scan.isLoading || detail.isLoading) return <LoadingState />;
  if (scan.error) return <ErrorState error={scan.error} />;
  const base = `/quality/scans/${repo}`;
  const rel = pathname.replace(base, '').replace(/^\//, '');
  const tab = TABS.find(([k]) => k && rel.startsWith(k))?.[0] ?? (rel.startsWith('fixes') ? 'solutions' : rel === '' ? '' : false);
  const last = scan.data.runs[0];
  const count = Object.values(scan.data.findings as Record<string, number>).reduce((a, b) => a + b, 0);
  const state = { data: scan.data, refetch: () => { scan.refetch(); entry.refetch(); }, repoId: repo };
  return (
    <ScanCtx.Provider value={state}>
      <PageHeader code="SCAN" title={t('title')} subtitle={`${detail.data?.repo?.fullName ?? ''} · ${t('subtitle')}`}
        actions={<Button size="small" component={RouterLink} to={`/projects/${repo}`}>{t('backToProject')}</Button>}
        meta={<Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          {last && <RunStatusChip value={reviewStatus(last.status)} />}
          {last && <StatusChip tone="neutral" label={t('commit', { sha: shortSha(last.headSha) })} />}
          {last?.filesTotal != null && <StatusChip tone="info" label={t('coverage', { read: last.filesRead ?? 0, total: last.filesTotal })} />}
        </Stack>} />
      {last?.status === 'WaitingQuota' && <Alert severity="warning" sx={{ mb: 2, borderRadius: 1 }}>{tp('quota', { detail: last.statusDetail ?? tp('quotaDefault') })}</Alert>}
      <NavTabs value={tab} onChange={(v) => navigate(`${base}${v ? `/${v}` : ''}`)} label={t('tabs')}
        items={TABS.filter(([k]) => k === '' || scanId).map(([k, l]) => ({ value: k, label: k === 'findings' ? t('findingsTab', { count }) : t(`tab.${l}`) }))} />
      {entry.error ? <ErrorState error={entry.error} /> : entry.data
        ? <EntryProvider value={{ data: entry.data, refetch: () => entry.refetch(), base, label: t('label', { branch: entry.data.pr.headBranch }) }}><Outlet /></EntryProvider>
        : rel === '' ? <Outlet /> : scanId ? <LoadingState /> : <Box><EmptyState title={t('noScanTitle')} description={t('noScanBody')} /></Box>}
    </ScanCtx.Provider>
  );
}
