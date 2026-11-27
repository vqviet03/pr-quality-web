import { Typography } from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { EmptyState, ErrorState, GlassButton, LoadingState, PageHeader, RowItem, Section, StatusChip, formatTime } from '@prq/ui';
import { useApi, useHas, useTz } from '@prq/api';
import { accessLabel, type RepoDto } from './common';

/** GIT-01 · /projects */
export function ProjectList() {
  const list = useApi<{ repo: RepoDto; openPulls: number; lastActivityAt?: string }[]>('/v1/projects');
  const canConnect = useHas('project.connect');
  const tz = useTz();
  const navigate = useNavigate();
  return (
    <>
      <PageHeader code="GIT-01" title="Danh sách dự án" subtitle="Repository đã kết nối mà bạn có quyền đọc trên máy chủ Git."
        actions={canConnect ? <GlassButton component={RouterLink as any} to="/projects/connect">Kết nối repository</GlassButton> : undefined} />
      {list.error && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.isLoading ? <LoadingState /> : list.data?.length === 0 ? (
        <EmptyState title="Chưa có dự án" description="Chưa có repository nào bạn có quyền đọc. Liên kết GitHub hoặc nhờ quản trị kết nối repository." />
      ) : (
        <Section title="Kết quả">
          {list.data?.map(({ repo, openPulls, lastActivityAt }) => (
            <RowItem key={repo.id} onClick={() => navigate(`/projects/${repo.id}`)} primary={repo.fullName}
              secondary={<>{repo.server.name} · nhánh {repo.defaultBranch} · {openPulls} PR mở · hoạt động {formatTime(lastActivityAt, tz)}</>}
              trailing={<StatusChip tone={accessLabel[repo.access].tone} label={accessLabel[repo.access].label} />} />
          ))}
          <Typography variant="caption" color="text.secondary">Repository bạn mất quyền đọc trên Git sẽ không xuất hiện ở đây.</Typography>
        </Section>
      )}
    </>
  );
}
