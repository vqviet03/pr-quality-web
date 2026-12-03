import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, FormControlLabel, Radio, RadioGroup, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAction, useRunnerPolicy } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { AgentIdentity, ErrorState, GlassButton } from '@prq/ui';

export function RunboxTrial({ repoId, canConfigure }: { repoId: string; canConfigure: boolean }) {
  const t = useTranslations('projects.trial');
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [chosen, setMode] = useState<'mock' | 'configured'>('mock');
  const policy = useRunnerPolicy();
  const mode = policy.configuredAllowed ? chosen : 'mock';
  const start = useAction<{ repoId: string; dataMode: string; confirm: boolean }, { id: string }>('post', '/v1/runbox', ['/v1/runbox']);
  return <>
    <GlassButton data-testid="project-runbox" onClick={() => { start.reset(); setOpen(true); }}>{t('open')}</GlassButton>
    <Dialog open={open} onClose={() => !start.isPending && setOpen(false)} maxWidth="sm" fullWidth>
      <DialogTitle>{t('title')}</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5}>
          <AgentIdentity role="runbox_env" />
          {!policy.configuredAllowed && <Alert severity="info" data-testid="runner-mock-only">{t('mockOnly')}</Alert>}
          {policy.configuredAllowed && <FormControl>
            <RadioGroup aria-label={t('dataMode')} value={mode} onChange={event => setMode(event.target.value === 'configured' ? 'configured' : 'mock')}>
              <FormControlLabel value="mock" control={<Radio />} label={t('mock')} />
              <FormControlLabel value="configured" control={<Radio />} label={t('configured')} disabled={!canConfigure} />
            </RadioGroup>
          </FormControl>}
          <Typography variant="body2" color="text.secondary">{t(mode === 'mock' ? 'mockHelp' : 'configuredHelp')}</Typography>
          {mode === 'configured' && <Alert severity="info">{t('confirmHelp')}</Alert>}
          {start.error && <ErrorState error={start.error} />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={start.isPending} onClick={() => setOpen(false)}>{t('cancel')}</Button>
        <Button variant="contained" data-testid="project-runbox-confirm" disabled={start.isPending}
          onClick={() => start.mutate({ repoId, dataMode: mode, confirm: mode === 'configured' }, {
            onSuccess: result => navigate(`/runs/${result.id}/preview?tab=test`),
          })}>{t(start.isPending ? 'starting' : mode === 'configured' ? 'confirm' : 'open')}</Button>
      </DialogActions>
    </Dialog>
  </>;
}
