import { Box, Button, FormControl, InputAdornment, InputLabel, MenuItem, Pagination, Select, Stack, TextField, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, GlassButton, LoadingState, PageHeader, RowItem, RunStatusChip, Section, SeverityChip, StatusChip, formatTime } from '@prq/ui';
import { useApi, useTz } from '@prq/api';

const SEV = ['critical', 'high', 'medium', 'low', 'info'] as const;

/** REV-01 · /quality — filters, sort and page live in the URL (shareable); STA-01 loading and STA-02 empty states. */
export function PullList() {
  const [params, setParams] = useSearchParams();
  const tz = useTz();
  const navigate = useNavigate();
  const get = (k: string, d = '') => params.get(k) ?? d;
  const set = (patch: Record<string, string>) => { const p = new URLSearchParams(params); Object.entries(patch).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k))); if (!('page' in patch)) p.delete('page'); setParams(p); };
  const [q, setQ] = useState(get('q'));
  useEffect(() => { const h = setTimeout(() => { if (q !== get('q')) set({ q }); }, 350); return () => clearTimeout(h); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const projects = useApi<any[]>('/v1/projects');
  const query = new URLSearchParams(Object.fromEntries(['q', 'state', 'author', 'severity', 'review', 'sort', 'dir', 'page'].filter((k) => params.get(k)).map((k) => [k, params.get(k)!])));
  if (params.get('repo')) query.set('repoId', params.get('repo')!);
  const list = useApi<any>(`/v1/pulls?${query.toString()}`, { refetchInterval: 15_000 });
  const filtersActive = ['q', 'repo', 'state', 'author', 'severity', 'review'].some((k) => params.get(k));
  return (
    <>
      <PageHeader code="REV-01" title="Danh sách pull request" subtitle="Trạng thái review và số phát hiện theo mức độ. Giờ hiển thị theo múi giờ của bạn."
        actions={<GlassButton component={RouterLink as any} to="/quality/new">Khởi tạo lượt review</GlassButton>} />
      <Section title="Bộ lọc">
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '2fr 1fr 1fr 1fr' }, gap: 1.25 }}>
          <TextField label="Tìm theo tiêu đề, số PR, người tạo, nhánh" value={q} onChange={(e) => setQ(e.target.value)} InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }} />
          <FormControl size="small"><InputLabel id="f-repo">Repository</InputLabel>
            <Select labelId="f-repo" label="Repository" value={get('repo')} onChange={(e) => set({ repo: e.target.value })}><MenuItem value="">Tất cả</MenuItem>{(projects.data ?? []).map((p) => <MenuItem key={p.repo.id} value={p.repo.id}>{p.repo.fullName}</MenuItem>)}</Select></FormControl>
          <FormControl size="small"><InputLabel id="f-sev">Có phát hiện</InputLabel>
            <Select labelId="f-sev" label="Có phát hiện" value={get('severity')} onChange={(e) => set({ severity: e.target.value })}><MenuItem value="">Mọi mức</MenuItem>{SEV.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}</Select></FormControl>
          <FormControl size="small"><InputLabel id="f-sort">Sắp xếp</InputLabel>
            <Select labelId="f-sort" label="Sắp xếp" value={get('sort', 'updated')} onChange={(e) => set({ sort: e.target.value })}>
              <MenuItem value="updated">Mới cập nhật</MenuItem><MenuItem value="created">Mới tạo</MenuItem><MenuItem value="number">Số PR</MenuItem><MenuItem value="findings">Nhiều phát hiện</MenuItem></Select></FormControl>
          <FormControl size="small"><InputLabel id="f-state">Trạng thái PR</InputLabel>
            <Select labelId="f-state" label="Trạng thái PR" value={get('state', '')} onChange={(e) => set({ state: e.target.value })}><MenuItem value="">Tất cả</MenuItem><MenuItem value="open">Đang mở</MenuItem><MenuItem value="closed">Đã đóng</MenuItem><MenuItem value="merged">Đã merge</MenuItem></Select></FormControl>
          <FormControl size="small"><InputLabel id="f-review">Review</InputLabel>
            <Select labelId="f-review" label="Review" value={get('review')} onChange={(e) => set({ review: e.target.value })}><MenuItem value="">Tất cả</MenuItem><MenuItem value="Completed">Hoàn tất</MenuItem><MenuItem value="Verifying">Đang kiểm chứng</MenuItem><MenuItem value="WaitingQuota">Chờ hạn mức</MenuItem><MenuItem value="Stale">Lỗi thời</MenuItem><MenuItem value="none">Chưa review</MenuItem></Select></FormControl>
          <FormControl size="small"><InputLabel id="f-author">Người tạo</InputLabel>
            <Select labelId="f-author" label="Người tạo" value={get('author')} onChange={(e) => set({ author: e.target.value })}><MenuItem value="">Tất cả</MenuItem>{(list.data?.authors ?? []).map((a: string) => <MenuItem key={a} value={a}>@{a}</MenuItem>)}</Select></FormControl>
          {filtersActive && <Button onClick={() => { setQ(''); setParams({}); }}>Xóa bộ lọc</Button>}
        </Box>
      </Section>
      {list.error && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.isLoading ? <Box data-screen="STA-01"><LoadingState label="Đang tải lượt review…" rows={4} /></Box> : list.data?.items.length === 0 ? (
        <Box data-screen="STA-02"><EmptyState title={filtersActive ? 'Không có PR khớp bộ lọc' : 'Danh sách PR trống'} description={filtersActive ? 'Thử bỏ bớt bộ lọc.' : 'Chưa có PR nào trong repository bạn có quyền xem. PR mới sẽ xuất hiện khi webhook gửi tới hoặc khi đồng bộ dự án.'} action={<GlassButton component={RouterLink as any} to="/projects">Mở dự án</GlassButton>} /></Box>
      ) : list.data && (
        <Section title={`Kết quả (${list.data.total})`}>
          {list.data.items.map((p: any) => (
            <RowItem key={p.id} dataId={`pr-${p.number}`} onClick={() => navigate(`/quality/${p.id}`)} primary={`#${p.number} · ${p.title}`}
              secondary={<>
                <span>{p.repo} · {p.author.name ?? p.author.login} (@{p.author.login}) · {p.headBranch} → {p.baseBranch}</span><br />
                <span>Tạo {formatTime(p.createdAt, tz)} · Cập nhật {formatTime(p.updatedAt, tz)}</span>
              </>}
              trailing={<>
                {p.review ? <RunStatusChip value={p.review.stale ? 'Stale' : p.review.status} /> : <StatusChip tone="neutral" label="Chưa review" />}
                {SEV.filter((s) => p.findings[s] > 0).map((s) => <Stack key={s} direction="row" alignItems="center" spacing={0.25}><SeverityChip value={s} /><Typography variant="body2" aria-label={`${p.findings[s]} phát hiện`}>×{p.findings[s]}</Typography></Stack>)}
              </>} />
          ))}
          {list.data.total > list.data.pageSize && <Pagination sx={{ mt: 1 }} page={list.data.page} count={Math.ceil(list.data.total / list.data.pageSize)} onChange={(_, pg) => set({ page: String(pg) })} />}
        </Section>
      )}
    </>
  );
}
