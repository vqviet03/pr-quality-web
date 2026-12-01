import { Box, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { DiffView, ErrorState, LoadingState, Section, parsePatch, shortSha, type DiffAnnotation } from '@prq/ui';
import { useApi } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { usePr } from './PrLayout';

/** PR-CHG · /quality/:id/changes — the pull request diff with the code blocks the AI flagged and why. */
export function ChangesPage() {
  const { data: pr } = usePr();
  const navigate = useNavigate();
  const t = useTranslations('quality.changes');
  const q = useApi<any>(`/v1/pulls/${pr.pr.id}/diff`);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data!;
  const open = (a: DiffAnnotation) => a.findingId && navigate(`/quality/${pr.pr.id}/findings/${a.findingId}`);
  return (
    <>
      <Section title={t('title')}>
        <Typography variant="body2" color="text.secondary">{t('note')}{d.annotatedSha ? ` · ${t('annotatedAt', { sha: shortSha(d.annotatedSha) })}` : ''}</Typography>
      </Section>
      {d.files.length === 0 && <Typography color="text.secondary">{t('none')}</Typography>}
      {d.files.map((f: any) => (
        <Box key={f.path} data-file={f.path}>
          <DiffView path={f.path} language={f.language} lines={parsePatch(f.patch)} webUrl={f.webUrl} annotations={f.annotations} onAnnotation={open} />
        </Box>
      ))}
      {d.elsewhere.length > 0 && (
        <Section title={t('elsewhere')}>
          {d.elsewhere.map((x: any) => <DiffView key={`${x.path}:${x.annotation.code}:${x.annotation.line}`} path={x.path} lines={[]} annotations={[x.annotation]} onAnnotation={open} />)}
        </Section>
      )}
    </>
  );
}
