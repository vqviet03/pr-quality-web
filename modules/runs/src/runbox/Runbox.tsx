import { Alert, Box, Button, Card, Chip, Collapse, FormControlLabel, Stack, Switch, Tab, Tabs, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import ChevronRight from '@mui/icons-material/ChevronRight';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DiffView, ErrorState, GlassButton, KeyValue, LoadingState, LogView, RunStatusChip, StatusChip, useIsMobile, shortSha, type LogLine } from '@prq/ui';
import { api, ApiError, useApi, useRunboxEvents } from '@prq/api';
import { ActivityPanel, ChatPanel, EnvPanel } from './Panels';
import { HttpTool, TerminalTool, WebTool } from './Tools';

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** RUN-05 · /runs/:id/preview?tab=config|test|mocks|logs&tool=web|terminal|http — owner-only server-side Runbox. */
export function Runbox() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'test';
  const mobile = useIsMobile();
  const navigate = useNavigate();
  const q = useApi<any>(`/v1/runbox/${id}`, { refetchInterval: 10_000 });
  const ended = q.data?.session.status === 'Ended';
  const { events, connection, lostAt } = useRunboxEvents(id, Boolean(q.data) && !ended);
  const changes = useApi<any[]>(`/v1/runbox/${id}/changes`);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [expired, setExpired] = useState(false);
  const [sideOpen, setSideOpen] = useState(true);
  const [mobilePanel, setMobilePanel] = useState<string | null>(null);
  const [openChange, setOpenChange] = useState<string | null>(null);
  const [prefill, setPrefill] = useState<any>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [now, setNow] = useState(Date.now());
  const [settings, setSettings] = useState<any>(null);
  useEffect(() => { if (q.data && !settings) setSettings(q.data.session.settings); }, [q.data, settings]);

  // Heartbeat keeps the session alive; the server reclaims it when heartbeats stop or after 20 minutes.
  useEffect(() => {
    if (!q.data || ended) return;
    const beat = async () => { try { const r = await api.post<any>(`/v1/runbox/${id}/heartbeat`); setRemaining(r.remainingSeconds); } catch (e) { if ((e as ApiError).code === 'session_ended') { setExpired(true); q.refetch(); } } };
    beat(); const h = setInterval(beat, 15_000);
    const close = () => navigator.sendBeacon?.(api.url(`/v1/runbox/${id}/close`));
    window.addEventListener('pagehide', close);
    return () => { clearInterval(h); window.removeEventListener('pagehide', close); };
  }, [q.data?.session.id, ended]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setInterval(() => { setNow(Date.now()); setRemaining((r) => (r == null ? r : Math.max(0, r - 1))); }, 1000); return () => clearInterval(t); }, []);
  useEffect(() => { if (events.some((e) => e.type === 'session.ended')) { setExpired(true); q.refetch(); } }, [events.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (events.length) changes.refetch(); }, [events.filter((e) => e.channel === 'activity').length]); // eslint-disable-line react-hooks/exhaustive-deps

  const envVersion = useMemo(() => Math.max(q.data?.session.workspaceVersion ?? 1, ...events.map((e) => e.version)), [events, q.data]);
  const envStatus = useMemo(() => {
    const last = [...events].reverse().find((e) => ['env.ready', 'env.hot_reload', 'env.restarting', 'env.failed', 'env.preparing'].includes(e.type));
    if (!last) return q.data?.session.status ?? 'Starting';
    return { 'env.ready': 'Ready', 'env.hot_reload': 'Ready', 'env.restarting': 'Restarting', 'env.failed': 'Failed', 'env.preparing': 'Starting' }[last.type]!;
  }, [events, q.data]);
  // Reload the preview only for new code versions (v2+); replayed events of the initial start must not remount it.
  const reloadKey = useMemo(() => events.filter((e) => (e.type === 'env.ready' || e.type === 'env.hot_reload') && e.version > 1).length, [events]);

  const saveSettings = useCallback(async (s: any) => { setSettings(s); try { await api.patch(`/v1/runbox/${id}`, s); } catch (e) { setError(e as ApiError); } }, [id]);
  const act = async (fn: () => Promise<unknown>) => { setError(null); try { await fn(); changes.refetch(); } catch (e) { setError(e as ApiError); } };

  if (q.isLoading) return <LoadingState label="Đang mở phiên Runbox…" />;
  if (q.error) return <ErrorState error={q.error} />;
  const s = q.data.session; const cfg = q.data.config;
  const label = `PR #${s.prNumber}${s.solutionLabel ? ` · Giải pháp ${s.solutionLabel}` : ''} · Runbox riêng`;
  const tools: string[] = s.tools;
  const tool = params.get('tool') ?? tools[0] ?? 'web';
  const lostSeconds = lostAt ? Math.round((now - lostAt) / 1000) : 0;

  if (ended || expired) {
    const reopen = async () => { try { const r = await api.post<any>('/v1/runbox', { prId: s.prId, solutionId: s.solutionId, draftVersion: s.draftVersion }); navigate(`/runs/${r.id}/preview?tab=test`); } catch (e) { setError(e as ApiError); } };
    const reason: Record<string, string> = { expired: 'đã hết thời hạn 20 phút', heartbeat_lost: 'mất tín hiệu từ trình duyệt', tab_closed: 'bạn đã rời tab', stopped_by_owner: 'bạn đã dừng phiên', runner_restarted: 'runner khởi động lại' };
    return (
      <Card sx={{ p: 2.25 }} data-screen="STA-07">
        <Typography variant="h2" component="h1">{s.code} · Phiên Runbox đã kết thúc</Typography>
        <Typography sx={{ my: 1 }}>Phiên {reason[s.endReason] ?? 'đã đóng'}. Môi trường, kết nối và quyền truy cập đã được thu hồi. Thay đổi đã áp dụng vẫn xem được ở Test & Mock của giải pháp.</Typography>
        {error && <ErrorState error={error} />}
        <Stack direction="row" spacing={1}><GlassButton onClick={reopen}>Mở phiên mới</GlassButton><Button onClick={() => navigate(`/quality/${s.prId}`)}>Về PR</Button></Stack>
      </Card>
    );
  }

  const openFromPanel = (c: string) => { setOpenChange(c); setParams({ tab: 'mocks' }); };
  const activityPanel = <ActivityPanel events={events} onOpenChange={openFromPanel} />;
  const envPanel = <EnvPanel events={events} status={envStatus} version={envVersion} />;
  const chatPanel = (
    <ChatPanel events={events} sessionLabel={`${label.replace(' · Runbox riêng', '')} · Phiên ${s.code}`} disabled={connection === 'closed'} onOpenChange={openFromPanel}
      onSend={async (t) => { await act(() => api.post(`/v1/runbox/${id}/chat`, { text: t })); }} />
  );

  return (
    <Box data-screen="RUN-05">
      <Card sx={{ p: { xs: 1.75, sm: 2.25 }, mb: 2 }}>
        <Typography variant="h2" component="h1">{s.code} · {({ config: 'Cấu hình', test: 'Kiểm thử', mocks: 'Test & Mock', logs: 'Nhật ký' } as Record<string, string>)[tab]}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{label}</Typography>
        <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
          <StatusChip tone={(remaining ?? 999) < 120 ? 'warn' : 'info'} label={`Còn ${fmt(remaining ?? s.remainingSeconds)} · tự đóng khi rời tab`} />
          <RunStatusChip value={envStatus} /><Chip size="small" label={`v${envVersion}`} /><Chip size="small" label={`commit ${shortSha(s.commitSha)}`} />
          <StatusChip tone={connection === 'open' ? 'success' : connection === 'closed' ? 'neutral' : 'warn'} label={connection === 'open' ? 'Realtime' : connection === 'reconnecting' ? 'Đang kết nối lại' : connection === 'connecting' ? 'Đang kết nối' : 'Đã đóng'} />
          <GlassButton size="small" onClick={() => act(() => api.post(`/v1/runbox/${id}/stop`)).then(() => q.refetch())}>Dừng phiên</GlassButton>
        </Stack>
      </Card>
      {connection === 'reconnecting' && lostSeconds >= 2 && <Alert severity="warning" sx={{ mb: 2, borderRadius: 1 }} data-screen="STA-06">Mất kết nối realtime {lostSeconds} giây — đang kết nối lại. Sự kiện bỏ lỡ sẽ được phát lại theo thứ tự khi kết nối lại; preview vẫn dùng được.</Alert>}
      {error && <ErrorState error={error} />}
      <Tabs value={tab} onChange={(_, v) => setParams({ tab: v, ...(v === 'test' ? { tool } : {}) })} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2 }} aria-label="Runbox">
        <Tab value="config" label="Cấu hình" /><Tab value="test" label="Kiểm thử" /><Tab value="mocks" label="Test & Mock" /><Tab value="logs" label="Nhật ký" />
      </Tabs>
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {tab === 'test' && (
            <>
              <ToggleButtonGroup size="small" exclusive value={tool} onChange={(_, v) => v && setParams({ tab: 'test', tool: v })} sx={{ mb: 1.5 }} aria-label="Công cụ kiểm thử">
                {tools.includes('web') && <ToggleButton value="web">Web</ToggleButton>}
                {tools.includes('terminal') && <ToggleButton value="terminal">Terminal</ToggleButton>}
                {tools.includes('http') && <ToggleButton value="http">HTTP</ToggleButton>}
              </ToggleButtonGroup>
              {tool === 'web' && settings && <WebTool sessionId={id!} previewBase={s.previewBase} routes={cfg.routes} viewports={cfg.viewports} settings={settings} saveSettings={saveSettings} envVersion={envVersion} reloadKey={reloadKey} status={envStatus} />}
              {tool === 'terminal' && <TerminalTool sessionId={id!} events={events} disabled={envStatus === 'Starting'} />}
              {tool === 'http' && settings && <HttpTool sessionId={id!} events={events} prefill={prefill} disabled={envStatus !== 'Ready'} settings={settings} saveSettings={saveSettings} />}
            </>
          )}
          {tab === 'mocks' && <TestMock id={id!} changes={changes.data ?? []} scenarios={q.data.scenarios} events={events} openChange={openChange} act={act}
            onUseRequest={(r) => { setPrefill({ ...r }); setParams({ tab: 'test', tool: 'http' }); }} />}
          {tab === 'logs' && <Logs events={events} />}
          {tab === 'config' && settings && <Config cfg={cfg} s={s} settings={settings} saveSettings={saveSettings} />}
          {mobile && (
            <Box sx={{ mt: 2 }}>
              <ToggleButtonGroup size="small" exclusive value={mobilePanel} onChange={(_, v) => setMobilePanel(v)} fullWidth aria-label="Mở vùng theo dõi">
                <ToggleButton value="chat">Chat</ToggleButton><ToggleButton value="activity">Hoạt động</ToggleButton><ToggleButton value="env">Môi trường</ToggleButton>
              </ToggleButtonGroup>
              <Collapse in={Boolean(mobilePanel)} sx={{ mt: 1.5 }}>
                {mobilePanel === 'chat' && chatPanel}
                {mobilePanel === 'activity' && activityPanel}
                {mobilePanel === 'env' && envPanel}
              </Collapse>
            </Box>
          )}
        </Box>
        {!mobile && (
          <Box sx={{ width: sideOpen ? 340 : 40, flexShrink: 0, transition: 'width .2s' }}>
            <Button size="small" onClick={() => setSideOpen((o) => !o)} aria-label={sideOpen ? 'Thu gọn thanh bên' : 'Mở thanh bên'} sx={{ minWidth: 0, mb: 1 }}>{sideOpen ? <ChevronRight /> : <ChevronLeft />}</Button>
            {sideOpen && <>{activityPanel}{envPanel}{chatPanel}</>}
          </Box>
        )}
      </Box>
    </Box>
  );
}

