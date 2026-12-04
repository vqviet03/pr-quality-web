import { Box, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { AgentIdentity, ErrorState, LoadingState, Section, StatusChip } from '@prq/ui';
import { useTranslations } from '@prq/i18n';
import { useApi } from '@prq/api';

const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

/**
 * Managers only: how often each agent's answer had to be sent back, given up on or used without its bad items, and the most
 * frequent reasons, so the prompts and contracts that fail most get fixed first.
 */
export function AiQuality() {
  const t = useTranslations('admin.aiQuality');
  const [days, setDays] = useState(7);
  const q = useApi<any>(`/v1/admin/ai-quality?days=${days}`);
  const d = q.data;
  return (
    <Section title={t('title')} actions={
      <TextField size="small" select value={days} onChange={(e) => setDays(Number(e.target.value))} sx={{ minWidth: 120 }} inputProps={{ 'aria-label': t('period') }}>
        {[1, 7, 30, 90].map((n) => <MenuItem key={n} value={n}>{t('days', { count: n })}</MenuItem>)}
      </TextField>}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('hint')}</Typography>
      {q.isLoading && <LoadingState />}
      {q.error && <ErrorState error={q.error} />}
      {d && (
        <>
          <Typography variant="body2" sx={{ mb: 1 }} data-testid="ai-quality-summary">
            {t('summary', { calls: d.calls, retried: d.retried, rate: pct(d.calls ? d.retried / d.calls : 0), gaveUp: d.gaveUp, salvaged: d.salvaged })}
          </Typography>
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead><TableRow>
                <TableCell>{t('col.agent')}</TableCell><TableCell align="right">{t('col.calls')}</TableCell><TableCell align="right">{t('col.retryRate')}</TableCell>
                <TableCell align="right">{t('col.gaveUp')}</TableCell><TableCell align="right">{t('col.salvaged')}</TableCell><TableCell align="right">{t('col.providerFailed')}</TableCell>
                <TableCell>{t('col.topErrors')}</TableCell>
              </TableRow></TableHead>
              <TableBody>
                {d.roles.map((r: any) => (
                  <TableRow key={r.role} data-role={r.role}>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}><AgentIdentity role={r.role} size={24} /></TableCell>
                    <TableCell align="right">{r.calls}</TableCell>
                    <TableCell align="right"><StatusChip tone={r.retryRate >= 0.2 ? 'error' : r.retryRate >= 0.05 ? 'warn' : 'success'} label={pct(r.retryRate)} /></TableCell>
                    <TableCell align="right">{r.gaveUp}</TableCell>
                    <TableCell align="right">{r.salvaged}</TableCell>
                    <TableCell align="right">{r.providerFailed}</TableCell>
                    <TableCell sx={{ minWidth: 260 }}>
                      {r.topErrors.length === 0 ? <Typography variant="caption" color="text.secondary">—</Typography>
                        : <Stack spacing={0.25}>{r.topErrors.map((e: any) => <Typography key={e.reason} variant="caption" sx={{ wordBreak: 'break-word' }}>{e.count}× {e.reason}</Typography>)}</Stack>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
          {d.roles.length === 0 && <Typography color="text.secondary" sx={{ mt: 1 }}>{t('none')}</Typography>}
        </>
      )}
    </Section>
  );
}
