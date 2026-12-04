import { Box, Button, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ErrorState, LoadingState, RowItem, RunStatusChip, Section, formatTime } from '@prq/ui';
import { useTranslations } from '@prq/i18n';
import { useApi, useTz } from '@prq/api';

const Pre = ({ text }: { text?: string | null }) => text
  ? <Box component="pre" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 12, bgcolor: 'action.hover', p: 1, borderRadius: 1, my: 0.5, maxHeight: 280, overflow: 'auto' }}>{text}</Box>
  : null;

/** Managers look up the code a user quotes ("ERR-1A2B3C4D") and see the full detail: run, job, every agent attempt and its steps. */
export function ErrorLookup() {
  const t = useTranslations('admin.errors');
  const tz = useTz();
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get('code') ?? '');
  const code = params.get('code');
  const q = useApi<any>(code ? `/v1/admin/errors/${encodeURIComponent(code)}` : null);
  const d = q.data;
  const empty = d && d.reviews.length + d.jobs.length + d.runs.length + d.agentRuns.length === 0;
  return (
    <Section title={t('title')}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('hint')}</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} component="form" onSubmit={(e) => { e.preventDefault(); setParams((p) => { p.set('code', text.trim()); return p; }); }}>
        <TextField size="small" label={t('code')} value={text} onChange={(e) => setText(e.target.value)} placeholder="ERR-1A2B3C4D" inputProps={{ 'data-testid': 'error-code' }} />
        <Button type="submit" variant="outlined" disabled={!text.trim()}>{t('lookup')}</Button>
      </Stack>
      {q.isLoading && <LoadingState />}
      {q.error && <ErrorState error={q.error} />}
      {empty && <Typography sx={{ mt: 1.5 }} color="text.secondary">{t('none')}</Typography>}
      {d && !empty && (
        <Stack spacing={1.5} sx={{ mt: 1.5 }} data-testid="error-result">
          {d.reviews.map((r: any) => (
            <Box key={r.id}>
              <RowItem primary={t('review', { number: r.prNumber })} secondary={formatTime(r.createdAt, tz)} trailing={<RunStatusChip value={r.status} />} />
              <Pre text={r.statusDetail} />
            </Box>
          ))}
          {d.jobs.map((j: any) => (
            <Box key={j.id}>
              <RowItem primary={t('job', { kind: j.kind, attempt: j.attempt, max: j.maxAttempts })} secondary={formatTime(j.updatedAt, tz)} trailing={<RunStatusChip value={j.status} />} />
              <Pre text={j.error ?? j.waitReason} />
            </Box>
          ))}
          {d.runs.map((r: any) => (
            <Box key={r.id}>
              <RowItem primary={t('run', { kind: r.kind })} secondary={formatTime(r.createdAt, tz)} trailing={<RunStatusChip value={r.status} />} />
              <Pre text={r.error} />
            </Box>
          ))}
          {d.agentRuns.length > 0 && <Typography variant="subtitle2">{t('agents', { count: d.agentRuns.length })}</Typography>}
          {d.agentRuns.map((r: any) => (
            <Box key={r.id} sx={(th) => ({ border: `1px solid ${th.palette.divider}`, borderRadius: 1, p: 1 })}>
              <Typography variant="body2" fontWeight={600}>{r.role} · {r.providerName} · {r.model} · {r.status} · {formatTime(r.createdAt, tz)}{r.fallbackFrom ? ` · ${t('fallback', { from: r.fallbackFrom })}` : ''}</Typography>
              <Pre text={r.error} />
              {r.steps.filter((s: any) => s.kind === 'error').map((s: any) => <Pre key={s.seq} text={`${s.name}: ${s.detail}`} />)}
            </Box>
          ))}
        </Stack>
      )}
    </Section>
  );
}
