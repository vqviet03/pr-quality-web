import { Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, FormControlLabel, InputLabel, MenuItem, Radio, RadioGroup, Select, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { StatusChip, formatTime } from '@prq/ui';
import { ApiError, useAction, useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';

export const STATUSES = ['open', 'acknowledged', 'fixing', 'awaiting_review', 'resolved', 'ignored'] as const;
export type FindingStatus = (typeof STATUSES)[number];
export const IGNORE_REASONS = ['not_a_bug', 'accepted_risk', 'wont_fix', 'duplicate'] as const;
const TONE: Record<string, 'neutral' | 'info' | 'warn' | 'success' | 'error'> = {
  open: 'neutral', acknowledged: 'info', fixing: 'warn', awaiting_review: 'info', resolved: 'success', ignored: 'neutral', dismissed: 'neutral',
};
const norm = (s: string) => (s === 'dismissed' ? 'ignored' : s);

/** How far a finding has been dealt with (and, when ignored, why). */
export function FindingStatusChip({ status, reason }: { status: string; reason?: string | null }) {
  const t = useTranslations('quality.findingStatus');
  const s = norm(status);
  const label = s === 'ignored' && reason ? `${t(`status.${s}` as any)} · ${t(`reason.${reason}` as any)}` : t(`status.${s}` as any);
  return <StatusChip tone={TONE[s] ?? 'neutral'} label={label} />;
}

/** Asks why a finding is ignored (required) and an optional note. */
export function IgnoreDialog({ open, count, busy, error, onClose, onConfirm }: { open: boolean; count: number; busy: boolean; error?: string | null; onClose: () => void; onConfirm: (reason: string, note: string) => void }) {
  const t = useTranslations('quality.findingStatus');
  const [reason, setReason] = useState<string>('');
  const [note, setNote] = useState('');
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{t('ignoreTitle', { count })}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('ignoreBody')}</Typography>
        <RadioGroup value={reason} onChange={(e) => setReason(e.target.value)} aria-label={t('reasonLabel')}>
          {IGNORE_REASONS.map((r) => <FormControlLabel key={r} value={r} control={<Radio />} label={<Stack><span>{t(`reason.${r}`)}</span><Typography variant="caption" color="text.secondary">{t(`reasonHint.${r}`)}</Typography></Stack>} />)}
        </RadioGroup>
        <TextField label={t('note')} value={note} onChange={(e) => setNote(e.target.value)} multiline minRows={2} fullWidth sx={{ mt: 1.5 }} inputProps={{ maxLength: 2000 }} />
        {error && <Typography color="error" variant="body2" sx={{ mt: 1 }}>{error}</Typography>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('cancel')}</Button>
        <Button variant="contained" disabled={!reason || busy} onClick={() => onConfirm(reason, note)}>{t('ignoreConfirm')}</Button>
      </DialogActions>
    </Dialog>
  );
}

/** Status picker of one finding (detail page): ignoring opens the reason dialog. */
export function FindingStatusControl({ finding, canEdit }: { finding: any; canEdit: boolean }) {
  const t = useTranslations('quality.findingStatus');
  const set = useAction('patch', `/v1/findings/${finding.id}`, ['/v1/pulls', '/v1/findings', '/v1/overview']);
  const [ignoring, setIgnoring] = useState(false);
  const current = norm(finding.status);
  const change = (status: string, reason?: string, note?: string) => set.mutate({ status, reason, note }, { onSuccess: () => setIgnoring(false) });
  return (
    <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
      <FormControl size="small" sx={{ minWidth: 200 }} disabled={!canEdit || set.isPending}>
        <InputLabel id={`st-${finding.id}`}>{t('label')}</InputLabel>
        <Select labelId={`st-${finding.id}`} label={t('label')} value={current} onChange={(e) => (e.target.value === 'ignored' ? setIgnoring(true) : change(e.target.value))}>
          {STATUSES.map((s) => <MenuItem key={s} value={s}>{t(`status.${s}`)}</MenuItem>)}
        </Select>
      </FormControl>
      {current === 'ignored' && finding.ignoreReason && <FindingStatusChip status="ignored" reason={finding.ignoreReason} />}
      {!canEdit && <Typography variant="caption" color="text.secondary">{t('readOnly')}</Typography>}
      {set.error && !ignoring && <Typography color="error" variant="body2">{(set.error as ApiError).message}</Typography>}
      <IgnoreDialog open={ignoring} count={1} busy={set.isPending} error={set.error ? (set.error as ApiError).message : null} onClose={() => setIgnoring(false)} onConfirm={(r, n) => change('ignored', r, n)} />
    </Stack>
  );
}

/** Who changed the status, from what to what, and why. */
export function FindingStatusHistory({ findingId }: { findingId: string }) {
  const t = useTranslations('quality.findingStatus');
  const tz = useTz();
  const q = useApi<any[]>(`/v1/findings/${findingId}/history`);
  if (!q.data?.length) return null;
  return (
    <Stack spacing={0.75} data-testid="status-history">
      {q.data.map((h, i) => (
        <Stack key={i} direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
          <Typography variant="body2" color="text.secondary">{formatTime(h.at, tz)}</Typography>
          <Typography variant="body2">{t(`by.${h.byKind}` as any, { name: h.byName ?? '' })}</Typography>
          <FindingStatusChip status={h.from} /><span aria-hidden>→</span><FindingStatusChip status={h.to} reason={h.reason} />
          {h.note && <Typography variant="body2" color="text.secondary">“{h.note}”</Typography>}
        </Stack>
      ))}
    </Stack>
  );
}
