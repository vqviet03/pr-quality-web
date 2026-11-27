import { InputAdornment, TextField, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ErrorState, LoadingState, PageHeader, RowItem, Section, SeverityChip, StatusChip, formatTime } from '@prq/ui';
import { useApi, useTz } from '@prq/api';

/** HUB-02 · /search?q= — results only from repositories the user can read now. */
export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [text, setText] = useState(q);
  const tz = useTz();
  const navigate = useNavigate();
  useEffect(() => { const h = setTimeout(() => { if (text !== q) setParams(text ? { q: text } : {}, { replace: true }); }, 300); return () => clearTimeout(h); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  const res = useApi<any>(q.length >= 2 ? `/v1/search?q=${encodeURIComponent(q)}` : null);
  const total = res.data ? res.data.pulls.length + res.data.findings.length + res.data.projects.length : 0;
  return (
    <>
      <PageHeader code="HUB-02" title="Tìm kiếm trong workspace" subtitle="PR, phát hiện và dự án bạn có quyền đọc." />
      <Section title="Bộ lọc">
        <TextField autoFocus label="Từ khóa, số PR hoặc tên file" value={text} onChange={(e) => setText(e.target.value)} InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }} inputProps={{ 'aria-label': 'Tìm kiếm' }} />
      </Section>
      {res.error && <ErrorState error={res.error} onRetry={() => res.refetch()} />}
      {res.isFetching && <LoadingState rows={2} label="Đang tìm…" />}
      {res.data && (
        <Section title={`Kết quả (${total})`}>
          {total === 0 && <Typography color="text.secondary">Không có kết quả phù hợp trong phạm vi bạn có quyền xem.</Typography>}
          {res.data.pulls.map((p: any) => <RowItem key={p.id} onClick={() => navigate(`/quality/${p.id}`)} primary={`#${p.number} · ${p.title}`} secondary={`${p.repo} · @${p.authorLogin} · ${formatTime(p.updatedAt, tz)}`} trailing={<StatusChip tone="info" label="Pull request" />} />)}
          {res.data.findings.map((f: any) => <RowItem key={f.id} onClick={() => navigate(`/quality/${f.prId}/findings/${f.id}`)} primary={`${f.code} · ${f.title}`} secondary={f.filePath ? `${f.filePath}:${f.line}` : undefined} trailing={<SeverityChip value={f.severity} />} />)}
          {res.data.projects.map((p: any) => <RowItem key={p.id} onClick={() => navigate(`/projects/${p.id}`)} primary={p.fullName} trailing={<StatusChip tone="neutral" label="Dự án" />} />)}
        </Section>
      )}
    </>
  );
}
