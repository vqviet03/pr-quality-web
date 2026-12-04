import { Alert, Box, Button, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useState } from 'react';
import { useAction, useApi } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { AiContent, Busy, DiagramView, type Diagram } from '@prq/ui';

interface Explanation {
  status: 'pending' | 'ready' | 'failed' | 'none';
  error?: string | null;
  version?: number;
  content?: { explanation: string; diagram?: Diagram | null; before?: Diagram | null; after?: Diagram | null; changes?: string[] | null } | null;
}

function Shell({ url, canRedo, render, testId }: { url: string; canRedo: boolean; render: (x: Explanation) => JSX.Element; testId: string }) {
  const t = useTranslations('quality.diagram');
  const q = useApi<Explanation>(url);
  const redo = useAction('post', url, [url]);
  if (q.isLoading) return <Busy label={t('loading')} testId={`${testId}-busy`} />;
  const x = q.data;
  if (!x || x.status === 'none') return null;
  return (
    <Box data-testid={testId}>
      {x.status === 'pending' && <Busy label={t('drawing')} testId={`${testId}-busy`} />}
      {x.status === 'failed' && <Alert severity="warning">{x.error ?? t('failed')}</Alert>}
      {x.status === 'ready' && x.content && render(x)}
      {canRedo && x.status !== 'pending' && <Button size="small" sx={{ mt: 1 }} disabled={redo.isPending} onClick={() => redo.mutate({}, { onSuccess: () => q.refetch() })}>{t('redo')}</Button>}
    </Box>
  );
}

/** Explanation of a finding that cannot be shown on screen: text plus a diagram whose steps open their code. */
export function FindingDiagram({ findingId, canRedo }: { findingId: string; canRedo: boolean }) {
  return <Shell url={`/v1/findings/${findingId}/diagram`} canRedo={canRedo} testId="finding-diagram" render={x => (
    <Stack spacing={1.5}>
      <AiContent text={x.content!.explanation} />
      {x.content!.diagram && <DiagramView diagram={x.content!.diagram} testId="finding-diagram-view" />}
    </Stack>
  )} />;
}

/** How a solution fixes the finding: the same diagram before and after the fix, with a Trước / Sau switch. */
export function SolutionDiagram({ solutionId, version, canRedo }: { solutionId: string; version?: number; canRedo: boolean }) {
  const t = useTranslations('quality.diagram');
  const [side, setSide] = useState<'before' | 'after'>('after');
  return <Shell url={`/v1/solutions/${solutionId}/diagram${version ? `?version=${version}` : ''}`} canRedo={canRedo} testId={`solution-diagram-${solutionId}`} render={x => {
    const c = x.content!;
    const shown = side === 'before' ? c.before : c.after;
    return (
      <Stack spacing={1.5}>
        <AiContent text={c.explanation} />
        {c.changes && c.changes.length > 0 && <Box component="ol" sx={{ pl: 2.5, my: 0 }}>{c.changes.map(ch => <Typography component="li" variant="body2" key={ch}>{ch}</Typography>)}</Box>}
        <ToggleButtonGroup size="small" exclusive value={side} onChange={(_, v) => v && setSide(v)} aria-label={t('compare')}>
          <ToggleButton value="before" data-testid="diagram-before">{t('before')}</ToggleButton>
          <ToggleButton value="after" data-testid="diagram-after">{t('after')}</ToggleButton>
        </ToggleButtonGroup>
        {shown && <DiagramView key={side} diagram={shown} tone={side === 'before' ? 'error' : 'success'} testId={`solution-diagram-${side}`} />}
      </Stack>
    );
  }} />;
}
