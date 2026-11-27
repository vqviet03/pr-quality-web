import { Alert, Box, Button, Checkbox, FormControlLabel, FormGroup, MenuItem, Select, Stack, Switch, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { ErrorState, GlassButton, LoadingState, PageHeader, Section, StatusChip, formatTime } from '@prq/ui';
import { useAction, useApi, useTz } from '@prq/api';

const CLASSES: [string, string][] = [['pr_text', 'Mô tả PR'], ['source', 'Source code'], ['logs', 'Log'], ['screenshots', 'Ảnh'], ['chat', 'Chat']];

/** ADM-03 · /admin/providers — providers, default model per task, data sent, priority (fallback only to providers allowed the same data). */
export function Providers() {
  const tz = useTz();
  const q = useApi<any>('/v1/admin/providers');
  const save = useAction<any>('put', (b) => `/v1/admin/providers/${b.id ?? '00000000-0000-0000-0000-000000000000'}`, ['/v1/admin/providers']);
  const [edit, setEdit] = useState<any[]>([]);
  useEffect(() => { if (q.data) setEdit(q.data.providers.map((p: any) => ({ ...p }))); }, [q.data]);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const upd = (i: number, patch: any) => setEdit(edit.map((p, k) => (k === i ? { ...p, ...patch } : p)));
  return (
    <>
      <PageHeader code="ADM-03" title="Nhà cung cấp AI" subtitle="Claude là nhà cung cấp ban đầu. Mỗi vai trò agent chỉ gửi loại dữ liệu được phép; fallback chỉ tới provider nhận cùng loại dữ liệu. API key nằm trong kho bí mật, không lưu trong DB." />
      {edit.map((p, i) => (
        <Section key={p.id} title={p.name} actions={<Stack direction="row" spacing={0.5}><StatusChip tone={p.enabled ? 'success' : 'neutral'} label={p.enabled ? 'Đang bật' : 'Tắt'} />{p.lastError && <StatusChip tone="error" label="Lỗi gần đây" />}</Stack>}>
          <Stack spacing={1.25}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <Select size="small" value={p.kind} onChange={(e) => upd(i, { kind: e.target.value })} sx={{ minWidth: 160 }}><MenuItem value="anthropic">Anthropic (Claude)</MenuItem><MenuItem value="fixture">Fixture nội bộ</MenuItem></Select>
              <TextField label="Model mặc định" value={p.defaultModel} onChange={(e) => upd(i, { defaultModel: e.target.value })} />
              <TextField label="Ưu tiên (nhỏ = trước)" type="number" value={p.priority} onChange={(e) => upd(i, { priority: Number(e.target.value) })} sx={{ maxWidth: 180 }} />
            </Stack>
            <TextField label="Model theo vai trò (JSON, vd {&quot;reviewer&quot;:&quot;claude-opus-5-5&quot;})" value={JSON.stringify(p.taskModels)} onChange={(e) => { try { upd(i, { taskModels: JSON.parse(e.target.value) }); } catch { /* keep typing */ } }} />
            <Box><Typography variant="body2" color="text.secondary">Dữ liệu được phép gửi</Typography>
              <FormGroup row>{CLASSES.map(([k, l]) => <FormControlLabel key={k} control={<Checkbox checked={p.dataClasses.includes(k)} onChange={(e) => upd(i, { dataClasses: e.target.checked ? [...p.dataClasses, k] : p.dataClasses.filter((x: string) => x !== k) })} />} label={l} />)}</FormGroup></Box>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <TextField label="Tên secret chứa API key" value={p.apiKeySecretRef ?? ''} onChange={(e) => upd(i, { apiKeySecretRef: e.target.value })} />
              <TextField label="Giá input $/1M token" type="number" value={p.inputPricePerMTok} onChange={(e) => upd(i, { inputPricePerMTok: Number(e.target.value) })} />
              <TextField label="Giá output $/1M token" type="number" value={p.outputPricePerMTok} onChange={(e) => upd(i, { outputPricePerMTok: Number(e.target.value) })} />
            </Stack>
            <FormControlLabel control={<Switch checked={p.enabled} onChange={(e) => upd(i, { enabled: e.target.checked })} />} label="Bật" />
            {p.lastError && <Alert severity="warning" sx={{ borderRadius: 1 }}>Lỗi gần nhất: {p.lastError}</Alert>}
            <Typography variant="caption" color="text.secondary">Thành công gần nhất: {formatTime(p.lastSuccess, tz)}</Typography>
            <Box><GlassButton disabled={save.isPending} onClick={() => save.mutate(p)}>Lưu {p.name}</GlassButton></Box>
          </Stack>
        </Section>
      ))}
      <Button onClick={() => setEdit([...edit, { id: undefined, name: 'Provider mới', kind: 'anthropic', defaultModel: 'claude-opus-5-5', taskModels: {}, dataClasses: ['pr_text'], priority: 5, enabled: false, apiKeySecretRef: '', inputPricePerMTok: 4, outputPricePerMTok: 20 }])}>Thêm nhà cung cấp</Button>
      {save.error && <ErrorState error={save.error} />}
      <Section title="Vai trò agent và giới hạn">
        {q.data.roles.map((r: any) => <Typography key={r.name} variant="body2" sx={{ mb: 0.5 }}><b>{r.name}</b> ({r.promptVersion}) · dữ liệu: {r.dataClasses.join(', ')} · công cụ: {r.tools.join(', ')} · ≤{r.maxTokens} token, ≤{r.maxToolCalls} lần gọi công cụ, ≤{r.timeoutSeconds}s</Typography>)}
      </Section>
    </>
  );
}
