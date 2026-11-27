import { Alert, Box, Button, Checkbox, FormControlLabel, FormGroup, MenuItem, Select, Stack, Switch, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { ErrorState, GlassButton, LoadingState, PageHeader, Section, StatusChip, formatTime } from '@prq/ui';
import { useTranslations } from '@prq/i18n';
import { useAction, useApi, useTz } from '@prq/api';

const CLASSES = ['pr_text', 'source', 'logs', 'screenshots', 'chat'] as const;

/** ADM-03 · /admin/providers — providers, default model per task, data sent, priority (fallback only to providers allowed the same data). */
export function Providers() {
  const t = useTranslations('admin.providers');
  const tc = useTranslations('common');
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
      <PageHeader code="ADM-03" title={t('title')} subtitle={t('subtitle')} />
      {edit.map((p, i) => (
        <Section key={p.id} title={p.name} actions={<Stack direction="row" spacing={0.5}><StatusChip tone={p.enabled ? 'success' : 'neutral'} label={p.enabled ? tc('enabled') : tc('disabled')} />{p.lastError && <StatusChip tone="error" label={t('recentError')} />}</Stack>}>
          <Stack spacing={1.25}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <Select size="small" value={p.kind} onChange={(e) => upd(i, { kind: e.target.value })} sx={{ minWidth: 160 }}><MenuItem value="anthropic">Anthropic (Claude)</MenuItem><MenuItem value="fixture">{t('fixture')}</MenuItem></Select>
              <TextField label={t('defaultModel')} value={p.defaultModel} onChange={(e) => upd(i, { defaultModel: e.target.value })} />
              <TextField label={t('priority')} type="number" value={p.priority} onChange={(e) => upd(i, { priority: Number(e.target.value) })} sx={{ maxWidth: 180 }} />
            </Stack>
            <TextField label={t('taskModels')} value={JSON.stringify(p.taskModels)} onChange={(e) => { try { upd(i, { taskModels: JSON.parse(e.target.value) }); } catch { /* keep typing */ } }} />
            <Box><Typography variant="body2" color="text.secondary">{t('dataAllowed')}</Typography>
              <FormGroup row>{CLASSES.map((k) => <FormControlLabel key={k} control={<Checkbox checked={p.dataClasses.includes(k)} onChange={(e) => upd(i, { dataClasses: e.target.checked ? [...p.dataClasses, k] : p.dataClasses.filter((x: string) => x !== k) })} />} label={t(`class.${k}`)} />)}</FormGroup></Box>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <TextField label={t('secret')} value={p.apiKeySecretRef ?? ''} onChange={(e) => upd(i, { apiKeySecretRef: e.target.value })} />
              <TextField label={t('inputPrice')} type="number" value={p.inputPricePerMTok} onChange={(e) => upd(i, { inputPricePerMTok: Number(e.target.value) })} />
              <TextField label={t('outputPrice')} type="number" value={p.outputPricePerMTok} onChange={(e) => upd(i, { outputPricePerMTok: Number(e.target.value) })} />
            </Stack>
            <FormControlLabel control={<Switch checked={p.enabled} onChange={(e) => upd(i, { enabled: e.target.checked })} />} label={t('enable')} />
            {p.lastError && <Alert severity="warning" sx={{ borderRadius: 1 }}>{t('lastError', { error: p.lastError })}</Alert>}
            <Typography variant="caption" color="text.secondary">{t('lastSuccess', { time: formatTime(p.lastSuccess, tz) })}</Typography>
            <Box><GlassButton disabled={save.isPending} onClick={() => save.mutate(p)}>{t('save', { name: p.name })}</GlassButton></Box>
          </Stack>
        </Section>
      ))}
      <Button onClick={() => setEdit([...edit, { id: undefined, name: t('newName'), kind: 'anthropic', defaultModel: 'claude-opus-5-5', taskModels: {}, dataClasses: ['pr_text'], priority: 5, enabled: false, apiKeySecretRef: '', inputPricePerMTok: 4, outputPricePerMTok: 20 }])}>{t('add')}</Button>
      {save.error && <ErrorState error={save.error} />}
      <Section title={t('rolesTitle')}>
        {q.data.roles.map((r: any) => <Typography key={r.name} variant="body2" sx={{ mb: 0.5 }}><b>{r.name}</b> ({r.promptVersion}){t('roleLine', { data: r.dataClasses.join(', '), tools: r.tools.join(', '), tokens: r.maxTokens, calls: r.maxToolCalls, seconds: r.timeoutSeconds })}</Typography>)}
      </Section>
    </>
  );
}
