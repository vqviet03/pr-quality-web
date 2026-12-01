import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Autocomplete, Box, Button, Checkbox, FormControlLabel, FormGroup, MenuItem, Select,
  Stack, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { ErrorState, GlassButton, LoadingState, PageHeader, Section, StatusChip, formatTime } from '@prq/ui';
import { useTranslations } from '@prq/i18n';
import { useAction, useApi, useTz } from '@prq/api';

const CLASSES = ['pr_text', 'source', 'logs', 'screenshots', 'chat'] as const;

type Price = { input: number; output: number; cacheRead: number };
type Model = { id: string; label: string; tier: string; kind?: string; price: Price & { longPromptThreshold?: number | null } };
type Preset = { id: string; defaultModel: string; taskModels: Record<string, string>; kind?: string };
type Usage = { input: number; output: number; cacheWrite: number; cacheRead: number };
type Catalog = { models: Model[]; presets: Preset[]; cacheWriteFactor: number; roles: string[]; usage: { source: 'demo' | 'last_30_days'; perRole: Record<string, Usage> } };

/** Models and presets of a provider kind (the dev fixture provider uses the Claude list). */
const modelKind = (providerKind: string) => (providerKind === 'gemini' ? 'gemini' : 'anthropic');
const DEFAULT_SECRET: Record<string, string> = { anthropic: 'anthropic-api-key', gemini: 'gemini-api-key' };

const usd = (n: number) => (n < 1 ? `$${n.toFixed(2)}` : `$${n.toFixed(n < 100 ? 1 : 0)}`);

/** Price of a model for this provider: the staff override, else the list price, else the provider's fallback price. */
function priceOf(p: any, model: string, catalog: Catalog): Price {
  const o = p.modelPrices?.[model];
  if (o) return o;
  const m = catalog.models.find((x) => x.id === model);
  if (m) return m.price;
  return { input: p.inputPricePerMTok, output: p.outputPricePerMTok, cacheRead: p.inputPricePerMTok / 10 };
}

function monthlyCost(p: any, catalog: Catalog) {
  return catalog.roles.map((role) => {
    const u = catalog.usage.perRole[role] ?? { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 };
    const model = p.taskModels?.[role] || p.defaultModel;
    const pr = priceOf(p, model, catalog);
    const cost = (u.input * pr.input + u.cacheWrite * pr.input * catalog.cacheWriteFactor + u.cacheRead * pr.cacheRead + u.output * pr.output) / 1_000_000;
    return { role, model, cost };
  });
}

function ModelPicker({ value, models, label, onChange }: { value: string; models: Model[]; label: string; onChange: (v: string) => void }) {
  const t = useTranslations('admin.providers');
  return (
    <Autocomplete
      freeSolo size="small" options={models.map((m) => m.id)} value={value} sx={{ minWidth: 240, flex: 1 }}
      onChange={(_, v) => v && onChange(String(v))}
      onInputChange={(_, v, reason) => reason === 'input' && onChange(v)}
      renderOption={(props, id) => {
        const m = models.find((x) => x.id === id)!;
        const { key, ...rest } = props as any;
        return (
          <li key={key} {...rest}>
            <Stack sx={{ width: '100%' }}>
              <Typography variant="body2">{m.label}</Typography>
              <Typography variant="caption" color="text.secondary">{t('pricePair', { input: m.price.input, output: m.price.output })} · {t(`tier.${m.tier}`)}</Typography>
            </Stack>
          </li>
        );
      }}
      renderInput={(params) => <TextField {...params} label={label} helperText={models.some((m) => m.id === value) ? undefined : t('customModel')} />}
    />
  );
}

