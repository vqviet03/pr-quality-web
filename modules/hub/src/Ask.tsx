import { Box, Button, FormControl, InputLabel, Link, MenuItem, Select, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ErrorState, PageHeader, Section, StatusChip, formatTime } from '@prq/ui';
import { api, ApiError, useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';

interface Answer { answer: string; kind: string; sources: { path: string; line: number; sha?: string }[]; repoWebUrl?: string }

/** HUB-04 · /ask — answers cite sources and separate conclusions from hypotheses. */
export function AskPage() {
  const [params, setParams] = useSearchParams();
  const repoId = params.get('repo') ?? '';
  const projects = useApi<any[]>('/v1/projects');
  const history = useApi<any[]>('/v1/ask/history');
  const tz = useTz();
  const t = useTranslations('hub.ask');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const ask = async () => {
    setBusy(true); setError(null);
    try { setAnswer(await api.post<Answer>('/v1/ask', { text, repoId: repoId || null })); setText(''); history.refetch(); }
    catch (e) { setError(e as ApiError); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader code="HUB-04" title={t('title')} subtitle={t('subtitle')} />
      <Section title={t('question')}>
        <Stack spacing={1.25}>
          <FormControl size="small" fullWidth>
            <InputLabel id="ask-repo">{t('project')}</InputLabel>
            <Select labelId="ask-repo" label={t('project')} value={repoId} onChange={(e) => setParams(e.target.value ? { repo: e.target.value } : {})}>
              <MenuItem value="">{t('allProjects')}</MenuItem>
              {(projects.data ?? []).map((p) => <MenuItem key={p.repo.id} value={p.repo.id}>{p.repo.fullName}</MenuItem>)}
            </Select>
          </FormControl>
          <TextField multiline minRows={2} label={t('placeholder')} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && text.trim()) ask(); }} />
          <Box><Button variant="contained" disabled={!text.trim() || busy} onClick={ask}>{busy ? t('answering') : t('ask')}</Button></Box>
        </Stack>
      </Section>
      {error && <ErrorState error={error} />}
      {answer && (
        <Section title={t('answer')} actions={<StatusChip tone={answer.kind === 'conclusion' ? 'success' : 'warn'} label={answer.kind === 'conclusion' ? t('conclusion') : t('hypothesis')} />}>
          <Typography sx={{ whiteSpace: 'pre-wrap' }}>{answer.answer}</Typography>
          {answer.sources.length > 0 && (
            <Box component="ul" sx={{ pl: 2.5, mt: 1, mb: 0 }}>
              {answer.sources.map((s, i) => (
                <li key={i}>{answer.repoWebUrl && s.sha ? <Link href={`${answer.repoWebUrl}/blob/${s.sha}/${s.path}#L${s.line}`} target="_blank" rel="noopener">{s.path}:{s.line}</Link> : <code>{s.path}:{s.line}</code>}{s.sha && <Typography component="span" variant="caption" color="text.secondary"> @ {s.sha.slice(0, 7)}</Typography>}</li>
              ))}
            </Box>
          )}
        </Section>
      )}
      <Section title={t('history')}>
        {(history.data ?? []).length === 0 && <Typography color="text.secondary">{t('noHistory')}</Typography>}
        {(history.data ?? []).map((m) => (
          <Box key={m.id} sx={{ mb: 1.25 }}>
            <Typography variant="caption" color="text.secondary">{m.role === 'user' ? t('you') : t('agent')} · {formatTime(m.createdAt, tz)}</Typography>
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>{m.text}</Typography>
          </Box>
        ))}
      </Section>
    </>
  );
}
