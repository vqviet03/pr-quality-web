import { Alert, Button, FormControl, FormControlLabel, InputLabel, MenuItem, Select, Stack, Switch, TextField } from '@mui/material';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ErrorState, GlassButton, LoadingState, PageHeader, Section } from '@prq/ui';
import { useAction, useApi } from '@prq/api';
import { RepoTabs } from './common';

interface S { id?: string; name: string; kind: string; command?: string | null; config: string; criteriaTags: string[]; required: boolean; enabled: boolean }

/** GIT-05 · /projects/:id/settings/checks — scenarios the Verification Planner may choose. */
export function ChecksPage() {
  const { id } = useParams();
  const detail = useApi<any>(`/v1/projects/${id}`);
  const save = useAction<any[]>('put', `/v1/projects/${id}/checks`, [`/v1/projects/${id}`]);
  const [items, setItems] = useState<S[]>([]);
  const [invalid, setInvalid] = useState<string | null>(null);
  useEffect(() => { if (detail.data) setItems(detail.data.scenarios.map((s: any) => ({ ...s, config: '{}' }))); }, [detail.data]);
  if (detail.isLoading) return <LoadingState />;
  if (detail.error) return <ErrorState error={detail.error} />;
  const canConfigure = detail.data.repo.actions.includes('configure');
  const update = (i: number, patch: Partial<S>) => setItems(items.map((t, k) => (k === i ? { ...t, ...patch } : t)));
  const submit = () => {
    try {
      const body = items.map((s) => ({ id: s.id, name: s.name, kind: s.kind, command: s.command || null, config: JSON.parse(s.config || '{}'), criteriaTags: s.criteriaTags, required: s.required, enabled: s.enabled }));
      setInvalid(null); save.mutate(body);
    } catch { setInvalid('Cấu hình JSON không hợp lệ.'); }
  };
  return (
    <>
      <PageHeader code="GIT-05" title="Cấu hình kiểm thử" subtitle="Kịch bản build, test, Playwright và HTTP. Tag tiêu chí giúp Verification Planner chọn kịch bản; thiếu kịch bản sẽ được nêu trong báo cáo." />
      <RepoTabs id={id!} canConfigure={canConfigure} />
      {!canConfigure && <ErrorState error={{ code: 'action_denied', message: 'Cần quyền admin trên repository và quyền cấu hình dự án.' }} />}
      {items.map((s, i) => (
        <Section key={s.id ?? i} title={s.name} actions={canConfigure ? <Button color="error" onClick={() => setItems(items.filter((_, k) => k !== i))}>Xóa</Button> : undefined}>
          <Stack spacing={1.5}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField label="Tên" value={s.name} disabled={!canConfigure} onChange={(e) => update(i, { name: e.target.value })} />
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel id={`k${i}`}>Loại</InputLabel>
                <Select labelId={`k${i}`} label="Loại" value={s.kind} disabled={!canConfigure} onChange={(e) => update(i, { kind: e.target.value })}>
                  <MenuItem value="build">Build</MenuItem><MenuItem value="test">Test</MenuItem><MenuItem value="playwright">Playwright</MenuItem><MenuItem value="http">HTTP</MenuItem>
                </Select>
              </FormControl>
            </Stack>
            {(s.kind === 'build' || s.kind === 'test') && <TextField label="Lệnh" value={s.command ?? ''} disabled={!canConfigure} onChange={(e) => update(i, { command: e.target.value })} helperText={s.command === null && !canConfigure ? 'Chỉ admin repository xem được lệnh' : undefined} />}
            {canConfigure && (s.kind === 'playwright' || s.kind === 'http') && <TextField label="Cấu hình (JSON: route, viewport, steps | method, path, expectStatus) — để {} để giữ nguyên" multiline minRows={2} value={s.config} onChange={(e) => update(i, { config: e.target.value })} />}
            <TextField label="Tag tiêu chí (khớp nội dung tiêu chí)" value={s.criteriaTags.join(', ')} disabled={!canConfigure} onChange={(e) => update(i, { criteriaTags: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} />
            <Stack direction="row" spacing={2}>
              <FormControlLabel control={<Switch checked={s.required} disabled={!canConfigure} onChange={(e) => update(i, { required: e.target.checked })} />} label="Bắt buộc khi kiểm tra bản sửa" />
              <FormControlLabel control={<Switch checked={s.enabled} disabled={!canConfigure} onChange={(e) => update(i, { enabled: e.target.checked })} />} label="Đang bật" />
            </Stack>
          </Stack>
        </Section>
      ))}
      {canConfigure && (
        <Stack direction="row" spacing={1}>
          <Button onClick={() => setItems([...items, { name: 'Kịch bản mới', kind: 'playwright', config: '{"route":"/","viewport":[1280,800],"steps":[]}', criteriaTags: [], required: false, enabled: true }])}>Thêm kịch bản</Button>
          <GlassButton onClick={submit} disabled={save.isPending}>Lưu kịch bản</GlassButton>
        </Stack>
      )}
      {invalid && <Alert severity="error" sx={{ mt: 2, borderRadius: 1 }}>{invalid}</Alert>}
      {save.isSuccess && <Alert severity="success" sx={{ mt: 2, borderRadius: 1 }}>Đã lưu kịch bản.</Alert>}
      {save.error && <ErrorState error={save.error} />}
    </>
  );
}
