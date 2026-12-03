import { Alert, Box, Button, Chip, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { AiContent, ErrorState } from '@prq/ui';
import { api, type ApiError } from '@prq/api';
import { useTranslations } from '@prq/i18n';

const BUSY = ['Proposing', 'Reworking', 'Checking', 'Published', 'ReadyToPublish'];

/**
 * A solution as the AI's contract gives it: why the code is wrong, the change step by step, the files it touches and how to
 * test it; or, when it proposes no code change, why. A proposal that failed says so with the reasons. Older solutions
 * (before the contract) show their explanation as written.
 */
export function SolutionBody({ s, files }: { s: any; files?: string[] }) {
  const t = useTranslations('fix.body');
  if (s.status === 'Proposing' || s.status === 'Reworking') return <Typography color="text.secondary" sx={{ mb: 1 }}>{t('proposing')}</Typography>;
  if (s.status === 'ProposalFailed')
    return <Alert severity="error" sx={{ mb: 1.5, borderRadius: 1 }} data-testid="solution-failed"><Typography variant="subtitle2">{t('failed')}</Typography><AiContent text={s.rationale || t('failedNoReason')} /></Alert>;
  if (s.decision === 'no_change' || s.decision === 'needs_clarification')
    return (
      <Alert severity={s.decision === 'no_change' ? 'info' : 'warning'} sx={{ mb: 1.5, borderRadius: 1 }} data-testid="solution-no-fix">
        <Typography variant="subtitle2">{s.decision === 'no_change' ? t('noChange') : t('clarify')}</Typography>
        <AiContent text={s.rationale} />
      </Alert>
    );
  if (!s.decision) return <AiContent text={s.rationale} solution={s.author?.kind === 'ai'} sx={{ mb: 1 }} />;
  const scope: string[] = files ?? s.scope ?? [];
  return (
    <Stack spacing={1.5} sx={{ mb: 1.5 }} data-testid="solution-body">
      <Box><Typography variant="subtitle2">{t('cause')}</Typography><AiContent text={s.cause} /></Box>
      <Box>
        <Typography variant="subtitle2">{t('steps')}</Typography>
        <Box component="ol" sx={{ pl: 2.5, my: 0.5 }}>{(s.steps ?? []).map((x: string, i: number) => <li key={i}><AiContent variant="body2" text={x} /></li>)}</Box>
      </Box>
      {scope.length > 0 && (
        <Box>
          <Typography variant="subtitle2">{t('files')}</Typography>
          <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap" sx={{ mt: 0.5 }}>{scope.map((p) => <Chip key={p} size="small" label={p} sx={{ fontFamily: 'monospace' }} />)}</Stack>
        </Box>
      )}
      <Box>
        <Typography variant="subtitle2">{t('testing')}</Typography>
        <Box component="ul" sx={{ pl: 2.5, my: 0.5 }}>{(s.testing ?? []).map((x: string, i: number) => <li key={i}><AiContent variant="body2" text={x} /></li>)}</Box>
      </Box>
    </Stack>
  );
}

/** Make the proposal again (optionally with guidance): a new answer that has to be accepted and checked again. */
export function RegenerateSolution({ s, canEdit, onDone }: { s: any; canEdit: boolean; onDone: () => void }) {
  const t = useTranslations('fix.body');
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  if (!canEdit || BUSY.includes(s.status)) return null;
  const go = async () => {
    setBusy(true); setError(null);
    try { await api.post(`/v1/solutions/${s.id}/retry`, { instruction: text.trim() || null }); setOpen(false); setText(''); onDone(); }
    catch (e) { setError(e as ApiError); } finally { setBusy(false); }
  };
  return (
    <Box sx={{ mt: 1 }}>
      {!open ? <Button size="small" data-testid={`regenerate-${s.label}`} onClick={() => setOpen(true)}>{t('regenerate')}</Button> : (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
          <TextField size="small" fullWidth label={t('guidance')} value={text} onChange={(e) => setText(e.target.value)} inputProps={{ maxLength: 4000, 'data-testid': 'regenerate-guidance' }} />
          <Button variant="contained" data-testid="regenerate-go" disabled={busy} onClick={go}>{t('regenerateGo')}</Button>
          <Button onClick={() => setOpen(false)}>{t('cancel')}</Button>
        </Stack>
      )}
      {s.accepted && open && <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>{t('regenerateNote')}</Typography>}
      {error && <ErrorState error={error} />}
    </Box>
  );
}
