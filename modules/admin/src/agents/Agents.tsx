import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Autocomplete, Box, Button, Chip, FormControl, FormControlLabel, IconButton, InputLabel, MenuItem, Select,
  Stack, Switch, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';
import Lock from '@mui/icons-material/Lock';
import Upload from '@mui/icons-material/Upload';
import { useEffect, useMemo, useState } from 'react';
import { AgentAvatar, ErrorState, GlassButton, LoadingState, PageHeader, Section, StatusChip } from '@prq/ui';
import { useTranslations } from '@prq/i18n';
import { api, useApi, type ApiError } from '@prq/api';
import { ModelPicker, modelKind, priceOf, usd, type Model, type Preset, type Usage } from '../Providers';

type Provider = { id: string; name: string; kind: string; defaultModel: string; enabled: boolean; dataClasses: string[] };
type SkillRef = { id: string; name: string; kind: string; currentVersion: number; mandatory: boolean };
type Agent = {
  role: string; name: string; avatar: string; description?: string | null; persona?: string | null; providerId?: string | null; model?: string | null;
  enabled: boolean; groupId?: string | null; effective?: { providerId: string; providerName: string; model: string } | null;
  locked: { promptVersion: string; dataClasses: string[]; tools: string[]; maxTokens: number; maxToolCalls: number; timeoutSeconds: number; outputContract: { name: string; schema: unknown }[] };
  skills: SkillRef[]; usage?: { calls: number; costUsd: number | null } | null;
};
type Group = { id: string; name: string; description?: string | null; sort: number };
type Can = { profile: boolean; persona: boolean; model: boolean; toggle: boolean; groups: boolean; skillsView: boolean; skillsAttach: boolean };
type AgentsData = { agents: Agent[]; groups: Group[]; providers: Provider[]; models: Model[]; presets: Preset[]; avatarPresets: string[]; demoMonth: Record<string, Usage>; can: Can };

const MAX_AVATAR = 200_000;

/** Monthly estimate of one agent on a provider and model (from the demo usage profile). */
function estimate(role: string, provider: Provider | undefined, model: string, d: AgentsData) {
  const u = d.demoMonth[role];
  if (!u || !provider) return 0;
  const pr = priceOf({ modelPrices: {}, inputPricePerMTok: 0, outputPricePerMTok: 0 }, model, { models: d.models } as any);
  return (u.input * pr.input + u.cacheWrite * pr.input * 1.25 + u.cacheRead * pr.cacheRead + u.output * pr.output) / 1_000_000;
}

