import { Alert, FormControl, InputLabel, MenuItem, Select, Stack } from '@mui/material';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ErrorState, GlassButton, LoadingState, PageHeader, RowItem, Section, StatusChip } from '@prq/ui';
import { useAction, useApi } from '@prq/api';

/** GIT-02 · /projects/connect — admins connect repositories they administer on a configured server. */
export function ConnectPage() {
  const servers = useApi<any[]>('/v1/auth/servers');
  const [serverId, setServerId] = useState('');
  const repos = useApi<any[]>(serverId ? `/v1/projects/available?serverId=${serverId}` : null);
  const connect = useAction<any, { id: string }>('post', '/v1/projects', ['/v1/projects']);
  const navigate = useNavigate();
  const server = servers.data?.find((s) => s.id === serverId);
  return (
    <>
      <PageHeader code="GIT-02" title="Kết nối GitHub App" subtitle="Chọn máy chủ và repository bạn có quyền admin. Webhook được cài khi máy chủ hỗ trợ." />
      <Section title="Máy chủ Git">
        <FormControl size="small" fullWidth>
          <InputLabel id="srv">Máy chủ</InputLabel>
          <Select labelId="srv" label="Máy chủ" value={serverId} onChange={(e) => setServerId(e.target.value)}>
            {(servers.data ?? []).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
          </Select>
        </FormControl>
        {server && (
          <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ mt: 1 }}>
            {Object.entries(server.capabilities as Record<string, boolean>).map(([k, v]) => <StatusChip key={k} tone={v ? 'success' : 'neutral'} label={`${k}: ${v ? 'có' : 'không'}`} />)}
          </Stack>
        )}
      </Section>
      {repos.error && <ErrorState error={repos.error} />}
      {repos.isLoading && <LoadingState />}
      {repos.data && (
        <Section title="Repository">
          {repos.data.length === 0 && <Alert severity="info">Không có repository nào bạn quản trị trên máy chủ này.</Alert>}
          {repos.data.map((r) => (
            <RowItem key={`${r.owner}/${r.name}`} primary={`${r.owner}/${r.name}`} secondary={`nhánh mặc định ${r.defaultBranch} · quyền ${r.permission}`}
              trailing={r.connected ? <StatusChip tone="success" label="Đã kết nối" /> : r.canConnect
                ? <GlassButton size="small" disabled={connect.isPending} onClick={() => connect.mutate({ serverId, owner: r.owner, name: r.name, defaultBranch: r.defaultBranch }, { onSuccess: (d) => navigate(`/projects/${d.id}`) })}>Kết nối</GlassButton>
                : <StatusChip tone="neutral" label="Cần quyền admin" />} />
          ))}
          {connect.error && <ErrorState error={connect.error} />}
        </Section>
      )}
    </>
  );
}
