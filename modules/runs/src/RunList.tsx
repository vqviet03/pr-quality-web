import { FormControl, InputLabel, MenuItem, Pagination, Select, Stack } from '@mui/material';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, GlassButton, LoadingState, PageHeader, RowItem, RunStatusChip, Section, formatTime, shortSha } from '@prq/ui';
import { useApi, useTz } from '@prq/api';

/** RUN-01 · /runs */
export function RunList() {
  const [params, setParams] = useSearchParams();
  const tz = useTz();
  const navigate = useNavigate();
  const status = params.get('status') ?? ''; const repo = params.get('repo') ?? ''; const page = params.get('page') ?? '1';
  const projects = useApi<any[]>('/v1/projects');
  const list = useApi<any>(`/v1/runs?page=${page}${status ? `&status=${status}` : ''}${repo ? `&repoId=${repo}` : ''}`, { refetchInterval: 5000 });
  const runbox = useApi<any[]>('/v1/runbox');
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); if (k !== 'page') p.delete('page'); setParams(p); };
  const active = (runbox.data ?? []).filter((s) => s.status !== 'Ended');
  return (
    <>
      <PageHeader code="RUN-01" title="Lịch sử thực thi" subtitle="Lượt kiểm chứng trên runner server: build, test, Playwright và HTTP." actions={<><GlassButton component={RouterLink as any} to="/runs/new">Chọn kịch bản kiểm chứng</GlassButton><GlassButton arrow={false} component={RouterLink as any} to="/activity/runner-pools">Cụm runner</GlassButton></>} />
      {active.length > 0 && (
        <Section title="Phiên Runbox của bạn">
          {active.map((s) => <RowItem key={s.id} onClick={() => navigate(`/runs/${s.id}/preview?tab=test`)} primary={`${s.code} · PR #${s.prNumber}${s.solutionLabel ? ` · Giải pháp ${s.solutionLabel}` : ''}`} secondary={`v${s.workspaceVersion} · còn ${Math.ceil(s.remainingSeconds / 60)} phút`} trailing={<RunStatusChip value={s.status} />} />)}
        </Section>
      )}
      <Section title="Bộ lọc">
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
          <FormControl size="small" sx={{ minWidth: 220 }}><InputLabel id="r-repo">Repository</InputLabel><Select labelId="r-repo" label="Repository" value={repo} onChange={(e) => set('repo', e.target.value)}><MenuItem value="">Tất cả</MenuItem>{(projects.data ?? []).map((p) => <MenuItem key={p.repo.id} value={p.repo.id}>{p.repo.fullName}</MenuItem>)}</Select></FormControl>
          <FormControl size="small" sx={{ minWidth: 200 }}><InputLabel id="r-st">Trạng thái</InputLabel><Select labelId="r-st" label="Trạng thái" value={status} onChange={(e) => set('status', e.target.value)}><MenuItem value="">Tất cả</MenuItem>{['Queued', 'Running', 'Passed', 'Failed', 'Interrupted', 'Cancelled'].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}</Select></FormControl>
        </Stack>
      </Section>
      {list.error && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.isLoading ? <LoadingState /> : list.data?.items.length === 0 ? <EmptyState title="Chưa có lượt chạy" /> : list.data && (
        <Section title={`Kết quả (${list.data.total})`}>
          {list.data.items.map((r: any) => (
            <RowItem key={r.id} onClick={() => navigate(`/runs/${r.id}`)} primary={`${r.repo}${r.prNumber ? ` · #${r.prNumber}` : ''} · phiên bản ${r.versionLabel}`}
              secondary={`${r.triggeredBy} · commit ${shortSha(r.headSha)} · ${formatTime(r.createdAt, tz)}${r.results.length ? ` · ${r.results.filter((x: any) => x.status === 'passed').length}/${r.results.length} đạt` : ''}`} trailing={<RunStatusChip value={r.status} />} />
          ))}
          {list.data.total > list.data.pageSize && <Pagination page={list.data.page} count={Math.ceil(list.data.total / list.data.pageSize)} onChange={(_, p) => set('page', String(p))} />}
        </Section>
      )}
    </>
  );
}
