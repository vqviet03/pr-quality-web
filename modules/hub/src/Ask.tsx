import { Box, Button, FormControl, InputLabel, Link, MenuItem, Select, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AgentActivity, AgentIdentity, AgentTrace, AiContent, ErrorState, PageHeader, Section, StatusChip, formatTime } from '@prq/ui';
import { api, ApiError, useApi, useLiveText, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';

interface Source { path: string; line: number; sha?: string }

/** HUB-04 · /ask — answers cite sources and separate conclusions from hypotheses. */
export function AskPage() {
  const [params, setParams] = useSearchParams();
  const repoId = params.get('repo') ?? '';
  const projects = useApi<any[]>('/v1/projects');
  const history = useApi<any[]>('/v1/ask/history', { refetchInterval: q => (q.state.data as any[])?.some(m => m.status === 'answering') ? 2000 : false });
  const tz = useTz();
  const t = useTranslations('hub.ask');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const current = (history.data ?? []).find((m) => m.id === currentId);
  const live = useLiveText(current?.status === 'answering' || (currentId && !current) ? currentId : null);
  const sources: Source[] = current?.status === 'done' ? JSON.parse(current.sources || '[]') : [];
  const [error, setError] = useState<ApiError | null>(null);
  const ask = async () => {
    setBusy(true); setError(null);
    // Returns at once; the answer streams in and the history refreshes when it is saved.
    try { const r = await api.post<{ messageId: string }>('/v1/ask', { text, repoId: repoId || null }); setCurrentId(r.messageId); setText(''); history.refetch(); }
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
      {currentId && (
        <Section title={<AgentIdentity role="explainer" />} actions={current?.status === 'done' && <StatusChip tone={current.kind === 'conclusion' ? 'success' : 'warn'} label={current.kind === 'conclusion' ? t('conclusion') : t('hypothesis')} />}>
          {current?.status === 'failed'
            ? <Typography color="error">{t('answerFailed', { error: current.text })}</Typography>
            : current?.status === 'done'
              ? <AiContent text={current.text} />
              : <AiContent text={live} />}
          {sources.length > 0 && (
            <Box component="ul" sx={{ pl: 2.5, mt: 1, mb: 0 }}>
              {sources.map((s, i) => (
                <li key={i}>{current.repoWebUrl && s.sha ? <Link href={`${current.repoWebUrl}/blob/${s.sha}/${s.path}#L${s.line}`} target="_blank" rel="noopener">{s.path}:{s.line}</Link> : <code>{s.path}:{s.line}</code>}{s.sha && <Typography component="span" variant="caption" color="text.secondary"> @ {s.sha.slice(0, 7)}</Typography>}</li>
              ))}
            </Box>
          )}
        </Section>
      )}
      {currentId && <AgentTrace key={currentId} subject={`ask:${currentId}`} pendingRole={!current || current.status === 'answering' ? 'explainer' : undefined} />}
      <Section title={t('history')}>
        {(history.data ?? []).length === 0 && <Typography color="text.secondary">{t('noHistory')}</Typography>}
        {(history.data ?? []).map((m) => (
          <Box key={m.id} sx={{ mb: 1.25 }}>
            {m.role === 'user' ? <Typography variant="caption" color="text.secondary">{t('you')} · {formatTime(m.createdAt, tz)}</Typography>
              : m.status === 'answering' ? <AgentActivity role="explainer" busy />
              : <AgentIdentity role="explainer" size={24}><Typography variant="caption" color="text.secondary">{formatTime(m.createdAt, tz)}</Typography></AgentIdentity>}
            {m.role === 'agent' && m.status === 'done' ? <AiContent text={m.text} /> : <Typography sx={{ whiteSpace: 'pre-wrap' }} color={m.status === 'failed' ? 'error' : undefined}>{m.status !== 'answering' && m.text}</Typography>}
          </Box>
        ))}
      </Section>
    </>
  );
}
