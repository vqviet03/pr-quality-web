import { Box, Typography } from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { ErrorState, GlassButton, LoadingState, PageHeader, RowItem, RunStatusChip, Section, StatusChip, formatTime, shortSha } from '@prq/ui';
import { useApi, useMe, useTz } from '@prq/api';

interface Overview {
  projects: number; openPulls: number; activeReviews: number; openHighFindings: number; waitingQuota: number;
  recentPulls: { id: string; number: number; title: string; updatedAt: string; repo: string }[];
  recentRuns: { id: string; prNumber?: number; status: string; versionLabel: string; createdAt: string; headSha: string }[];
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: 'error' | 'warn' }) {
  return (
    <Box sx={(t) => ({ border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, p: 1.5, bgcolor: 'background.paper', minWidth: 0 })}>
      <Typography variant="h2" component="p" sx={{ color: tone ? `${tone === 'warn' ? 'warning' : 'error'}.main` : 'primary.main' }}>{value}</Typography>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
    </Box>
  );
}

/** HUB-01 · / */
export function Overview() {
  const me = useMe();
  const tz = useTz();
  const navigate = useNavigate();
  const data = useApi<Overview>(me.data?.orgId ? '/v1/overview' : null, { refetchInterval: 15_000 });
  if (me.data && !me.data.orgId)
    return <><PageHeader code="HUB-01" title="Chào mừng" subtitle="Tài khoản chưa thuộc tổ chức nào. Mở đường dẫn lời mời mà quản trị gửi cho bạn để tham gia." /></>;
  return (
    <>
      <PageHeader code="HUB-01" title="Tổng quan" subtitle={`Xin chào ${me.data?.displayName ?? ''}. Theo dõi PR, lượt review và kiểm chứng trong workspace.`}
        actions={<><GlassButton component={RouterLink as any} to="/quality">Xem PR cần review</GlassButton><GlassButton component={RouterLink as any} to="/ask" arrow={false}>Hỏi đáp dự án</GlassButton></>} />
      {!me.data?.gitLinked && <ErrorState error={{ code: 'git_identity_required', message: 'Liên kết tài khoản GitHub để xem PR, phát hiện và bằng chứng của repository.' }} action={<GlassButton size="small" component={RouterLink as any} to="/account/github">Liên kết</GlassButton>} />}
      {data.error && <ErrorState error={data.error} onRetry={() => data.refetch()} />}
      {data.isLoading ? <LoadingState /> : data.data && (
        <>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(5, 1fr)' }, gap: 1.5, mb: 2 }}>
            <Stat label="Dự án có quyền xem" value={data.data.projects} />
            <Stat label="PR đang mở" value={data.data.openPulls} />
            <Stat label="Lượt review đang chạy" value={data.data.activeReviews} />
            <Stat label="Phát hiện mức cao còn mở" value={data.data.openHighFindings} tone="error" />
            <Stat label="Chờ hạn mức AI" value={data.data.waitingQuota} tone="warn" />
          </Box>
          <Section title="PR cập nhật gần đây">
            {data.data.recentPulls.length === 0 ? <Typography color="text.secondary">Chưa có PR nào.</Typography> :
              data.data.recentPulls.map((p) => <RowItem key={p.id} onClick={() => navigate(`/quality/${p.id}`)} primary={`#${p.number} · ${p.title}`} secondary={`${p.repo} · cập nhật ${formatTime(p.updatedAt, tz)}`} trailing={<StatusChip tone="info" label="Mở" />} />)}
          </Section>
          <Section title="Lượt chạy gần đây" actions={<GlassButton size="small" component={RouterLink as any} to="/runs">Tất cả lượt chạy</GlassButton>}>
            {data.data.recentRuns.length === 0 ? <Typography color="text.secondary">Chưa có lượt chạy.</Typography> :
              data.data.recentRuns.map((r) => <RowItem key={r.id} onClick={() => navigate(`/runs/${r.id}`)} primary={`${r.prNumber ? `#${r.prNumber} · ` : ''}phiên bản ${r.versionLabel}`} secondary={`commit ${shortSha(r.headSha)} · ${formatTime(r.createdAt, tz)}`} trailing={<RunStatusChip value={r.status} />} />)}
          </Section>
        </>
      )}
    </>
  );
}
