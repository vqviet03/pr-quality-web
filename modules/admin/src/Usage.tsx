import { Box, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { AgentIdentity, agentIdentities, ErrorState, GlassButton, LoadingState, PageHeader, Section, StatusChip, formatTime } from '@prq/ui';
import { useFormatter, useTranslations } from '@prq/i18n';
import { useAction, useApi, useTz } from '@prq/api';


/** ADM-04 · /admin/usage — monthly usage, cost by model/repo, quotas and recent agent runs (model, prompt, cost). */
export function UsagePage() {
  const t = useTranslations('admin.usage');
  const f = useFormatter();
  const tz = useTz();
  const kind = (k: string) => (t.has(`kind.${k}` as any) ? t(`kind.${k}` as any) : k);
  const num = (n: unknown) => f.number(Number(n));
  const q = useApi<any>('/v1/admin/usage');
  const save = useAction<any[]>('put', '/v1/admin/quotas', ['/v1/admin/usage']);
  const [quotas, setQuotas] = useState<any[]>([]);
  useEffect(() => { if (q.data) setQuotas(q.data.quotas.map((x: any) => ({ kind: x.kind, limit: x.limit, repoId: x.repoId, repo: x.repo, used: x.used }))); }, [q.data]);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data;
  const max = Math.max(0.0001, ...d.daily.map((x: any) => x.tokens));
  return (
    <>
      <PageHeader code="ADM-04" title={t('title')} subtitle={t('since', { time: formatTime(d.from, tz) })} />
      <Section title={t('totals')}>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">{d.totals.map((x: any) => <StatusChip key={x.kind} tone="info" label={`${kind(x.kind)}: ${num(x.quantity)} · $${Number(x.costUsd).toFixed(4)}`} />)}</Stack>
        <Box role="img" aria-label={t('chart')} sx={{ display: 'flex', alignItems: 'flex-end', gap: 0.5, height: 90, mt: 2 }}>
          {d.daily.map((x: any) => <Box key={x.day} title={t('dayTip', { day: x.day.slice(0, 10), tokens: num(x.tokens) })} sx={(t) => ({ flex: 1, maxWidth: 28, height: `${Math.max(4, (x.tokens / max) * 90)}px`, bgcolor: t.palette.prq.primaryInk, borderRadius: '4px 4px 0 0' })} />)}
        </Box>
      </Section>
      <Section title={t('quotas')}>
        {quotas.map((x, i) => (
          <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} sx={{ mb: 1 }}>
            <Typography sx={{ flex: 1 }}>{kind(x.kind)}{x.repo ? ` · ${x.repo}` : t('orgWide')}</Typography>
            <Typography variant="body2" color={x.used >= x.limit ? 'error.main' : 'text.secondary'}>{t('used', { value: num(x.used) })}</Typography>
            <TextField label={t('limit')} type="number" value={x.limit} onChange={(e) => setQuotas(quotas.map((y, k) => (k === i ? { ...y, limit: Number(e.target.value) } : y)))} sx={{ maxWidth: 180 }} />
          </Stack>
        ))}
        <GlassButton onClick={() => save.mutate(quotas.map(({ kind, limit, repoId }) => ({ kind, limit, repoId })))}>{t('saveQuotas')}</GlassButton>
        {save.error && <ErrorState error={save.error} />}
      </Section>
      <Section title={t('byModel')}>
        <Box sx={{ overflowX: 'auto' }}><Table size="small"><TableHead><TableRow><TableCell>{t('provider')}</TableCell><TableCell>{t('model')}</TableCell><TableCell align="right">{t('calls')}</TableCell><TableCell align="right">{t('tokens')}</TableCell><TableCell align="right">{t('usd')}</TableCell></TableRow></TableHead>
          <TableBody>{d.byModel.map((m: any, i: number) => <TableRow key={i}><TableCell>{m.provider}</TableCell><TableCell>{m.model}</TableCell><TableCell align="right">{m.calls}</TableCell><TableCell align="right">{num(m.tokens)}</TableCell><TableCell align="right">{Number(m.costUsd).toFixed(4)}</TableCell></TableRow>)}</TableBody></Table></Box>
      </Section>
      <Section title={t('agentRuns')}>
        <Box sx={{ overflowX: 'auto' }}><Table size="small"><TableHead><TableRow><TableCell>{t('time')}</TableCell><TableCell>{t('role')}</TableCell><TableCell>{t('providerModel')}</TableCell><TableCell>{t('prompt')}</TableCell><TableCell align="right">{t('inOut')}</TableCell><TableCell>{t('status')}</TableCell></TableRow></TableHead>
          <TableBody>{d.agentRuns.map((r: any) => <TableRow key={r.id}><TableCell>{formatTime(r.createdAt, tz)}</TableCell><TableCell>{Object.hasOwn(agentIdentities,r.role) ? <AgentIdentity role={r.role} size={24} /> : r.role}</TableCell><TableCell>{r.providerName} · {r.model}{r.fallbackFrom ? t('fallback', { from: r.fallbackFrom }) : ''}</TableCell><TableCell>{r.promptVersion}</TableCell><TableCell align="right">{r.inputTokens}/{r.outputTokens}</TableCell><TableCell>{r.status}{r.error ? ` · ${r.error}` : ''}</TableCell></TableRow>)}</TableBody></Table></Box>
      </Section>
    </>
  );
}