function TestMock({ id, changes, scenarios, events, openChange, act, onUseRequest }: { id: string; changes: any[]; scenarios: any[]; events: any[]; openChange: string | null; act: (fn: () => Promise<unknown>) => Promise<void>; onUseRequest: (r: any) => void }) {
  const kind: Record<string, string> = { code: 'Code nháp', test: 'Test / assertion', mock: 'Mock', fixture: 'Fixture', request: 'Request mẫu' };
  const results = events.filter((e) => e.type === 'scenario.finished').slice(-12).reverse();
  return (
    <>
      <Card sx={{ p: 1.75, mb: 2 }}>
        <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap" sx={{ mb: 1 }}>
          <Typography variant="h3" component="h2" sx={{ flex: 1 }}>Kịch bản</Typography>
          <GlassButton size="small" onClick={() => act(() => api.post(`/v1/runbox/${id}/rerun`, {}))}>Chạy lại tất cả</GlassButton>
        </Stack>
        <Typography variant="body2" color="text.secondary">{scenarios.map((s) => s.name).join(' · ')} · cùng test trong tests/runbox/*.scenario.json</Typography>
        {results.map((e) => <Stack key={e.seq} direction="row" spacing={1} alignItems="center" sx={{ mt: 0.75 }}><Chip size="small" label={`v${e.version}`} /><Typography variant="body2" sx={{ flex: 1 }}>{e.payload.name}</Typography><RunStatusChip value={e.payload.status} /></Stack>)}
      </Card>
      {changes.length === 0 && <Card sx={{ p: 1.75 }}><Typography color="text.secondary">Chưa có thay đổi. Nhờ agent trong chat: chỉnh code nháp, thêm test/assertion, tạo mock, chỉnh fixture hoặc tạo request mẫu.</Typography></Card>}
      {changes.slice().reverse().map((c) => (
        <Card key={c.id} sx={(t) => ({ p: 1.75, mb: 1.5, borderColor: openChange === c.id ? t.palette.primary.main : undefined })} data-change={c.code}>
          <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap" sx={{ mb: 1 }}>
            <Typography variant="subtitle1" sx={{ flex: 1 }}>{c.code} · {c.title}</Typography>
            <StatusChip tone="neutral" label={kind[c.kind] ?? c.kind} />
            <StatusChip tone={c.status === 'Applied' ? 'success' : c.status === 'Reverted' ? 'neutral' : 'info'} label={c.status === 'Applied' ? `Đã áp dụng · v${c.appliedVersion}` : c.status === 'Reverted' ? 'Đã hoàn tác' : c.status === 'Discarded' ? 'Đã bỏ' : 'Đề xuất'} />
          </Stack>
          {c.files.map((f: any) => <DiffView key={f.path} path={f.path} lines={f.diff} language={f.path.split('.').pop()} beforeLabel="Hiện tại" afterLabel="Bản nháp" defaultMode="unified" />)}
          {c.request && <Box component="pre" sx={{ bgcolor: '#0b1626', color: '#e6eef8', p: 1, borderRadius: 1, overflow: 'auto', fontSize: 13 }}>{c.request.method} {c.request.path}{'\n'}{c.request.body}</Box>}
          <Stack direction="row" spacing={1}>
            {c.kind === 'request' ? <GlassButton size="small" onClick={() => onUseRequest(c.request)}>Mở trong HTTP</GlassButton> : c.status === 'Applied'
              ? <Button size="small" onClick={() => act(() => api.post(`/v1/runbox/${id}/changes/${c.id}/revert`))}>Hoàn tác</Button>
              : c.status === 'Proposed' && <GlassButton size="small" data-testid={`apply-${c.code}`} onClick={() => act(() => api.post(`/v1/runbox/${id}/changes/${c.id}/apply`))}>Áp dụng vào phiên</GlassButton>}
            {c.status === 'Proposed' && <Button size="small" color="inherit" onClick={() => act(() => api.post(`/v1/runbox/${id}/changes/${c.id}/discard`))}>Bỏ</Button>}
          </Stack>
        </Card>
      ))}
    </>
  );
}

function Logs({ events }: { events: any[] }) {
  const lines: LogLine[] = events.flatMap((e): LogLine[] => {
    if (e.type === 'env.output') return [{ id: e.seq, source: e.payload.stream, level: e.payload.stream === 'stderr' ? 'warn' : 'info', text: `[${e.payload.source}] ${e.payload.text}`, version: `v${e.version}` }];
    if (e.type === 'log') return [{ id: e.seq, source: e.payload.source, level: e.payload.level, text: e.payload.text, scenario: e.payload.scenario, version: `v${e.version}` }];
    if (e.type === 'terminal.output') return [{ id: e.seq, source: e.payload.stream, level: e.payload.stream === 'stderr' ? 'warn' : 'info', text: `[terminal] ${e.payload.text}`, version: `v${e.version}` }];
    if (e.type === 'http.exchange') return [{ id: e.seq, source: 'http', level: e.payload.response.status >= 400 ? 'warn' : 'info', text: `${e.payload.request.method} ${e.payload.request.path} → ${e.payload.response.status} (${e.payload.response.timeMs} ms)`, version: `v${e.version}` }];
    if (e.channel === 'env' && e.type.startsWith('env.')) return [{ id: e.seq, source: 'system', level: e.type === 'env.failed' ? 'error' : 'info', text: e.payload.message ?? e.type, version: `v${e.version}` }];
    if (e.channel === 'activity') return [{ id: e.seq, source: 'agent', level: e.payload.status === 'failed' ? 'error' : 'info', text: `${e.type} ${e.payload.name ?? e.payload.title ?? e.payload.path ?? ''} ${e.payload.status ?? ''}`, version: `v${e.version}` }];
    return [];
  });
  return <Card sx={{ p: 1.75 }}><Typography variant="h3" component="h2" sx={{ mb: 1 }}>Nhật ký theo nguồn và phiên bản</Typography><LogView lines={lines} height={520} empty="Chưa có sự kiện." /></Card>;
}

function Config({ cfg, s, settings, saveSettings }: { cfg: any; s: any; settings: any; saveSettings: (x: any) => void }) {
  return (
    <Card sx={{ p: 1.75 }}>
      <KeyValue items={[
        ['Nguồn code', `commit ${shortSha(cfg.source.commit)}${cfg.source.solution ? ` + giải pháp ${cfg.source.solution} (bản nháp v${cfg.source.draftVersion})` : ''}`],
        ['Công cụ theo repo', s.tools.join(', ')], ['Khởi động', cfg.startCommand], ['Build', cfg.buildCommand ?? 'Không cần'], ['Readiness', cfg.readinessPath],
        ['Cập nhật nóng', cfg.hotReloadGlobs.join(', ')], ['Route', cfg.routes.join(', ')], ['Viewport', cfg.viewports.map((v: number[]) => v.join('×')).join(', ')],
        ['Hồ sơ tài nguyên', `CPU ${cfg.resources.cpuSeconds}s · RAM ${cfg.resources.memoryMb} MB · lệnh tối đa ${cfg.resources.commandTimeoutSeconds}s`],
        ['Mạng', cfg.network === 'none' ? 'Không có mạng ngoài (ứng dụng nghe qua unix socket)' : cfg.network], ['Lưu bằng chứng', cfg.evidencePolicy],
      ]} />
      <Stack sx={{ mt: 1.5 }}>
        <FormControlLabel control={<Switch checked={settings.rerunOnChange} onChange={(e) => saveSettings({ ...settings, rerunOnChange: e.target.checked })} />} label="Tự chạy lại kịch bản khi áp dụng thay đổi" />
        <FormControlLabel control={<Switch checked={settings.autoResendWrites} disabled={!cfg.allowWriteResend} onChange={(e) => saveSettings({ ...settings, autoResendWrites: e.target.checked })} />} label={`Tự gửi lại request ghi${cfg.allowWriteResend ? '' : ' (môi trường không cho phép)'}`} />
      </Stack>
    </Card>
  );
}
