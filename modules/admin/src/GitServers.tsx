import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { ErrorState, GlassButton, LoadingState, PageHeader, Section, StatusChip, formatTime } from '@prq/ui';
import { useAction, useApi, useTz } from '@prq/api';

const CAPS: [string, string][] = [['login', 'Đăng nhập'], ['api', 'API'], ['webhook', 'Webhook'], ['review', 'Review'], ['inlineComments', 'Bình luận inline'], ['checks', 'Checks'], ['draftPullRequests', 'Draft PR']];

/** ADM-08 · /admin/git-servers — GitHub.com and internal GitHub-compatible servers; capabilities are probed before use. */
export function GitServers() {
  const tz = useTz();
  const q = useApi<any[]>('/v1/admin/git-servers');
  const probe = useAction<string, any>('post', (id) => `/v1/admin/git-servers/${id}/probe`, ['/v1/admin/git-servers', '/v1/auth/servers']);
  const create = useAction<any>('post', '/v1/admin/git-servers', ['/v1/admin/git-servers']);
  const [form, setForm] = useState({ name: '', webUrl: 'https://', oAuthClientId: '', oAuthClientSecretRef: '', webhookSecretRef: '', appTokenSecretRef: '' });
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <>
      <PageHeader code="ADM-08" title="Máy chủ Git" subtitle="Bí mật OAuth, webhook và token ứng dụng là tên tham chiếu tới kho bí mật — không nhập giá trị bí mật ở đây." />
      {q.data!.map(({ server: s, apiUrl, oAuthClientId, secrets }) => (
        <Section key={s.id} title={s.name} actions={<Stack direction="row" spacing={1}><StatusChip tone={s.enabled ? 'success' : 'neutral'} label={s.enabled ? 'Bật' : 'Tắt'} /><GlassButton size="small" disabled={probe.isPending} onClick={() => probe.mutate(s.id)}>Kiểm tra khả năng</GlassButton></Stack>}>
          <Typography variant="body2" color="text.secondary">{s.webUrl} · API {apiUrl} · OAuth client {oAuthClientId ?? '—'} · secret refs: {Object.values(secrets).filter(Boolean).join(', ') || '—'}</Typography>
          <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ my: 1 }}>{CAPS.map(([k, l]) => <StatusChip key={k} tone={s.capabilities[k] ? 'success' : 'neutral'} label={`${l}: ${s.capabilities[k] ? 'có' : 'không'}`} />)}</Stack>
          <Typography variant="caption" color="text.secondary">Kiểm tra lần cuối {formatTime(s.lastProbeAt, tz)}{s.lastProbeError ? ` · lỗi: ${s.lastProbeError}` : ''}</Typography>
        </Section>
      ))}
      {probe.error && <ErrorState error={probe.error} />}
      <Section title="Thêm máy chủ GitHub nội bộ">
        <Stack spacing={1}>
          <TextField label="Tên hiển thị" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <TextField label="Địa chỉ web (https://git.example.org)" value={form.webUrl} onChange={(e) => setForm({ ...form, webUrl: e.target.value })} />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}><TextField label="OAuth client id" value={form.oAuthClientId} onChange={(e) => setForm({ ...form, oAuthClientId: e.target.value })} /><TextField label="Secret ref: OAuth client secret" value={form.oAuthClientSecretRef} onChange={(e) => setForm({ ...form, oAuthClientSecretRef: e.target.value })} /></Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}><TextField label="Secret ref: webhook" value={form.webhookSecretRef} onChange={(e) => setForm({ ...form, webhookSecretRef: e.target.value })} /><TextField label="Secret ref: token ứng dụng" value={form.appTokenSecretRef} onChange={(e) => setForm({ ...form, appTokenSecretRef: e.target.value })} /></Stack>
          <Stack direction="row" spacing={1}><GlassButton disabled={!form.name || create.isPending} onClick={() => create.mutate(form)}>Thêm máy chủ</GlassButton><Button href="https://docs.github.com/enterprise-server" target="_blank">Yêu cầu tương thích</Button></Stack>
          {create.isSuccess && <Alert severity="success" sx={{ borderRadius: 1 }}>Đã thêm. Bấm “Kiểm tra khả năng” để xác nhận trước khi người dùng đăng nhập.</Alert>}
          {create.error && <ErrorState error={create.error} />}
        </Stack>
      </Section>
    </>
  );
}
