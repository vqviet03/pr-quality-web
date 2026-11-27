import { Box, Link, Stack, Typography } from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { CriterionChip, ExternalLink, GlassButton, KeyValue, RunStatusChip, Section, SeverityChip, StatusChip, formatTime, shortSha } from '@prq/ui';
import { useAction, useTz } from '@prq/api';
import { usePr } from './PrLayout';

/** REV-03 · /quality/:id (+ ACL-01 read-only / ACL-02 operate). */
export function PrOverview() {
  const { data: d, refetch } = usePr();
  const tz = useTz();
  const navigate = useNavigate();
  const trigger = useAction<any, any>('post', `/v1/pulls/${d.pr.id}/review`, ['/v1/pulls']);
  const canTrigger = d.access.actions.includes('trigger');
  const run = d.shownRun;
  return (
    <Box data-screen={d.access.state === 'operate' ? 'ACL-02' : 'ACL-01'}>
      <Section>
        <Typography variant="subtitle1">Người tạo: {d.pr.author.name ?? d.pr.author.login} (@{d.pr.author.login}) · PR {d.pr.state === 'open' ? 'mở' : d.pr.state}</Typography>
        <Typography variant="body2" color="text.secondary">Tạo {formatTime(d.pr.createdAt, tz)} · Cập nhật {formatTime(d.pr.updatedAt, tz)}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{d.pr.headBranch} → {d.pr.baseBranch} · {shortSha(d.pr.headSha)} · {d.repo.server.name}</Typography>
        <Stack spacing={0.5}>
          <ExternalLink href={d.links.pull}>Mở pull request #{d.pr.number}</ExternalLink>
          <ExternalLink href={d.links.review}>Mở phiên review đã đăng</ExternalLink>
          {d.topFinding && <ExternalLink href={d.links.topFindingComment}>Mở bình luận inline của phát hiện {d.topFinding.code}</ExternalLink>}
        </Stack>
      </Section>
      <Section>
        <Stack spacing={0.75}>
          <Link component={RouterLink} to="requirements" sx={{ fontWeight: 600 }}>Yêu cầu trích từ PR</Link>
          <Link component={RouterLink} to="findings" sx={{ fontWeight: 600 }}>Phát hiện · {Object.values(d.findings).reduce((a, b) => a + b, 0)} mục</Link>
          <Link component={RouterLink} to="evidence" sx={{ fontWeight: 600 }}>Bằng chứng · ảnh, trace và log</Link>
        </Stack>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 1.5 }}>
          {d.access.actions.includes('runbox') ? <GlassButton onClick={() => navigate(`/runs/new?pr=${d.pr.id}`)}>Chạy kiểm chứng</GlassButton> : <StatusChip tone="neutral" label="Chạy kiểm chứng: cần quyền ghi Git" />}
          {canTrigger && <GlassButton arrow={false} disabled={trigger.isPending} onClick={() => trigger.mutate({}, { onSuccess: refetch })}>Review lại commit hiện tại</GlassButton>}
        </Stack>
        {trigger.data && <Typography variant="body2" sx={{ mt: 1 }}>{trigger.data.outcome === 'queued' ? 'Đã xếp hàng' : 'Bỏ qua'} · {trigger.data.reason}</Typography>}
      </Section>
      {d.topFinding && (
        <Section>
          <Typography variant="h3" component="h2">PR Quality · <SeverityChip value={d.topFinding.severity} /> · {d.topFinding.code}</Typography>
          <Typography sx={{ my: 0.75 }}>{d.topFinding.title}. {d.topFinding.stale ? 'Kết quả thuộc phiên bản cũ.' : 'Đính kèm bằng chứng kiểm thử và hướng sửa đề xuất.'}</Typography>
          <Link component={RouterLink} to={`findings/${d.topFinding.id}`} sx={{ fontWeight: 600 }}>Mở chi tiết {d.topFinding.code} trên Portal</Link>
          <Typography variant="body2" color="text.secondary">Vị trí: {d.topFinding.filePath ?? '—'} · dòng {d.topFinding.line ?? '—'} · commit {shortSha(d.topFinding.commitSha)}</Typography>
        </Section>
      )}
      <Section title="Lượt review hiển thị">
        {run ? (
          <KeyValue items={[
            ['Trạng thái', <RunStatusChip key="s" value={run.stale ? 'Stale' : run.status} />],
            ['Commit / mô tả đã dùng', `${shortSha(run.headSha)} · mô tả v${run.descVersion}`],
            ['Kích hoạt', `${run.trigger} · ${run.actor} · ${formatTime(run.createdAt, tz)}`],
            ['Tóm tắt', run.summary ?? '—'],
            ['Tiêu chí', <Stack key="c" direction="row" spacing={0.5} useFlexGap flexWrap="wrap">{Object.entries(d.criteria).map(([k, v]) => <Stack key={k} direction="row" alignItems="center" spacing={0.25}><CriterionChip value={k} /><span>×{v}</span></Stack>)}</Stack>],
            ['Đăng lên Git', run.publishedUrl ? (run.publishFellBack ? 'Tóm tắt kèm link (vị trí inline không hợp lệ)' : 'Review + bình luận inline') : 'Chưa đăng'],
          ]} />
        ) : <Typography color="text.secondary">PR chưa có lượt review.</Typography>}
      </Section>
    </Box>
  );
}
