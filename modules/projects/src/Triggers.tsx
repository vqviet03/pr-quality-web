import { Alert, Box, Button, FormControlLabel, Stack, Switch, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ErrorState, GlassButton, LoadingState, PageHeader, Section } from '@prq/ui';
import { useAction, useApi } from '@prq/api';
import { RepoTabs } from './common';

interface T { name: string; enabled: boolean; cancelOnNewCommit: boolean; events: string[]; branches: string[]; paths: string[]; labels: string[] }
const EVENTS: [string, string][] = [['opened', 'PR mở'], ['synchronize', 'PR cập nhật'], ['edited', 'Sửa mô tả'], ['labeled', 'Gắn nhãn'], ['manual', 'Chạy thủ công']];
const split = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

/** GIT-04 · /projects/:id/settings/triggers */
export function TriggersPage() {
  const { id } = useParams();
  const detail = useApi<any>(`/v1/projects/${id}`);
  const save = useAction<T[]>('put', `/v1/projects/${id}/triggers`, [`/v1/projects/${id}`]);
  const [items, setItems] = useState<T[]>([]);
  useEffect(() => { if (detail.data) setItems(detail.data.triggers); }, [detail.data]);
  if (detail.isLoading) return <LoadingState />;
  if (detail.error) return <ErrorState error={detail.error} />;
  const canConfigure = detail.data.repo.actions.includes('configure');
  const update = (i: number, patch: Partial<T>) => setItems(items.map((t, k) => (k === i ? { ...t, ...patch } : t)));
  return (
    <>
      <PageHeader code="GIT-04" title="Cấu hình trigger" subtitle={`${detail.data.repo.fullName} · sự kiện, nhánh đích, đường dẫn và nhãn kích hoạt review.`} />
      <RepoTabs id={id!} canConfigure={canConfigure} />
      {!canConfigure && <ErrorState error={{ code: 'action_denied', message: 'Cần quyền admin trên repository và quyền cấu hình dự án.' }} />}
      {items.map((t, i) => (
        <Section key={i} title={t.name || `Trigger ${i + 1}`} actions={canConfigure ? <Button color="error" onClick={() => setItems(items.filter((_, k) => k !== i))}>Xóa</Button> : undefined}>
          <Stack spacing={1.5}>
            <TextField label="Tên" value={t.name} disabled={!canConfigure} onChange={(e) => update(i, { name: e.target.value })} />
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>Sự kiện</Typography>
              <ToggleButtonGroup size="small" value={t.events} onChange={(_, v) => update(i, { events: v })} disabled={!canConfigure} sx={{ flexWrap: 'wrap' }} aria-label="Sự kiện kích hoạt">
                {EVENTS.map(([v, l]) => <ToggleButton key={v} value={v}>{l}</ToggleButton>)}
              </ToggleButtonGroup>
            </Box>
            <TextField label="Nhánh đích (glob, cách nhau bằng dấu phẩy)" value={t.branches.join(', ')} disabled={!canConfigure} onChange={(e) => update(i, { branches: split(e.target.value) })} />
            <TextField label="Đường dẫn theo dõi (để trống = mọi file)" value={t.paths.join(', ')} disabled={!canConfigure} onChange={(e) => update(i, { paths: split(e.target.value) })} />
            <TextField label="Nhãn kích hoạt khi gắn nhãn" value={t.labels.join(', ')} disabled={!canConfigure} onChange={(e) => update(i, { labels: split(e.target.value) })} />
            <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap">
              <FormControlLabel control={<Switch checked={t.enabled} disabled={!canConfigure} onChange={(e) => update(i, { enabled: e.target.checked })} />} label="Đang bật" />
              <FormControlLabel control={<Switch checked={t.cancelOnNewCommit} disabled={!canConfigure} onChange={(e) => update(i, { cancelOnNewCommit: e.target.checked })} />} label="Dừng lượt cũ khi có commit mới" />
            </Stack>
          </Stack>
        </Section>
      ))}
      {canConfigure && (
        <Stack direction="row" spacing={1}>
          <Button onClick={() => setItems([...items, { name: 'Trigger mới', enabled: true, cancelOnNewCommit: true, events: ['opened', 'synchronize'], branches: ['*'], paths: [], labels: [] }])}>Thêm trigger</Button>
          <GlassButton onClick={() => save.mutate(items)} disabled={save.isPending}>Lưu cấu hình</GlassButton>
        </Stack>
      )}
      {save.isSuccess && <Alert severity="success" sx={{ mt: 2, borderRadius: 1 }}>Đã lưu. Lịch sử kích hoạt ghi rõ lý do bỏ qua.</Alert>}
      {save.error && <ErrorState error={save.error} />}
    </>
  );
}
