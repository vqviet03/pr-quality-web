import { Box, Button, Checkbox, FormControl, InputLabel, MenuItem, Select, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState, RowItem, Section, SeverityChip, StatusChip, VerificationChip, formatTime, shortSha } from '@prq/ui';
import { ApiError, qs, useAction, useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { usePr } from './PrLayout';
import { useReviewBusy } from './busy';
import { FindingStatusChip, IgnoreDialog, STATUSES } from './FindingStatus';

const FILTERS = ['unresolved', 'all', ...STATUSES] as const;

/**
 * REV-05 · /quality/:id/findings — severity and verification are separate attributes (color + label + icon).
 * By default only unresolved findings show (every status but resolved and ignored); the filter is kept in the URL.
 */
export function FindingsPage() {
  const { data: d, base } = usePr();
  const busy = useReviewBusy();
  const tz = useTz();
  const t = useTranslations('quality.findings');
  const ts = useTranslations('quality.findingStatus');
  const tc = useTranslations('common');
  const tsev = useTranslations('status.severity');
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const sev = params.get('severity') ?? '';
  const status = FILTERS.includes(params.get('status') as any) ? params.get('status')! : 'unresolved';
  const q = useApi<any>(`/v1/pulls/${d.pr.id}/findings${qs({ severity: sev || undefined, status })}`);
  const [selected, setSelected] = useState<string[]>([]);
  const [ignoring, setIgnoring] = useState(false);
  const bulk = useAction('post', `/v1/pulls/${d.pr.id}/findings/status`, ['/v1/pulls', '/v1/findings', '/v1/overview']);
  const canEdit = d.access.actions.includes('findings');
  const setParam = (k: string, v: string, fallback: string) => {
    const next = new URLSearchParams(params);
    if (v === fallback) next.delete(k); else next.set(k, v);
    setParams(next); setSelected([]);
  };
  const apply = (s: string, reason?: string, note?: string) =>
    bulk.mutate({ codes: selected, status: s, reason, note }, { onSuccess: () => { setSelected([]); setIgnoring(false); } });
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const counts = q.data.counts;
  const countOf = (f: string) => f === 'unresolved' ? counts?.unresolved : f === 'all' ? counts?.all : counts?.byStatus?.[f];
  const items: any[] = q.data.items;
  const toggle = (code: string) => setSelected((s) => (s.includes(code) ? s.filter((x) => x !== code) : [...s, code]));
  return (
    <Section title={t('title')} busy={busy} actions={
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
        <FormControl size="small" sx={{ minWidth: 220 }}><InputLabel id="fst">{ts('filter')}</InputLabel>
          <Select labelId="fst" label={ts('filter')} value={status} onChange={(e) => setParam('status', e.target.value, 'unresolved')}>
            {FILTERS.map((f) => <MenuItem key={f} value={f}>{ts(`filters.${f}`)}{countOf(f) != null ? ` (${countOf(f)})` : ''}</MenuItem>)}
          </Select></FormControl>
        <FormControl size="small" sx={{ minWidth: 160 }}><InputLabel id="fs">{t('severity')}</InputLabel>
          <Select labelId="fs" label={t('severity')} value={sev} onChange={(e) => setParam('severity', e.target.value, '')}><MenuItem value="">{tc('all')}</MenuItem>{['critical', 'high', 'medium', 'low', 'info'].map((s) => <MenuItem key={s} value={s}>{tsev(s as any)}</MenuItem>)}</Select></FormControl>
      </Stack>}>
      {canEdit && items.length > 0 && (
        <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap" sx={{ mb: 1 }} data-testid="bulk-bar">
          <Checkbox size="small" checked={selected.length === items.length} indeterminate={selected.length > 0 && selected.length < items.length}
            onChange={() => setSelected(selected.length === items.length ? [] : items.map((f) => f.code))} inputProps={{ 'aria-label': ts('selectAll') }} />
          <Typography variant="body2" color="text.secondary">{selected.length ? ts('selected', { count: selected.length }) : ts('selectHint')}</Typography>
          {selected.length > 0 && <>
            <Button size="small" onClick={() => apply('acknowledged')} disabled={bulk.isPending}>{ts('actions.acknowledge')}</Button>
            <Button size="small" onClick={() => apply('resolved')} disabled={bulk.isPending}>{ts('actions.resolve')}</Button>
            <Button size="small" onClick={() => setIgnoring(true)} disabled={bulk.isPending}>{ts('actions.ignore')}</Button>
            <Button size="small" onClick={() => apply('open')} disabled={bulk.isPending}>{ts('actions.reopen')}</Button>
          </>}
          {bulk.error && !ignoring && <Typography color="error" variant="body2">{(bulk.error as ApiError).message}</Typography>}
        </Stack>
      )}
      {items.length === 0
        ? <EmptyState title={status === 'unresolved' ? ts('emptyUnresolved') : t('emptyTitle')} description={status === 'unresolved' && counts?.all ? ts('emptyUnresolvedBody', { count: counts.all }) : t('emptyBody')} />
        : items.map((f: any) => (
          <Box key={f.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.5 }}>
            {canEdit && <Checkbox size="small" sx={{ mt: 1 }} checked={selected.includes(f.code)} onChange={() => toggle(f.code)} inputProps={{ 'aria-label': ts('select', { code: f.code }) }} />}
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <RowItem dataId={f.code} onClick={() => navigate(`${base}/findings/${f.id}`)} primary={`${f.code} · ${f.title}`}
                secondary={t('row', { file: `${f.filePath ?? t('noFile')}${f.line ? `:${f.line}` : ''}`, sha: shortSha(f.commitSha), time: formatTime(f.createdAt, tz) })}
                trailing={<Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap"><SeverityChip value={f.severity} /><VerificationChip value={f.verification} />
                  {f.category === 'duplication' && <StatusChip tone="info" label={t('duplication')} />}{f.resolvedBy === 'review' && f.resolvedSha && <StatusChip tone="success" label={t('fixedAt', { sha: shortSha(f.resolvedSha) })} />}{f.resolvedBy === 'git' && <StatusChip tone="success" label={t('resolvedOnGit')} />}{f.stale && <StatusChip tone="neutral" label={t('stale')} />}<FindingStatusChip status={f.status} reason={f.ignoreReason} /></Stack>} />
            </Box>
          </Box>
        ))}
      <IgnoreDialog open={ignoring} count={selected.length} busy={bulk.isPending} error={bulk.error ? (bulk.error as ApiError).message : null} onClose={() => setIgnoring(false)} onConfirm={(r, n) => apply('ignored', r, n)} />
    </Section>
  );
}