/** ADM-11 · /admin/agents — the agents: profile, persona, model, on/off, groups and skills; what stays in code is shown read-only. */
export function AgentsPage() {
  const t = useTranslations('admin.agents');
  const q = useApi<AgentsData>('/v1/admin/agents');
  const skills = useApi<{ skills: SkillRef[] }>(q.data?.can.skillsView ? '/v1/admin/skills' : null);
  const [group, setGroup] = useState<string>('all');
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [newGroup, setNewGroup] = useState('');
  const [presetProvider, setPresetProvider] = useState('');
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data!;
  const run = async (f: () => Promise<unknown>) => { setError(null); setBusy(true); try { await f(); await q.refetch(); if (d.can.skillsView) await skills.refetch(); } catch (e) { setError(e as ApiError); } finally { setBusy(false); } };
  const shown = d.agents.filter((a) => group === 'all' || (group === 'none' ? !a.groupId : a.groupId === group));
  const byGroup = [...d.groups.map((g) => ({ id: g.id, name: g.name })), { id: 'none', name: t('noGroup') }]
    .map((g) => ({ ...g, agents: shown.filter((a) => (a.groupId ?? 'none') === g.id) }))
    .filter((g) => g.agents.length > 0);
  const presetTarget = d.providers.find((p) => p.id === (presetProvider || d.providers.find((x) => x.enabled && x.kind !== 'fixture')?.id || d.providers[0]?.id));

  return (
    <>
      <PageHeader code="ADM-11" title={t('title')} subtitle={t('subtitle')} />
      {error && <ErrorState error={error} />}
      <Section title={t('groupsTitle')}>
        <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" role="tablist" aria-label={t('groupsTitle')}>
          {[{ id: 'all', name: t('allGroups') }, ...d.groups, { id: 'none', name: t('noGroup') }].map((g) => (
            <Chip key={g.id} role="tab" aria-selected={group === g.id} color={group === g.id ? 'primary' : 'default'} variant={group === g.id ? 'filled' : 'outlined'}
              label={`${g.name} · ${d.agents.filter((a) => g.id === 'all' || (g.id === 'none' ? !a.groupId : a.groupId === g.id)).length}`} onClick={() => setGroup(g.id)}
              onDelete={d.can.groups && g.id !== 'all' && g.id !== 'none' ? () => { if (window.confirm(t('deleteGroup', { name: g.name }))) void run(() => api.delete(`/v1/admin/agent-groups/${g.id}`)); } : undefined} data-testid={`group-${g.id}`} />
          ))}
        </Stack>
        {d.can.groups && (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 1.5 }}>
            <TextField size="small" label={t('newGroup')} value={newGroup} onChange={(e) => setNewGroup(e.target.value)} inputProps={{ maxLength: 80, 'data-testid': 'new-agent-group' }} />
            <GlassButton sx={{ whiteSpace: 'nowrap', flexShrink: 0 }} disabled={!newGroup.trim() || busy} onClick={() => run(async () => { await api.post('/v1/admin/agent-groups', { name: newGroup, sort: d.groups.length }); setNewGroup(''); })}>{t('addGroup')}</GlassButton>
          </Stack>
        )}
      </Section>

      {d.can.model && presetTarget && (
        <Section title={t('presetTitle')}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('presetHelp')}</Typography>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1} alignItems={{ md: 'center' }}>
            <FormControl size="small" sx={{ minWidth: 220 }}>
              <InputLabel id="preset-provider">{t('provider')}</InputLabel>
              <Select labelId="preset-provider" label={t('provider')} value={presetTarget.id} onChange={(e) => setPresetProvider(String(e.target.value))}>
                {d.providers.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
              </Select>
            </FormControl>
            <ToggleButtonGroup exclusive size="small" value={null} sx={{ flexWrap: 'wrap' }} onChange={(_, v) => v && run(() => api.post('/v1/admin/agents/preset', { providerId: presetTarget.id, preset: v }))}>
              {d.presets.filter((s) => (s.kind ?? 'anthropic') === modelKind(presetTarget.kind)).map((s) => {
                const cost = d.agents.reduce((a, ag) => a + estimate(ag.role, presetTarget, s.taskModels[ag.role] ?? s.defaultModel, d), 0);
                return (
                  <ToggleButton key={s.id} value={s.id} disabled={busy} sx={{ textTransform: 'none', flexDirection: 'column', alignItems: 'flex-start', px: 1.5 }}>
                    <Typography variant="body2" fontWeight={600}>{t(`preset.${s.id}` as any)}</Typography>
                    <Typography variant="caption" color="text.secondary">{t('perMonth', { cost: usd(cost) })}</Typography>
                  </ToggleButton>
                );
              })}
            </ToggleButtonGroup>
          </Stack>
        </Section>
      )}

      {byGroup.map((g) => (
        <Section key={g.id} title={g.name}>
          <Stack spacing={1}>
            {g.agents.map((a) => <AgentCard key={a.role} agent={a} d={d} allSkills={skills.data?.skills ?? []} busy={busy} run={run} />)}
          </Stack>
        </Section>
      ))}
    </>
  );
}

