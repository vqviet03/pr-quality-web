import { FormControlLabel, Stack, Switch, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { ErrorState, GlassButton, LoadingState, PageHeader, Section, StatusChip } from '@prq/ui';
import { useTranslations } from '@prq/i18n';
import { useAction, useApi } from '@prq/api';

/** ADM-05 · /admin/artifacts — evidence retention (TTL per kind) and storage growth. */
export function ArtifactsPolicy() {
  const t = useTranslations('admin.artifacts');
  const q = useApi<any>('/v1/admin/retention');
  const save = useAction<any[]>('put', '/v1/admin/retention', ['/v1/admin/retention']);
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => { if (q.data) setItems(q.data.policies.map((p: any) => ({ artifactKind: p.artifactKind, ttlDays: p.ttlDays, storeForPassedRuns: p.storeForPassedRuns }))); }, [q.data]);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <>
      <PageHeader code="ADM-05" title={t('title')} subtitle={t('subtitle')} />
      <Section title={t('storage')}>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">{q.data.stats.map((s: any) => <StatusChip key={s.kind} tone="info" label={t('stat', { kind: s.kind, count: s.count, mb: (s.bytes / 1024 / 1024).toFixed(2), expired: s.expired })} />)}</Stack>
      </Section>
      <Section title={t('ttl')}>
        {items.map((p, i) => (
          <Stack key={p.artifactKind} direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} sx={{ mb: 1 }}>
            <Typography sx={{ minWidth: 120 }}>{p.artifactKind}</Typography>
            <TextField label={t('days')} type="number" value={p.ttlDays} onChange={(e) => setItems(items.map((x, k) => (k === i ? { ...x, ttlDays: Number(e.target.value) } : x)))} sx={{ maxWidth: 140 }} />
            <FormControlLabel control={<Switch checked={p.storeForPassedRuns} onChange={(e) => setItems(items.map((x, k) => (k === i ? { ...x, storeForPassedRuns: e.target.checked } : x)))} />} label={t('passed')} />
          </Stack>
        ))}
        <GlassButton onClick={() => save.mutate(items)} disabled={save.isPending}>{t('save')}</GlassButton>
        {save.error && <ErrorState error={save.error} />}
      </Section>
    </>
  );
}