/** How much repository code a review may send besides the diff, and how often the reviewer may read more itself. */
function ReviewContextSettings() {
  const t = useTranslations('admin.providers.context');
  const q = useApi<{ reviewContextTokens: number; reviewToolCalls: number; defaults: { reviewContextTokens: number; reviewToolCalls: number } }>('/v1/admin/ai/settings');
  const save = useAction<any>('put', '/v1/admin/ai/settings', ['/v1/admin/ai/settings']);
  const [v, setV] = useState<{ reviewContextTokens: number; reviewToolCalls: number } | null>(null);
  useEffect(() => { if (q.data) setV({ reviewContextTokens: q.data.reviewContextTokens, reviewToolCalls: q.data.reviewToolCalls }); }, [q.data]);
  if (q.isLoading || !v) return null;
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <Section title={t('title')}>
      <Stack spacing={1.5}>
        <Typography variant="body2" color="text.secondary">{t('help')}</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField id="ctx-tokens" size="small" type="number" label={t('tokens')} value={v.reviewContextTokens} inputProps={{ min: 0, max: 200000, step: 1000 }}
            onChange={(e) => setV({ ...v, reviewContextTokens: Number(e.target.value) })} helperText={t('tokensHelp', { value: q.data!.defaults.reviewContextTokens })} />
          <TextField id="ctx-tools" size="small" type="number" label={t('tools')} value={v.reviewToolCalls} inputProps={{ min: 0, max: 12 }}
            onChange={(e) => setV({ ...v, reviewToolCalls: Number(e.target.value) })} helperText={t('toolsHelp', { value: q.data!.defaults.reviewToolCalls })} />
        </Stack>
        <Typography variant="caption" color="text.secondary">{t('cache')}</Typography>
        <Box><GlassButton disabled={save.isPending} onClick={() => save.mutate(v)}>{t('save')}</GlassButton></Box>
        {save.isSuccess && <Alert severity="success" sx={{ borderRadius: 1 }}>{t('saved')}</Alert>}
        {save.error && <ErrorState error={save.error} />}
      </Stack>
    </Section>
  );
}

