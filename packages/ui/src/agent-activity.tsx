import { Avatar, Stack, Typography } from '@mui/material';
import Terminal from '@mui/icons-material/Terminal';
import type { ReactNode } from 'react';
import { useTranslations } from '@prq/i18n';
import { agentIdentities, type AgentRoleId } from './agent-identities';
import { Busy } from './busy';
import { AgentAvatar, useAgents } from './agent-avatar';

export function AgentIdentity({ role, size = 32, children }: { role: AgentRoleId | 'runner'; size?: number; children?: ReactNode }) {
  const t = useTranslations('ui.trace');
  const identity = role === 'runner' ? null : agentIdentities[role];
  // The name and avatar the organization gave the agent; the app's own until they load.
  const profile = useAgents().data?.find((a) => a.role === role);
  const name = profile?.name ?? identity?.name ?? t('role.runner');
  return (
    <Stack component="span" direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap" data-role={role}>
      {profile ? <span aria-hidden="true"><AgentAvatar avatar={profile.avatar} name="" size={size} /></span> : (
        <Avatar component="span" src={identity?.image} alt="" aria-hidden="true" sx={{ width: size, height: size, bgcolor: 'action.hover', color: 'text.secondary', '& img': { objectFit: 'contain' } }}>
          {!identity && <Terminal fontSize="small" />}
        </Avatar>
      )}
      <Typography component="span" variant="body2" sx={{ fontWeight: 700 }}>
        {name}
      </Typography>
      {children}
    </Stack>
  );
}

export function AgentActivity({ role, message, busy, progress, children }: {
  role: AgentRoleId | 'runner'; message?: string; busy?: boolean;
  progress?: { completed: number; total: number }; children?: ReactNode;
}) {
  const t = useTranslations('ui.trace');
  const measured = progress && Number.isFinite(progress.completed) && progress.total > 0;
  const completed = measured ? Math.min(progress.total, Math.max(0, progress.completed)) : 0;
  const label = measured ? t('progress', { completed, total: progress.total }) : t('working');
  return (
    <Stack spacing={0.65} sx={{ minWidth: 0 }}>
      <AgentIdentity role={role}>{children}</AgentIdentity>
      {busy
        ? <Busy label={[message || t('activity.' + role), measured && label].filter(Boolean).join(' · ')} />
        : message && <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{message}</Typography>}
    </Stack>
  );
}
