import { Alert, Checkbox, FormControl, FormControlLabel, InputLabel, MenuItem, Select, Stack, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ErrorState, GlassButton, PageHeader, Section, StatusChip } from '@prq/ui';
import { api, ApiError, useApi } from '@prq/api';

/** RUN-02 · /runs/new?pr= — pick configured scenarios, or open a Runbox to try things by hand. */
export function NewRun() {
  const [params, setParams] = useSearchParams();
  const prId = params.get('pr') ?? '';
  const navigate = useNavigate();
  const pulls = useApi<any>('/v1/pulls?state=open&pageSize=100');
  const pr = pulls.data?.items.find((p: any) => p.id === prId);
  const project = useApi<any>(pr ? `/v1/projects/${pr.repoId}` : null);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  useEffect(() => { if (project.data) setSelected(project.data.scenarios.filter((s: any) => s.enabled).map((s: any) => s.id)); }, [project.data]);
  const run = async () => { setBusy(true); setError(null); try { const r = await api.post<any>('/v1/runs', { prId, scenarioIds: selected }); navigate(`/runs/${r.id}`); } catch (e) { setError(e as ApiError); } finally { setBusy(false); } };
  const runbox = async () => { setBusy(true); setError(null); try { const r = await api.post<any>('/v1/runbox', { prId }); navigate(`/runs/${r.id}/preview?tab=test`); } catch (e) { setError(e as ApiError); } finally { setBusy(false); } };
  const canOperate = project.data?.repo.actions.includes('runbox');
  return (
    <>
      <PageHeader code="RUN-02" title="Chọn kịch bản kiểm chứng" subtitle="Chạy kịch bản đã cấu hình trên commit hiện tại của PR, hoặc mở Runbox để tự thao tác." />
      <Section title="Pull request">
        <FormControl size="small" fullWidth><InputLabel id="nrun-pr">Pull request</InputLabel>
          <Select labelId="nrun-pr" label="Pull request" value={prId} onChange={(e) => setParams({ pr: e.target.value })}>{(pulls.data?.items ?? []).map((p: any) => <MenuItem key={p.id} value={p.id}>{p.repo} · #{p.number} {p.title}</MenuItem>)}</Select></FormControl>
      </Section>
      {project.data && (
        <Section title="Kịch bản">
          {project.data.scenarios.length === 0 && <Alert severity="info">Repository chưa có kịch bản. Quản trị dự án cấu hình tại Cấu hình kiểm thử.</Alert>}
          <Stack>
            {project.data.scenarios.map((s: any) => (
              <FormControlLabel key={s.id} disabled={!s.enabled} control={<Checkbox checked={selected.includes(s.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, s.id] : selected.filter((x) => x !== s.id))} />}
                label={<Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap"><Typography>{s.name}</Typography><StatusChip tone="neutral" label={s.kind} />{s.required && <StatusChip tone="info" label="bắt buộc" />}</Stack>} />
            ))}
          </Stack>
          {!canOperate && <ErrorState error={{ code: 'action_denied', message: 'Cần quyền ghi Git và quyền mở Runbox để chạy kiểm chứng.' }} />}
          {error && <ErrorState error={error} />}
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 1 }}>
            <GlassButton disabled={!canOperate || selected.length === 0 || busy} onClick={run}>Chạy {selected.length} kịch bản</GlassButton>
            {project.data.runtime && <GlassButton arrow={false} disabled={!canOperate || busy} onClick={runbox}>Mở Runbox ({project.data.runtime.tools.join(', ')})</GlassButton>}
          </Stack>
        </Section>
      )}
    </>
  );
}
