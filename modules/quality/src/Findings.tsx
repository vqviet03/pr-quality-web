import { FormControl, InputLabel, MenuItem, Select, Stack } from '@mui/material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState, RowItem, Section, SeverityChip, StatusChip, VerificationChip, formatTime, shortSha } from '@prq/ui';
import { useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { usePr } from './PrLayout';

/** REV-05 · /quality/:id/findings — severity and verification are separate attributes (color + label + icon). */
export function FindingsPage() {
  const { data: d } = usePr();
  const tz = useTz();
  const t = useTranslations('quality.findings');
  const tc = useTranslations('common');
  const tsev = useTranslations('status.severity');
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const sev = params.get('severity') ?? '';
  const q = useApi<any>(`/v1/pulls/${d.pr.id}/findings${sev ? `?severity=${sev}` : ''}`);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <Section title={t('title')} actions={
      <FormControl size="small" sx={{ minWidth: 180 }}><InputLabel id="fs">{t('severity')}</InputLabel>
        <Select labelId="fs" label={t('severity')} value={sev} onChange={(e) => setParams(e.target.value ? { severity: e.target.value } : {})}><MenuItem value="">{tc('all')}</MenuItem>{['critical', 'high', 'medium', 'low', 'info'].map((s) => <MenuItem key={s} value={s}>{tsev(s as any)}</MenuItem>)}</Select></FormControl>}>
      {q.data.items.length === 0 ? <EmptyState title={t('emptyTitle')} description={t('emptyBody')} /> : q.data.items.map((f: any) => (
        <RowItem key={f.id} dataId={f.code} onClick={() => navigate(`/quality/${d.pr.id}/findings/${f.id}`)} primary={`${f.code} · ${f.title}`}
          secondary={t('row', { file: `${f.filePath ?? t('noFile')}${f.line ? `:${f.line}` : ''}`, sha: shortSha(f.commitSha), time: formatTime(f.createdAt, tz) })}
          trailing={<Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap"><SeverityChip value={f.severity} /><VerificationChip value={f.verification} />
            {f.category === 'duplication' && <StatusChip tone="info" label={t('duplication')} />}{f.resolvedBy === 'review' && f.resolvedSha && <StatusChip tone="success" label={t('fixedAt', { sha: shortSha(f.resolvedSha) })} />}{f.resolvedBy === 'git' && <StatusChip tone="success" label={t('resolvedOnGit')} />}{f.stale && <StatusChip tone="neutral" label={t('stale')} />}{f.status !== 'open' && <StatusChip tone="info" label={t(`status.${f.status as 'fixing' | 'resolved' | 'dismissed'}`)} />}</Stack>} />
      ))}
    </Section>
  );
}
