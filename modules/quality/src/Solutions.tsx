import { Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { ErrorState, LoadingState, RowItem, RunStatusChip, Section, SeverityChip, StatusChip, formatTime } from '@prq/ui';
import { useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { usePr } from './PrLayout';

/** PR-SOL · /quality/:id/solutions — every solution of the PR as a thread anyone who can read the repository can follow. */
export function SolutionsPage() {
  const { data: pr } = usePr();
  const navigate = useNavigate();
  const tz = useTz();
  const t = useTranslations('quality.solutions');
  const tf = useTranslations('quality.finding');
  const q = useApi<any[]>(`/v1/pulls/${pr.pr.id}/solutions`);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <Section title={t('title')}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('note')}</Typography>
      {q.data!.length === 0 && <Typography color="text.secondary">{t('empty')}</Typography>}
      {q.data!.map((s) => (
        <RowItem key={s.id} onClick={() => navigate(`/quality/${pr.pr.id}/fixes/${s.id}`)}
          primary={`${s.finding?.code ?? ''} · ${s.label} · ${s.title || s.finding?.title || ''}`}
          secondary={[s.author.kind === 'ai' ? tf('aiSuggestion') : tf('byUser', { name: s.author.name }), s.accepted ? t('accepted', { name: s.accepted.name }) : null, t('comments', { count: s.comments }), t('activity', { time: formatTime(s.lastActivity, tz) })].filter(Boolean).join(' · ')}
          trailing={<Stack direction="row" spacing={0.5}>{s.finding && <SeverityChip value={s.finding.severity} />}{s.author.kind === 'ai' && !s.accepted && <StatusChip tone="info" label={tf('aiSuggestion')} />}<RunStatusChip value={s.status} /></Stack>} />
      ))}
    </Section>
  );
}
