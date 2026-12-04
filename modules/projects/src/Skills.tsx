import { Alert, Box, Stack, Switch, Tooltip, Typography } from '@mui/material';
import Lock from '@mui/icons-material/Lock';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { AgentAvatar, ErrorState, LoadingState, PageHeader, Section, SkillList, StatusChip, type Skill } from '@prq/ui';
import { api, useApi, type ApiError } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { RepoTabs } from './common';

type OrgSkill = { id: string; name: string; kind: string; currentVersion: number; mandatory: boolean; off: boolean };
type Agent = { role: string; name: string; avatar: string; enabled: boolean; orgSkills: OrgSkill[]; projectSkills: string[] };
type Data = { skills: Skill[]; agents: Agent[]; kinds: string[]; roles: string[]; canManage: boolean };

/** GIT-10 · /projects/:id/skills — skills this project adds to its agents, and the organization's skills it uses. */
export function ProjectSkillsPage() {
  const { id } = useParams();
  const t = useTranslations('projects.skills');
  const detail = useApi<any>(`/v1/projects/${id}`);
  const q = useApi<Data>(`/v1/repos/${id}/skills`);
  const [error, setError] = useState<ApiError | null>(null);
  if (q.isLoading || detail.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data!; const repo = detail.data?.repo;
  const can = { create: d.canManage, edit: d.canManage, delete: d.canManage, attach: d.canManage, restore: d.canManage };
  const toggle = async (role: string, skillId: string, off: boolean) => {
    setError(null);
    try { await api.put(`/v1/repos/${id}/skills/off`, { role, skillId, off }); await q.refetch(); } catch (e) { setError(e as ApiError); }
  };
  return (
    <>
      <PageHeader code="GIT-10" title={t('title')} subtitle={repo?.fullName} />
      {repo && <RepoTabs id={id!} canConfigure={repo.actions.includes('configure')} />}
      <Alert severity="info" sx={{ mb: 2, borderRadius: 1 }}>{t('note')}</Alert>
      {!d.canManage && <Typography color="text.secondary" sx={{ mb: 2 }}>{t('readOnly')}</Typography>}
      <Section title={t('projectSkills')}>
        <SkillList base={`/v1/repos/${id}/skills`} skills={d.skills} kinds={d.kinds} roles={d.roles} can={can} refetch={q.refetch} rolesOnEdit />
      </Section>
      <Section title={t('byAgent')}>
        {error && <ErrorState error={error} />}
        <Stack spacing={1.5}>
          {d.agents.map((a) => (
            <Box key={a.role} sx={(th) => ({ border: `1px solid ${th.palette.divider}`, borderRadius: 1, p: 1.5 })} data-agent={a.role}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <AgentAvatar avatar={a.avatar} name={a.name} size={28} />
                <Typography fontWeight={600}>{a.name}</Typography>
                {!a.enabled && <StatusChip tone="neutral" label={t('agentOff')} />}
              </Stack>
              {a.orgSkills.length === 0 && a.projectSkills.length === 0 && <Typography variant="body2" color="text.secondary">{t('none')}</Typography>}
              {a.orgSkills.map((s) => (
                <Stack key={s.id} direction="row" spacing={1} alignItems="center">
                  <Tooltip title={s.mandatory ? t('mandatory') : ''}>
                    <span>
                      <Switch size="small" checked={!s.off} disabled={!d.canManage || s.mandatory} onChange={(e) => toggle(a.role, s.id, !e.target.checked)}
                        inputProps={{ 'aria-label': `${a.name} · ${s.name}` }} />
                    </span>
                  </Tooltip>
                  <Typography variant="body2" sx={{ textDecoration: s.off ? 'line-through' : 'none' }}>{s.name} · v{s.currentVersion}</Typography>
                  <StatusChip tone="neutral" label={t('fromOrg')} />
                  {s.mandatory && <Lock fontSize="small" sx={{ opacity: 0.6 }} />}
                </Stack>
              ))}
              {a.projectSkills.map((sid) => {
                const s = d.skills.find((x) => x.id === sid);
                return s && (
                  <Stack key={sid} direction="row" spacing={1} alignItems="center" sx={{ pl: 1 }}>
                    <Typography variant="body2">{s.name} · v{s.currentVersion}</Typography>
                    <StatusChip tone="info" label={t('fromProject')} />
                  </Stack>
                );
              })}
            </Box>
          ))}
        </Stack>
      </Section>
    </>
  );
}
