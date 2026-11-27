import { Alert, FormControl, InputLabel, MenuItem, Select, Stack } from '@mui/material';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ErrorState, GlassButton, LoadingState, PageHeader, RowItem, Section, StatusChip } from '@prq/ui';
import { useAction, useApi } from '@prq/api';
import { useTranslations } from '@prq/i18n';

/** GIT-02 · /projects/connect — admins connect repositories they administer on a configured server. */
export function ConnectPage() {
  const servers = useApi<any[]>('/v1/auth/servers');
  const [serverId, setServerId] = useState('');
  const repos = useApi<any[]>(serverId ? `/v1/projects/available?serverId=${serverId}` : null);
  const connect = useAction<any, { id: string }>('post', '/v1/projects', ['/v1/projects']);
  const navigate = useNavigate();
  const t = useTranslations('projects.connect');
  const tc = useTranslations('common');
  const tl = useTranslations('login.cap');
  const server = servers.data?.find((s) => s.id === serverId);
  return (
    <>
      <PageHeader code="GIT-02" title={t('title')} subtitle={t('subtitle')} />
      <Section title={t('server')}>
        <FormControl size="small" fullWidth>
          <InputLabel id="srv">{t('serverField')}</InputLabel>
          <Select labelId="srv" label={t('serverField')} value={serverId} onChange={(e) => setServerId(e.target.value)}>
            {(servers.data ?? []).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
          </Select>
        </FormControl>
        {server && (
          <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ mt: 1 }}>
            {Object.entries(server.capabilities as Record<string, boolean>).map(([k, v]) => <StatusChip key={k} tone={v ? 'success' : 'neutral'} label={t('cap', { name: tl.has(k as any) ? tl(k as any) : k, value: v ? tc('yes') : tc('no') })} />)}
          </Stack>
        )}
      </Section>
      {repos.error && <ErrorState error={repos.error} />}
      {repos.isLoading && <LoadingState />}
      {repos.data && (
        <Section title={t('repos')}>
          {repos.data.length === 0 && <Alert severity="info">{t('none')}</Alert>}
          {repos.data.map((r) => (
            <RowItem key={`${r.owner}/${r.name}`} primary={`${r.owner}/${r.name}`} secondary={t('row', { branch: r.defaultBranch, permission: r.permission })}
              trailing={r.connected ? <StatusChip tone="success" label={t('connected')} /> : r.canConnect
                ? <GlassButton size="small" disabled={connect.isPending} onClick={() => connect.mutate({ serverId, owner: r.owner, name: r.name, defaultBranch: r.defaultBranch }, { onSuccess: (d) => navigate(`/projects/${d.id}`) })}>{t('connectBtn')}</GlassButton>
                : <StatusChip tone="neutral" label={t('needsAdmin')} />} />
          ))}
          {connect.error && <ErrorState error={connect.error} />}
        </Section>
      )}
    </>
  );
}
