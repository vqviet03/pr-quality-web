import { Box, Button, FormControl, InputLabel, Link, MenuItem, Select, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ErrorState, PageHeader, Section, StatusChip, formatTime } from '@prq/ui';
import { api, ApiError, useApi, useTz } from '@prq/api';

interface Answer { answer: string; kind: string; sources: { path: string; line: number; sha?: string }[]; repoWebUrl?: string }

/** HUB-04 · /ask — answers cite sources and separate conclusions from hypotheses. */
export function AskPage() {
  const [params, setParams] = useSearchParams();
  const repoId = params.get('repo') ?? '';
  const projects = useApi<any[]>('/v1/projects');
  const history = useApi<any[]>('/v1/ask/history');
  const tz = useTz();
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
      <PageHeader code="HUB-04" title="Hỏi đáp dự án" subtitle="Trả lời theo dữ liệu bạn có quyền xem: Bản đồ dự án, phát hiện và báo cáo. Có dẫn nguồn." />
      <Section title="Câu hỏi">
        <Stack spacing={1.25}>
          <FormControl size="small" fullWidth>
            <InputLabel id="ask-repo">Dự án</InputLabel>
            <Select labelId="ask-repo" label="Dự án" value={repoId} onChange={(e) => setParams(e.target.value ? { repo: e.target.value } : {})}>
              <MenuItem value="">Tất cả dự án có quyền xem</MenuItem>
              {(projects.data ?? []).map((p) => <MenuItem key={p.repo.id} value={p.repo.id}>{p.repo.fullName}</MenuItem>)}
            </Select>
          </FormControl>
          <TextField multiline minRows={2} label="Ví dụ: API /api/groups xử lý ở đâu?" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && text.trim()) ask(); }} />
          <Box><Button variant="contained" disabled={!text.trim() || busy} onClick={ask}>{busy ? 'Đang trả lời…' : 'Hỏi'}</Button></Box>
        </Stack>
      </Section>
      {error && <ErrorState error={error} />}
      {answer && (
        <Section title="Trả lời" actions={<StatusChip tone={answer.kind === 'conclusion' ? 'success' : 'warn'} label={answer.kind === 'conclusion' ? 'Kết luận có nguồn' : 'Giả thuyết — cần xác minh'} />}>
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
      <Section title="Lịch sử hỏi đáp">
        {(history.data ?? []).length === 0 && <Typography color="text.secondary">Chưa có câu hỏi.</Typography>}
        {(history.data ?? []).map((m) => (
          <Box key={m.id} sx={{ mb: 1.25 }}>
            <Typography variant="caption" color="text.secondary">{m.role === 'user' ? 'Bạn' : 'Agent'} · {formatTime(m.createdAt, tz)}</Typography>
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>{m.text}</Typography>
          </Box>
        ))}
      </Section>
    </>
  );
}
