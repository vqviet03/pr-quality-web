import { Alert, Box, Stack, Tab, Tabs } from '@mui/material';
import { createContext, useContext } from 'react';
import { Link as RouterLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ErrorState, GlassButton, LoadingState, PageHeader, RunStatusChip, StatusChip, shortSha } from '@prq/ui';
import { useApi } from '@prq/api';

export interface PrData {
  pr: { id: string; number: number; title: string; body: string; author: { login: string; name?: string }; createdAt: string; updatedAt: string; headBranch: string; baseBranch: string; headSha: string; baseSha: string; state: string; descVersion: number; labels: string[]; htmlUrl: string };
  repo: { id: string; fullName: string; server: { name: string; kind: string }; webUrl: string };
  access: { state: 'operate' | 'read_only' | 'git_unlinked' | 'denied'; actions: string[] };
  latestRun: any; shownRun: any; criteria: Record<string, number>; findings: Record<string, number>; topFinding: any;
  links: { pull: string; review?: string; topFindingComment?: string; commit: string };
}
const Ctx = createContext<{ data: PrData; refetch: () => void } | null>(null);
export const usePr = () => useContext(Ctx)!;

const TABS = [['', 'Tổng quan'], ['requirements', 'Yêu cầu'], ['findings', 'Phát hiện'], ['evidence', 'Bằng chứng'], ['history', 'Lịch sử']] as const;

/** PR detail frame. Access is re-checked by the API on every deep link; denial shows ACL-03 without PR content. */
export function PrLayout() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const q = useApi<PrData>(`/v1/pulls/${id}`, { refetchInterval: (s) => (s.state.data?.latestRun && !['Completed', 'Failed', 'Stale', 'Cancelled'].includes(s.state.data.latestRun.status) ? 4000 : 30_000) });
  if (q.isLoading) return <LoadingState label="Đang tải pull request…" />;
  if (q.error) {
    const unlinked = q.error.code === 'git_identity_required';
    return (
      <Box data-screen="ACL-03">
        <PageHeader title="Không thể mở pull request" subtitle="Bạn không có hoặc không còn quyền GitHub với repository của PR này, hoặc PR không tồn tại." />
        <ErrorState error={q.error} action={unlinked ? <GlassButton size="small" component={RouterLink as any} to="/account/github">Liên kết GitHub</GlassButton> : <GlassButton size="small" component={RouterLink as any} to="/quality">Về danh sách</GlassButton>} />
      </Box>
    );
  }
  const d = q.data!;
  const rel = pathname.replace(`/quality/${id}`, '').replace(/^\//, '');
  const tab = TABS.find(([k]) => k && rel.startsWith(k))?.[0] ?? (rel === '' ? '' : false);
  const run = d.latestRun;
  return (
    <Ctx.Provider value={{ data: d, refetch: () => q.refetch() }}>
      <PageHeader title={`#${d.pr.number} · ${d.pr.title}`} subtitle="Review đúng commit và bản mô tả PR đã lưu."
        meta={<Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          <StatusChip tone={d.access.state === 'operate' ? 'success' : 'info'} label={d.access.state === 'operate' ? 'Có quyền thao tác' : 'Chỉ xem'} />
          {run && <RunStatusChip value={run.stale ? 'Stale' : run.status} />}
          <StatusChip tone="neutral" label={`commit ${shortSha(d.pr.headSha)} · mô tả v${d.pr.descVersion}`} />
        </Stack>} />
      {d.shownRun?.stale && (
        <Alert severity="warning" sx={{ mb: 2, borderRadius: 1 }} data-screen="STA-08">
          Kết quả đang hiển thị thuộc commit {shortSha(d.shownRun.headSha)} (mô tả v{d.shownRun.descVersion}); PR hiện ở commit {shortSha(d.pr.headSha)}. Dữ liệu cũ giữ nhãn phiên bản{run && !run.stale ? `; lượt mới đang ${run.status}` : ''}.
        </Alert>
      )}
      {run?.status === 'WaitingQuota' && <Alert severity="warning" sx={{ mb: 2, borderRadius: 1 }} data-screen="STA-05">Chờ hạn mức AI: {run.statusDetail ?? 'đã dùng hết ngân sách tháng'}. Lượt review được giữ nguyên trạng thái và tự chạy tiếp khi có hạn mức.</Alert>}
      <Tabs value={tab} onChange={(_, v) => navigate(`/quality/${id}${v ? `/${v}` : ''}`)} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2 }} aria-label="Chi tiết PR">
        {TABS.map(([k, l]) => <Tab key={k} value={k} label={k === 'findings' ? `${l} (${Object.values(d.findings).reduce((a, b) => a + b, 0)})` : l} />)}
      </Tabs>
      <Outlet />
    </Ctx.Provider>
  );
}
