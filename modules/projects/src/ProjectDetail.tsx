import { Button, Chip, FormControl, FormControlLabel, InputLabel, MenuItem, Select, Stack, Switch, Typography } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { ErrorState, ExternalLink, GlassButton, KeyValue, LoadingState, PageHeader, RowItem, RunStatusChip, Section, StatusChip, formatTime, shortSha } from '@prq/ui';
import { useAction, useApi, useTz } from '@prq/api';
import { accessLabel, RepoTabs, type RepoDto } from './common';

/** GIT-03 · /projects/:id — repo overview, PRs, review history, CI and visible configuration. */
export function ProjectDetail() {
  const { id } = useParams();
  const tz = useTz();
  const navigate = useNavigate();
  const detail = useApi<any>(`/v1/projects/${id}`);
  const ci = useApi<any>(`/v1/projects/${id}/ci`);
  const runs = useApi<any>(`/v1/projects/${id}/trigger-runs`);
  const pulls = useApi<any>(`/v1/pulls?repoId=${id}&pageSize=5`);
  const sync = useAction('post', `/v1/projects/${id}/sync`, ['/v1/pulls', `/v1/projects/${id}`]);
  const settings = useAction<any>('patch', `/v1/projects/${id}`, [`/v1/projects/${id}`]);
  if (detail.isLoading) return <LoadingState />;
  if (detail.error) return <><PageHeader code="GIT-03" title="Chi tiết dự án" /><ErrorState error={detail.error} /></>;
  const d = detail.data; const repo: RepoDto = d.repo;
  const canConfigure = repo.actions.includes('configure');
  return (
    <>
      <PageHeader code="GIT-03" title={repo.fullName} subtitle={`${repo.server.name} · nhánh ${repo.defaultBranch}`}
        meta={<Stack direction="row" spacing={1} useFlexGap flexWrap="wrap"><StatusChip tone={accessLabel[repo.access].tone} label={accessLabel[repo.access].label} /><StatusChip tone={repo.webhookInstalled ? 'success' : 'warn'} label={repo.webhookInstalled ? 'Webhook đã cài' : 'Chưa có webhook'} /></Stack>}
        actions={<><GlassButton onClick={() => sync.mutate({})} disabled={sync.isPending}>Đồng bộ PR</GlassButton><ExternalLink href={repo.webUrl}>Mở trên Git</ExternalLink></>} />
      <RepoTabs id={id!} canConfigure={canConfigure} />
      <Section title={`Pull request (${d.openPulls} đang mở)`} actions={<Button onClick={() => navigate(`/quality?repo=${id}`)}>Xem tất cả</Button>}>
        {pulls.data?.items.length === 0 && <Typography color="text.secondary">Chưa có PR được đồng bộ.</Typography>}
        {pulls.data?.items.map((p: any) => (
          <RowItem key={p.id} onClick={() => navigate(`/quality/${p.id}`)} primary={`#${p.number} · ${p.title}`} secondary={`@${p.author.login} · ${p.headBranch} → ${p.baseBranch} · ${formatTime(p.updatedAt, tz)}`}
            trailing={p.review ? <RunStatusChip value={p.review.stale ? 'Stale' : p.review.status} /> : <StatusChip tone="neutral" label="Chưa review" />} />
        ))}
      </Section>
      <Section title="Kết quả CI" actions={<Chip size="small" label={`${ci.data?.branch ?? ''} @ ${shortSha(ci.data?.sha)}`} />}>
        {ci.data?.checks.length === 0 && <Typography color="text.secondary">Chưa có check run trên commit này.</Typography>}
        {ci.data?.checks.map((c: any, i: number) => <RowItem key={i} primary={c.name} secondary={c.summary} trailing={<RunStatusChip value={c.conclusion === 'success' ? 'Passed' : c.conclusion === 'failure' ? 'Failed' : 'Running'} />} />)}
      </Section>
      <Section title="Lịch sử kích hoạt">
        {runs.data?.items.length === 0 && <Typography color="text.secondary">Chưa có sự kiện.</Typography>}
        {runs.data?.items.map((r: any) => (
          <RowItem key={r.id} onClick={r.prId ? () => navigate(`/quality/${r.prId}/history`) : undefined} primary={`${r.event} · #${r.prNumber ?? '—'} · ${r.actor}`} secondary={`${formatTime(r.createdAt, tz)} · ${r.reason ?? ''}`} trailing={<RunStatusChip value={r.outcome} />} />
        ))}
      </Section>
      <Section title="Cấu hình được phép xem">
        <KeyValue items={[
          ['Đăng kết quả lên Git', { review: 'Review + bình luận inline', check: 'Check run', comment: 'Bình luận tóm tắt', none: 'Không đăng' }[repo.postPolicy as string] ?? repo.postPolicy],
          ['Trigger', d.triggers.map((t: any) => `${t.name} (${t.events.join(', ')})`).join('; ') || '—'],
          ['Kịch bản kiểm thử', d.scenarios.map((s: any) => `${s.name}${s.required ? ' · bắt buộc' : ''}`).join('; ') || '—'],
          ['Công cụ Runbox', (d.runtime?.tools ?? []).join(', ') || 'Chưa cấu hình'],
        ]} />
        {canConfigure && (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 2 }} alignItems={{ sm: 'center' }}>
            <FormControl size="small" sx={{ minWidth: 240 }}>
              <InputLabel id="post">Chính sách đăng review</InputLabel>
              <Select labelId="post" label="Chính sách đăng review" value={repo.postPolicy} onChange={(e) => settings.mutate({ postPolicy: e.target.value })}>
                <MenuItem value="review">Review + inline</MenuItem><MenuItem value="check">Check run</MenuItem><MenuItem value="comment">Bình luận tóm tắt</MenuItem><MenuItem value="none">Không đăng</MenuItem>
              </Select>
            </FormControl>
            <FormControlLabel control={<Switch checked={repo.inlineComments} onChange={(e) => settings.mutate({ inlineComments: e.target.checked })} />} label="Bình luận inline" />
            <FormControlLabel control={<Switch checked={repo.enabled} onChange={(e) => settings.mutate({ enabled: e.target.checked })} />} label="Bật review tự động" />
          </Stack>
        )}
        {settings.error && <ErrorState error={settings.error} />}
      </Section>
    </>
  );
}
