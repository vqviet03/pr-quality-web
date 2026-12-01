import { Alert, Box, Button, Stack, Tab, Tabs } from '@mui/material';
import { createContext, useContext, useState } from 'react';
import { Link as RouterLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ErrorState, GlassButton, LoadingState, PageHeader, PrStateChip, RunStatusChip, StatusChip, shortSha } from '@prq/ui';
import { api, useAction, useApi, type ApiError } from '@prq/api';
import { useTranslations } from '@prq/i18n';

export interface PrData {
  pr: { id: string; number: number; kind: 'pull' | 'repo_scan'; tracked: boolean; title: string; body: string; author: { login: string; name?: string }; createdAt: string; updatedAt: string; headBranch: string; baseBranch: string; headSha: string; baseSha: string; state: string; descVersion: number; labels: string[]; htmlUrl: string };
  repo: { id: string; fullName: string; server: { name: string; kind: string }; webUrl: string };
  access: { state: 'operate' | 'read_only' | 'git_unlinked' | 'denied'; actions: string[] };
  latestRun: any; shownRun: any; criteria: Record<string, number>; findings: Record<string, number>; topFinding: any;
  links: { pull: string; review?: string; topFindingComment?: string; commit: string };
}
const Ctx = createContext<{ data: PrData; refetch: () => void } | null>(null);
export const usePr = () => useContext(Ctx)!;

const TABS = [['', 'overview'], ['requirements', 'requirements'], ['findings', 'findings'], ['changes', 'changes'], ['solutions', 'solutions'], ['evidence', 'evidence'], ['history', 'history']] as const;

/** PR detail frame. Access is re-checked by the API on every deep link; denial shows ACL-03 without PR content. */
export function PrLayout() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const t = useTranslations('quality.pr');
  const ts = useTranslations('status.run');
  const q = useApi<PrData>(`/v1/pulls/${id}`);
  const rerun = useAction<any, any>('post', `/v1/pulls/${id}/review`, ['/v1/pulls', `/v1/pulls/${id}`]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);
  const tracking = async (track: boolean) => {
    setBusy(true); setErr(null);
    try { await (track ? api.post(`/v1/pulls/${id}/tracking`, {}) : api.delete(`/v1/pulls/${id}/tracking`)); await q.refetch(); }
    catch (e) { setErr(e as ApiError); } finally { setBusy(false); }
  };
  if (q.isLoading) return <LoadingState label={t('loading')} />;
  if (q.error) {
    const unlinked = q.error.code === 'git_identity_required';
    return (
      <Box data-screen="ACL-03">
        <PageHeader title={t('deniedTitle')} subtitle={t('deniedBody')} />
        <ErrorState error={q.error} action={unlinked ? <GlassButton size="small" component={RouterLink as any} to="/account/github">{t('linkGitHub')}</GlassButton> : <GlassButton size="small" component={RouterLink as any} to="/quality">{t('backToList')}</GlassButton>} />
      </Box>
    );
  }
  const d = q.data!;
  const rel = pathname.replace(`/quality/${id}`, '').replace(/^\//, '');
  const tab = TABS.find(([k]) => k && rel.startsWith(k))?.[0] ?? (rel.startsWith('fixes') ? 'solutions' : rel === '' ? '' : false);
  const run = d.latestRun;
  return (
    <Ctx.Provider value={{ data: d, refetch: () => q.refetch() }}>
      <PageHeader title={d.pr.kind === 'repo_scan' ? d.pr.title : `#${d.pr.number} · ${d.pr.title}`} subtitle={d.pr.kind === 'repo_scan' ? t('scanNote') : t('subtitle')}
        actions={d.access.actions.includes('trigger') ? <>
          {/* Scanning the repository again is a repository setting: only its owners (Git admin) can. */}
          {(d.pr.kind !== 'repo_scan' || d.access.actions.includes('configure')) && <GlassButton size="small" data-testid="rerun" disabled={rerun.isPending} onClick={() => rerun.mutate({}, { onSuccess: () => q.refetch() })}>{d.pr.kind === 'repo_scan' ? t('rescan') : t('rerun')}</GlassButton>}
          {d.pr.kind !== 'repo_scan' && <Button size="small" data-testid="tracking" disabled={busy} onClick={() => tracking(!d.pr.tracked)}>{d.pr.tracked ? t('untrack') : t('track')}</Button>}
        </> : undefined}
        meta={<Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          {d.pr.kind !== 'repo_scan' && <PrStateChip value={d.pr.state} />}
          <StatusChip tone={d.access.state === 'operate' ? 'success' : 'info'} label={d.access.state === 'operate' ? t('canAct') : t('readOnly')} />
          {run && <RunStatusChip value={run.stale ? 'Stale' : run.status} />}
          <StatusChip tone="neutral" label={t('version', { sha: shortSha(d.pr.headSha), version: d.pr.descVersion })} />
        </Stack>} />
      {d.shownRun?.stale && (
        <Alert severity="warning" sx={{ mb: 2, borderRadius: 1 }} data-screen="STA-08">
          {t('stale', { old: shortSha(d.shownRun.headSha), desc: d.shownRun.descVersion, current: shortSha(d.pr.headSha) })}{run && !run.stale ? t('staleNew', { status: ts.has(run.status) ? ts(run.status) : run.status }) : ''}
        </Alert>
      )}
      {rerun.data && <Alert severity="info" sx={{ mb: 2, borderRadius: 1 }}>{t('queued')}</Alert>}
      {(rerun.error || err) && <ErrorState error={(rerun.error ?? err)!} />}
      {!d.pr.tracked && <Alert severity="info" sx={{ mb: 2, borderRadius: 1 }} data-testid="untracked-note">{t('untrackedNote')}</Alert>}
      {run?.status === 'WaitingQuota' && <Alert severity="warning" sx={{ mb: 2, borderRadius: 1 }} data-screen="STA-05">{t('quota', { detail: run.statusDetail ?? t('quotaDefault') })}</Alert>}
      <Tabs value={tab} onChange={(_, v) => navigate(`/quality/${id}${v ? `/${v}` : ''}`)} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2 }} aria-label={t('tabs')}>
        {TABS.map(([k, l]) => <Tab key={k} value={k} label={k === 'findings' ? t('findingsTab', { count: Object.values(d.findings).reduce((a, b) => a + b, 0) }) : t(`tab.${l}`)} />)}
      </Tabs>
      <Outlet />
    </Ctx.Provider>
  );
}