function AgentCard({ agent, d, allSkills, busy, run }: { agent: Agent; d: AgentsData; allSkills: SkillRef[]; busy: boolean; run: (f: () => Promise<unknown>) => Promise<void> }) {
  const t = useTranslations('admin.agents');
  const tr = useTranslations('admin.providers.role');
  const tcl = useTranslations('admin.providers.class');
  const [v, setV] = useState(agent);
  const [skillIds, setSkillIds] = useState<string[]>(agent.skills.map((s) => s.id));
  const [avatarError, setAvatarError] = useState(false);
  useEffect(() => { setV(agent); setSkillIds(agent.skills.map((s) => s.id)); }, [agent]);
  const provider = d.providers.find((p) => p.id === v.providerId);
  const allowedProviders = d.providers.filter((p) => agent.locked.dataClasses.every((c) => p.dataClasses.includes(c)));
  const models = useMemo(() => d.models.filter((m) => (m.kind ?? 'anthropic') === modelKind(provider?.kind ?? 'anthropic')), [d.models, provider?.kind]);
  const dirty = JSON.stringify([v.name, v.avatar, v.description ?? '', v.persona ?? '', v.providerId ?? null, v.model ?? null, v.enabled, v.groupId ?? null])
    !== JSON.stringify([agent.name, agent.avatar, agent.description ?? '', agent.persona ?? '', agent.providerId ?? null, agent.model ?? null, agent.enabled, agent.groupId ?? null]);
  const skillsDirty = skillIds.join() !== agent.skills.map((s) => s.id).join();
  const save = () => run(() => api.put(`/v1/admin/agents/${agent.role}`, {
    name: v.name, avatar: v.avatar, description: v.description, persona: v.persona, providerId: v.providerId ?? null, model: v.providerId ? v.model : null, enabled: v.enabled, groupId: v.groupId ?? null,
  }));
  const upload = (file: File | undefined) => {
    setAvatarError(false);
    if (!file) return;
    if (file.size > MAX_AVATAR || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) { setAvatarError(true); return; }
    const r = new FileReader();
    r.onload = () => setV({ ...v, avatar: String(r.result) });
    r.readAsDataURL(file);
  };
  const effective = agent.effective;
  return (
    <Accordion disableGutters variant="outlined" sx={{ borderRadius: 1, '&:before': { display: 'none' } }} data-agent={agent.role}>
      <AccordionSummary expandIcon={<ExpandMore />}>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ width: '100%', minWidth: 0 }}>
          <AgentAvatar avatar={agent.avatar} name={agent.name} />
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography fontWeight={600} noWrap>{agent.name}</Typography>
            <Typography variant="caption" color="text.secondary" display="block" noWrap>{tr(agent.role as any)} · {effective ? `${effective.providerName} · ${effective.model}` : t('noProvider')}</Typography>
          </Box>
          {!agent.enabled && <StatusChip tone="neutral" label={t('off')} />}
          {agent.usage && <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>{agent.usage.costUsd == null ? t('usageCalls', { calls: agent.usage.calls }) : t('usage', { calls: agent.usage.calls, cost: usd(agent.usage.costUsd) })}</Typography>}
        </Stack>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={2}>
          {/* Profile */}
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>{t('profile')}</Typography>
            <Stack spacing={1.5}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                <TextField size="small" label={t('name')} value={v.name} disabled={!d.can.profile} onChange={(e) => setV({ ...v, name: e.target.value })} inputProps={{ maxLength: 80 }} sx={{ width: { xs: '100%', sm: 260 }, flexShrink: 0 }} />
                <TextField size="small" label={t('description')} value={v.description ?? ''} disabled={!d.can.profile} onChange={(e) => setV({ ...v, description: e.target.value })} inputProps={{ maxLength: 500 }} sx={{ flex: 1, minWidth: 0 }} />
              </Stack>
              <Box>
                <Typography variant="caption" color="text.secondary">{t('avatar')}</Typography>
                <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap" alignItems="center" sx={{ mt: 0.5 }} role="radiogroup" aria-label={t('avatar')}>
                  {d.avatarPresets.map((k) => (
                    <IconButton key={k} size="small" role="radio" aria-checked={v.avatar === `preset:${k}`} aria-label={k} disabled={!d.can.profile}
                      onClick={() => setV({ ...v, avatar: `preset:${k}` })} sx={{ p: 0.25, outline: v.avatar === `preset:${k}` ? '2px solid' : 'none', outlineColor: 'primary.main' }}>
                      <AgentAvatar avatar={`preset:${k}`} name={k} size={32} />
                    </IconButton>
                  ))}
                  {v.avatar.startsWith('data:') && <Box sx={{ outline: '2px solid', outlineColor: 'primary.main', borderRadius: '50%' }}><AgentAvatar avatar={v.avatar} name={v.name} size={32} /></Box>}
                  {d.can.profile && (
                    <Button size="small" component="label" startIcon={<Upload />}>
                      {t('upload')}
                      <input hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => upload(e.target.files?.[0])} />
                    </Button>
                  )}
                </Stack>
                {avatarError && <Typography variant="caption" color="error">{t('avatarTooBig')}</Typography>}
              </Box>
            </Stack>
          </Box>

          {/* Persona */}
          <Box>
            <Typography variant="subtitle2">{t('persona')}</Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.75 }}>{t('personaHelp')}</Typography>
            <TextField fullWidth multiline minRows={2} maxRows={8} size="small" value={v.persona ?? ''} disabled={!d.can.persona} placeholder={t('personaPlaceholder')}
              onChange={(e) => setV({ ...v, persona: e.target.value })} inputProps={{ maxLength: 4000, 'aria-label': t('persona') }} />
          </Box>

          {/* Model */}
          <Box>
            <Typography variant="subtitle2">{t('model')}</Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.75 }}>{t('modelHelp')}</Typography>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1}>
              <FormControl size="small" sx={{ minWidth: 220 }} disabled={!d.can.model}>
                <InputLabel id={`p-${agent.role}`}>{t('provider')}</InputLabel>
                <Select labelId={`p-${agent.role}`} label={t('provider')} value={v.providerId ?? ''} onChange={(e) => {
                  const p = d.providers.find((x) => x.id === e.target.value);
                  setV({ ...v, providerId: p?.id ?? null, model: p ? (v.model && (d.models.find((m) => m.id === v.model)?.kind ?? 'anthropic') === modelKind(p.kind) ? v.model : p.defaultModel) : null });
                }}>
                  <MenuItem value=""><em>{t('providerOrder')}</em></MenuItem>
                  {d.providers.map((p) => <MenuItem key={p.id} value={p.id} disabled={!allowedProviders.includes(p)}>{p.name}{allowedProviders.includes(p) ? '' : ` · ${t('notAllowed')}`}</MenuItem>)}
                </Select>
              </FormControl>
              {provider && d.can.model && <ModelPicker label={t('model')} value={v.model ?? provider.defaultModel} models={models} onChange={(m) => setV({ ...v, model: m })} />}
              {provider && !d.can.model && <Typography variant="body2" sx={{ alignSelf: 'center' }}>{v.model}</Typography>}
            </Stack>
            {provider && v.model && <Typography variant="caption" color="text.secondary">{t('estimate', { cost: usd(estimate(agent.role, provider, v.model, d)) })}</Typography>}
          </Box>

          {/* Group and on/off */}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
            <FormControl size="small" sx={{ minWidth: 220 }} disabled={!d.can.groups}>
              <InputLabel id={`g-${agent.role}`}>{t('group')}</InputLabel>
              <Select labelId={`g-${agent.role}`} label={t('group')} value={v.groupId ?? ''} onChange={(e) => setV({ ...v, groupId: e.target.value ? String(e.target.value) : null })}>
                <MenuItem value=""><em>{t('noGroup')}</em></MenuItem>
                {d.groups.map((g) => <MenuItem key={g.id} value={g.id}>{g.name}</MenuItem>)}
              </Select>
            </FormControl>
            <Tooltip title={v.enabled ? t('offWarning') : ''}>
              <FormControlLabel disabled={!d.can.toggle} control={<Switch checked={v.enabled} onChange={(e) => setV({ ...v, enabled: e.target.checked })} />} label={v.enabled ? t('on') : t('off')} />
            </Tooltip>
          </Stack>
          {!v.enabled && agent.enabled && <Alert severity="warning" sx={{ borderRadius: 1 }}>{t('offWarning')}</Alert>}
          <Box><GlassButton disabled={!dirty || busy} onClick={save} data-testid={`save-agent-${agent.role}`}>{t('save')}</GlassButton></Box>

          {/* Skills */}
          {d.can.skillsView && (
            <Box>
              <Typography variant="subtitle2">{t('skills')}</Typography>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.75 }}>{t('skillsHelp')}</Typography>
              <Autocomplete multiple size="small" disabled={!d.can.skillsAttach} options={allSkills.map((s) => s.id)} value={skillIds}
                getOptionLabel={(id) => { const s = allSkills.find((x) => x.id === id) ?? agent.skills.find((x) => x.id === id); return s ? `${s.name} · v${s.currentVersion}` : id; }}
                onChange={(_, ids) => setSkillIds(ids)} renderInput={(p) => <TextField {...p} label={t('skills')} />} />
              {d.can.skillsAttach && <Button size="small" sx={{ mt: 1 }} disabled={!skillsDirty || busy} onClick={() => run(() => api.put(`/v1/admin/agents/${agent.role}/skills`, { skillIds }))}>{t('saveSkills')}</Button>}
            </Box>
          )}

          {/* Locked in code */}
          <Box sx={(th) => ({ border: `1px dashed ${th.palette.divider}`, borderRadius: 1, p: 1.5 })} data-testid={`locked-${agent.role}`}>
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.75 }}><Lock fontSize="small" /><Typography variant="subtitle2">{t('locked')}</Typography></Stack>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>{t('lockedHelp')}</Typography>
            <Stack spacing={0.5}>
              <Typography variant="body2">{t('lockedData')}: {agent.locked.dataClasses.map((c) => tcl(c as any)).join(', ')}</Typography>
              <Typography variant="body2">{t('lockedTools')}: {agent.locked.tools.length ? agent.locked.tools.join(', ') : '—'}</Typography>
              <Typography variant="body2">{t('lockedLimits', { tokens: agent.locked.maxTokens, calls: agent.locked.maxToolCalls, seconds: agent.locked.timeoutSeconds })}</Typography>
              <Typography variant="body2">{t('lockedPrompt', { version: agent.locked.promptVersion })}</Typography>
              {agent.locked.outputContract.map((c) => (
                <details key={c.name}>
                  <summary style={{ cursor: 'pointer' }}><Typography component="span" variant="body2">{t('lockedContract', { name: c.name })}</Typography></summary>
                  <Box component="pre" sx={{ fontSize: 12, overflowX: 'auto', maxHeight: 300, bgcolor: 'action.hover', p: 1, borderRadius: 1 }}>{JSON.stringify(c.schema, null, 2)}</Box>
                </details>
              ))}
            </Stack>
          </Box>
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