/** ADM-03 · /admin/providers — models per task, presets with a monthly estimate, prices, data allowed, fallback order. */
export function Providers() {
  const t = useTranslations('admin.providers');
  const tc = useTranslations('common');
  const tz = useTz();
  const q = useApi<any>('/v1/admin/providers');
  const cat = useApi<Catalog>('/v1/admin/ai/catalog');
  const save = useAction<any>('put', (b) => `/v1/admin/providers/${b.id ?? '00000000-0000-0000-0000-000000000000'}`, ['/v1/admin/providers', '/v1/admin/ai/catalog']);
  const [edit, setEdit] = useState<any[]>([]);
  useEffect(() => { if (q.data) setEdit(q.data.providers.map((p: any) => ({ ...p, modelPrices: p.modelPrices ?? {} }))); }, [q.data]);
  const catalog = cat.data;
  const models = useMemo(() => catalog?.models ?? [], [catalog]);
  if (q.isLoading || cat.isLoading) return <LoadingState />;
  if (q.error || cat.error || !catalog) return <ErrorState error={q.error ?? cat.error} />;
  const upd = (i: number, patch: any) => setEdit(edit.map((p, k) => (k === i ? { ...p, ...patch } : p)));
  const presetsFor = (p: any) => catalog.presets.filter((s) => (s.kind ?? 'anthropic') === modelKind(p.kind));
  const modelsFor = (p: any) => models.filter((m) => (m.kind ?? 'anthropic') === modelKind(p.kind));
  const presetOf = (p: any) => presetsFor(p).find((s) => s.defaultModel === p.defaultModel && catalog.roles.every((r) => (p.taskModels?.[r] || p.defaultModel) === s.taskModels[r]))?.id ?? null;
  // Switching the kind picks that kind's cheapest preset and its usual secret name (unless a custom secret was set).
  const changeKind = (i: number, p: any, kind: string) => {
    const s = catalog.presets.find((x) => (x.kind ?? 'anthropic') === modelKind(kind) && x.id === 'economy');
    const secret = Object.values(DEFAULT_SECRET).includes(p.apiKeySecretRef) || !p.apiKeySecretRef ? DEFAULT_SECRET[modelKind(kind)] : p.apiKeySecretRef;
    upd(i, { kind, apiKeySecretRef: secret, ...(s && modelKind(kind) !== modelKind(p.kind) ? { defaultModel: s.defaultModel, taskModels: { ...s.taskModels } } : {}) });
  };
  const usedModels = (p: any) => Array.from(new Set([p.defaultModel, ...catalog.roles.map((r) => p.taskModels?.[r] || p.defaultModel)])).filter(Boolean) as string[];

  return (
    <>
      <PageHeader code="ADM-03" title={t('title')} subtitle={t('subtitle')} />
      {edit.map((p, i) => {
        const rows = monthlyCost(p, catalog);
        const total = rows.reduce((s, r) => s + r.cost, 0);
        const preset = presetOf(p);
        return (
          <Section key={p.id ?? `new-${i}`} title={p.name} actions={<Stack direction="row" spacing={0.5}><StatusChip tone={p.enabled ? 'success' : 'neutral'} label={p.enabled ? tc('enabled') : tc('disabled')} />{p.lastError && <StatusChip tone="error" label={t('recentError')} />}</Stack>}>
            <Stack spacing={1.5}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
                <Select size="small" value={p.kind} onChange={(e) => changeKind(i, p, e.target.value)} sx={{ minWidth: 180 }} inputProps={{ 'data-testid': `provider-kind-${i}` }}><MenuItem value="anthropic">Anthropic (Claude)</MenuItem><MenuItem value="gemini">Google (Gemini)</MenuItem><MenuItem value="fixture">{t('fixture')}</MenuItem></Select>
                <TextField size="small" label={t('priority')} type="number" value={p.priority} onChange={(e) => upd(i, { priority: Number(e.target.value) })} sx={{ maxWidth: 180 }} />
                <FormControlLabel control={<Switch checked={p.enabled} onChange={(e) => upd(i, { enabled: e.target.checked })} />} label={t('enable')} />
              </Stack>

              {p.kind === 'gemini' && <Alert severity="info" sx={{ borderRadius: 1 }}>{t('geminiHelp', { secret: p.apiKeySecretRef || DEFAULT_SECRET.gemini })}</Alert>}
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 0.75 }}>{t('presetTitle')}</Typography>
                <ToggleButtonGroup exclusive size="small" value={preset} onChange={(_, v) => {
                  const s = presetsFor(p).find((x) => x.id === v);
                  if (s) upd(i, { defaultModel: s.defaultModel, taskModels: { ...s.taskModels } });
                }} sx={{ flexWrap: 'wrap' }}>
                  {presetsFor(p).map((s) => {
                    const cost = monthlyCost({ ...p, defaultModel: s.defaultModel, taskModels: s.taskModels }, catalog).reduce((a, r) => a + r.cost, 0);
                    return (
                      <ToggleButton key={s.id} value={s.id} sx={{ textTransform: 'none', alignItems: 'flex-start', flexDirection: 'column', px: 1.5 }}>
                        <Typography variant="body2" fontWeight={600}>{t(`preset.${s.id}.name`)}</Typography>
                        <Typography variant="caption" color="text.secondary">{t(`${modelKind(p.kind) === 'gemini' ? 'presetGemini' : 'preset'}.${s.id}.desc` as any)} · {t('perMonth', { cost: usd(cost) })}</Typography>
                      </ToggleButton>
                    );
                  })}
                </ToggleButtonGroup>
                {!preset && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>{t('customMix')}</Typography>}
              </Box>

              <ModelPicker label={t('defaultModel')} value={p.defaultModel} models={modelsFor(p)} onChange={(v) => upd(i, { defaultModel: v })} />

              <Box sx={{ overflowX: 'auto' }}>
                <Table size="small">
                  <TableHead><TableRow><TableCell>{t('task')}</TableCell><TableCell>{t('model')}</TableCell><TableCell align="right">{t('estimate')}</TableCell></TableRow></TableHead>
                  <TableBody>
                    {rows.map((r) => (
                      <TableRow key={r.role}>
                        <TableCell sx={{ minWidth: 160 }}><Typography variant="body2">{t(`role.${r.role}`)}</Typography></TableCell>
                        <TableCell sx={{ minWidth: 260 }}><ModelPicker label={t('model')} value={p.taskModels?.[r.role] || p.defaultModel} models={modelsFor(p)} onChange={(v) => upd(i, { taskModels: { ...p.taskModels, [r.role]: v } })} /></TableCell>
                        <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{usd(r.cost)}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow>
                      <TableCell colSpan={2}><b>{t('total')}</b></TableCell>
                      <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}><b>{usd(total)}</b></TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </Box>
              <Typography variant="caption" color="text.secondary">{catalog.usage.source === 'demo' ? t('estimateDemo') : t('estimateOwn')}</Typography>

              <Accordion disableGutters variant="outlined" sx={{ borderRadius: 1, '&:before': { display: 'none' } }}>
                <AccordionSummary expandIcon={<span aria-hidden>▾</span>}><Typography variant="body2">{t('advanced')}</Typography></AccordionSummary>
                <AccordionDetails>
                  <Stack spacing={1.5}>
                    <Typography variant="body2" color="text.secondary">{t('pricesHelp')}</Typography>
                    {usedModels(p).map((m) => {
                      const pr = priceOf(p, m, catalog);
                      const set = (patch: Partial<Price>) => upd(i, { modelPrices: { ...p.modelPrices, [m]: { ...pr, ...patch } } });
                      return (
                        <Stack key={m} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
                          <Typography variant="body2" sx={{ minWidth: 180, fontFamily: 'monospace' }}>{m}</Typography>
                          <TextField size="small" label={t('inputPrice')} type="number" value={pr.input} onChange={(e) => set({ input: Number(e.target.value) })} />
                          <TextField size="small" label={t('outputPrice')} type="number" value={pr.output} onChange={(e) => set({ output: Number(e.target.value) })} />
                          <TextField size="small" label={t('cacheReadPrice')} type="number" value={pr.cacheRead} onChange={(e) => set({ cacheRead: Number(e.target.value) })} />
                          {p.modelPrices?.[m] && <Button size="small" onClick={() => { const { [m]: _, ...rest } = p.modelPrices; upd(i, { modelPrices: rest }); }}>{t('listPrice')}</Button>}
                        </Stack>
                      );
                    })}
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                      <TextField size="small" label={t('fallbackInput')} type="number" value={p.inputPricePerMTok} onChange={(e) => upd(i, { inputPricePerMTok: Number(e.target.value) })} />
                      <TextField size="small" label={t('fallbackOutput')} type="number" value={p.outputPricePerMTok} onChange={(e) => upd(i, { outputPricePerMTok: Number(e.target.value) })} />
                    </Stack>
                    <TextField size="small" label={t('secret')} value={p.apiKeySecretRef ?? ''} onChange={(e) => upd(i, { apiKeySecretRef: e.target.value })} helperText={t('secretHelp')} />
                    <Box><Typography variant="body2" color="text.secondary">{t('dataAllowed')}</Typography>
                      <FormGroup row>{CLASSES.map((k) => <FormControlLabel key={k} control={<Checkbox checked={p.dataClasses.includes(k)} onChange={(e) => upd(i, { dataClasses: e.target.checked ? [...p.dataClasses, k] : p.dataClasses.filter((x: string) => x !== k) })} />} label={t(`class.${k}`)} />)}</FormGroup></Box>
                  </Stack>
                </AccordionDetails>
              </Accordion>

              {p.lastError && <Alert severity="warning" sx={{ borderRadius: 1 }}>{t('lastError', { error: p.lastError })}</Alert>}
              <Typography variant="caption" color="text.secondary">{t('lastSuccess', { time: formatTime(p.lastSuccess, tz) })}</Typography>
              <Box><GlassButton disabled={save.isPending} onClick={() => save.mutate(p)}>{t('save', { name: p.name })}</GlassButton></Box>
            </Stack>
          </Section>
        );
      })}
      <Button onClick={() => {
        const s = catalog.presets[0];
        setEdit([...edit, { id: undefined, name: t('newName'), kind: 'anthropic', defaultModel: s.defaultModel, taskModels: { ...s.taskModels }, modelPrices: {}, dataClasses: ['pr_text'], priority: 5, enabled: false, apiKeySecretRef: 'anthropic-api-key', inputPricePerMTok: 0.1, outputPricePerMTok: 0.5 }]);
      }}>{t('add')}</Button>
      {save.isSuccess && <Alert severity="success" sx={{ borderRadius: 1, mt: 1 }}>{t('saved')}</Alert>}
      {save.error && <ErrorState error={save.error} />}
      <ReviewContextSettings />
      <Section title={t('rolesTitle')}>
        {q.data.roles.map((r: any) => <Typography key={r.name} variant="body2" sx={{ mb: 0.5 }}><b>{t(`role.${r.name}`)}</b> ({r.promptVersion}){t('roleLine', { data: r.dataClasses.join(', '), tools: r.tools.join(', '), tokens: r.maxTokens, calls: r.maxToolCalls, seconds: r.timeoutSeconds })}</Typography>)}
      </Section>
    </>
  );
}
