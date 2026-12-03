import { Alert, Button, Card, Stack, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { api, type ApiError } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { AgentIdentity, ErrorState } from '@prq/ui';

export interface RetryDecision {
  summary: string; explanation?: string | null; cause: string; error: string; waitSeconds: number;
  attempt: number; maxRetries: number; options: { id: string; label: string }[]; since: string; expiresAt: string; choice?: string | null;
}

/** A runner or network failure the agent read: the person chooses to wait and retry, retry now or stop before it expires. */
export function RetryDecisionCard({ id, decision, run = false, onChosen }: { id: string; decision: RetryDecision; run?: boolean; onChosen?: () => void }) {
  const t = useTranslations('runbox.decision');
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(decision.choice ?? null);
  const [error, setError] = useState<ApiError | null>(null);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const left = Math.max(0, Math.round((new Date(decision.expiresAt).getTime() - now) / 1000));
  const choose = async (choice: string) => {
    setBusy(choice); setError(null);
    try { await api.post(`/v1/${run ? 'runs' : 'runbox'}/${id}/decision`, { choice }); setChosen(choice); onChosen?.(); }
    catch (e) { setError(e as ApiError); }
    finally { setBusy(null); }
  };
  return <Card sx={{ p: { xs: 1.75, sm: 2.25 }, mb: 2 }} data-testid="retry-decision">
    <Stack spacing={1.25}>
      <AgentIdentity role="runbox_env" />
      <Typography variant="h3" component="h2">{decision.summary}</Typography>
      {decision.explanation && <Typography variant="body2">{decision.explanation}</Typography>}
      <Typography variant="body2" color="text.secondary">{t('attempt', { attempt: decision.attempt, max: decision.maxRetries })}</Typography>
      {chosen ? <Alert severity="info">{t('chosen')}</Alert> : <>
        <Alert severity="warning">{left > 0 ? t('expires', { time: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` }) : t('expired')}</Alert>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          {decision.options.map((o) => <Button key={o.id} variant={o.id === 'stop' ? 'outlined' : o.id === 'wait_retry' ? 'contained' : 'outlined'} color={o.id === 'stop' ? 'error' : 'primary'}
            disabled={busy != null || left === 0} onClick={() => choose(o.id)} data-testid={`retry-decision-${o.id}`}>{o.label}</Button>)}
        </Stack>
      </>}
      {error && <ErrorState error={error} />}
    </Stack>
  </Card>;
}
