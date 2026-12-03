import { Alert, Box, Button, Card, Chip, Collapse, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { api, ApiError, useApi, useTz, type RunboxEvent } from '@prq/api';
import { AgentActivity, AgentIdentity, AiContent, ErrorState, GlassButton, LoadingState, formatTime } from '@prq/ui';
import { useTranslations } from '@prq/i18n';

export interface GuideStep { action: string; selector?: string | null; value?: string | null; note?: string | null }
export interface GuideTarget { id: string; title: string; why?: string; kind: string; route: string; viewport?: number[] | null; mocks: Record<string, string | null>; steps: GuideStep[]; expect?: string; files?: string[] }

/**
 * Places to check for this pull request (from the environment agent). Opening one serves the mock scenarios it needs,
 * points the preview at its route and viewport, and runs its steps in the preview, so nobody has to hunt for the screen.
 */
export function GuideCard({ sessionId, ready, guideVersion, onApplied }: { sessionId: string; ready: boolean; guideVersion: number; onApplied: (settings: any, target: GuideTarget) => void }) {
  const t = useTranslations('runbox.guide');
  const q = useApi<any>(`/v1/runbox/${sessionId}/guide?v=${guideVersion}`);
  const [busy, setBusy] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [open, setOpen] = useState(true);
  const apply = async (target: GuideTarget) => {
    setBusy(target.id); setError(null);
    try { const r = await api.post<any>(`/v1/runbox/${sessionId}/guide/${encodeURIComponent(target.id)}/apply`, {}); setActive(target.id); onApplied(r.settings, r.target); }
    catch (e) { setError(e as ApiError); }
    finally { setBusy(null); }
  };
  const regenerate = async () => { setError(null); try { await api.post(`/v1/runbox/${sessionId}/guide/regenerate`, {}); q.refetch(); } catch (e) { setError(e as ApiError); } };
  const status = q.data?.status ?? 'pending';
  return (
    <Card sx={{ p: 1.75, mb: 1.5 }} component="section" aria-label={t('title')} data-testid="runbox-guide">
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: open ? 1 : 0 }}>
        <Typography variant="h3" component="h2" sx={{ flex: 1 }}>{t('title')}</Typography>
        {status === 'ready' && <Button size="small" onClick={regenerate} disabled={!ready}>{t('regenerate')}</Button>}
        <Button size="small" onClick={() => setOpen((o) => !o)}>{open ? t('hide') : t('show')}</Button>
      </Stack>
      <Collapse in={open}>
        {q.isLoading ? <LoadingState rows={1} /> : status === 'pending' || status === 'generating' ? (
          ready ? <AgentActivity role="runbox_env" message={t('generating')} busy /> : <Typography variant="body2" color="text.secondary">{t('waiting')}</Typography>
        ) : status === 'failed' ? (
          <Alert severity="warning" action={<Button onClick={regenerate} disabled={!ready}>{t('retry')}</Button>}>{q.data.error ?? t('failed')}</Alert>
        ) : (
          <Stack spacing={1}>
            {q.data.targets.length === 0 && <Typography variant="body2" color="text.secondary">{t('none')}</Typography>}
            {q.data.targets.map((g: GuideTarget) => (
              <Box key={g.id} sx={(th) => ({ border: `1px solid ${active === g.id ? th.palette.primary.main : th.palette.prq.line}`, borderRadius: 1, p: 1.25 })} data-target={g.id}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{g.title}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      <Chip size="small" label={t(`kind.${g.kind}` as any)} sx={{ mr: 0.5, height: 18 }} />{g.route}{g.viewport ? ` · ${g.viewport.join('×')}` : ''}
                      {Object.entries(g.mocks ?? {}).map(([m, s]) => ` · ${t('mock', { mock: m, scenario: s ?? t('defaultScenario') })}`).join('')}
                    </Typography>
                    {g.why && <AiContent variant="caption" text={g.why} />}
                    {g.expect && <AiContent variant="caption" color="text.secondary" text={t('expect', { text: g.expect })} />}
                  </Box>
                  <GlassButton size="small" disabled={!ready || busy !== null} onClick={() => apply(g)} data-testid={`guide-open-${g.id}`}>{busy === g.id ? t('opening') : t('open')}</GlassButton>
                </Stack>
                {g.steps.length > 0 && (
                  <Typography variant="caption" color="text.secondary" component="ol" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
                    {g.steps.map((s, i) => <li key={i}>{s.note ? <AiContent variant="caption" text={s.note} /> : `${s.action} ${s.selector ?? ''} ${s.value ?? ''}`}</li>)}
                  </Typography>
                )}
              </Box>
            ))}
          </Stack>
        )}
        {error && <ErrorState error={error} />}
      </Collapse>
    </Card>
  );
}

/** What each mock stands in for (backend API or third-party host), who uses it, its data, calls received and scenarios. */
export function MocksTab({ sessionId, ready, refreshKey }: { sessionId: string; ready: boolean; refreshKey: number }) {
  const t = useTranslations('runbox.data');
  const tz = useTz();
  // Refreshed by session events (scenario switches, places opened) and on demand; no polling, so an idle database can sleep.
  const q = useApi<any>(ready ? `/v1/runbox/${sessionId}/mocks?k=${refreshKey}` : null);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const setScenario = async (mockId: string, scenario: string) => {
    setError(null);
    try { await api.put(`/v1/runbox/${sessionId}/mocks/${encodeURIComponent(mockId)}`, { scenario: scenario === DEFAULT ? null : scenario }); q.refetch(); }
    catch (e) { setError(e as ApiError); }
  };
  if (!ready) return <Card sx={{ p: 1.75 }}><Typography color="text.secondary">{t('waiting')}</Typography></Card>;
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data;
  return (
    <>
      <Card sx={{ p: 1.75, mb: 1.5 }}>
        <Typography variant="h3" component="h2" sx={{ mb: 0.5 }}>{t('title')}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{t('hint')}</Typography>
        {d.mocks.length === 0 ? <Typography color="text.secondary">{t('none')}</Typography> : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead><TableRow><TableCell>{t('col.mock')}</TableCell><TableCell>{t('col.replaces')}</TableCell><TableCell>{t('col.usedBy')}</TableCell><TableCell align="right">{t('col.calls')}</TableCell><TableCell>{t('col.scenario')}</TableCell></TableRow></TableHead>
              <TableBody>
                {d.mocks.map((m: any) => [
                  <TableRow key={m.id} hover data-mock={m.id}>
                    <TableCell sx={{ cursor: 'pointer' }} onClick={() => setOpen(open === m.id ? null : m.id)}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{m.name}</Typography>
                      <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>{m.method} {m.path}</Typography>
                    </TableCell>
                    <TableCell sx={{ minWidth: 220 }}><Typography variant="body2">{m.target === 'app-api' ? t('appApi') : m.target}</Typography><AiContent variant="caption" color="text.secondary" text={m.description} /></TableCell>
                    <TableCell><Typography variant="caption">{(m.usedBy ?? []).join(', ') || '—'}</Typography></TableCell>
                    <TableCell align="right">{m.hits}</TableCell>
                    <TableCell>
                      <TextField select size="small" fullWidth={false} value={m.active ?? DEFAULT} onChange={(e) => setScenario(m.id, e.target.value)} sx={{ minWidth: 140 }} inputProps={{ 'aria-label': t('col.scenario') }}>
                        <MenuItem value={DEFAULT}>{t('default', { status: m.status })}</MenuItem>
                        {m.scenarios.map((s: any) => <MenuItem key={s.name} value={s.name}>{s.name} ({s.status}){s.description ? ` · ${s.description}` : ''}</MenuItem>)}
                      </TextField>
                    </TableCell>
                  </TableRow>,
                  open === m.id && (
                    <TableRow key={m.id + '-body'}><TableCell colSpan={5}>
                      <Typography variant="caption" color="text.secondary">{t('body')}</Typography>
                      <Box component="pre" sx={{ m: 0, p: 1, bgcolor: 'action.hover', borderRadius: 1, fontSize: 12, overflow: 'auto', maxHeight: 240 }}>{pretty(m.active ? m.scenarios.find((s: any) => s.name === m.active)?.body : m.body)}</Box>
                    </TableCell></TableRow>
                  ),
                ])}
              </TableBody>
            </Table>
          </Box>
        )}
        {error && <ErrorState error={error} />}
      </Card>
      {d.unmatched.length > 0 && (
        <Alert severity="warning" sx={{ mb: 1.5 }}>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>{t('unmatched')}</Typography>
          {d.unmatched.map((u: any) => <Typography key={u.call} variant="body2" sx={{ fontFamily: 'monospace' }}>{u.call} × {u.count}</Typography>)}
          <Typography variant="caption">{t('unmatchedHint')}</Typography>
        </Alert>
      )}
      <Card sx={{ p: 1.75 }}>
        <Stack direction="row" alignItems="center" sx={{ mb: 1 }}><Typography variant="h3" component="h2" sx={{ flex: 1 }}>{t('recent')}</Typography><Button size="small" onClick={() => q.refetch()} disabled={q.isFetching}>{t('refresh')}</Button></Stack>
        {d.recent.length === 0 ? <Typography variant="body2" color="text.secondary">{t('noCalls')}</Typography> : d.recent.map((h: any, i: number) => (
          <Typography key={i} variant="body2" sx={{ fontFamily: 'monospace', fontSize: 12 }}>
            {formatTime(h.at, tz)} · {h.method} {h.path} → {h.status} {h.mockId ? `· ${h.mockId}${h.scenario ? ` (${h.scenario})` : ''}` : `· ${t('noMock')}`}
          </Typography>
        ))}
      </Card>
    </>
  );
}

const DEFAULT = '__default';

function pretty(body?: string) {
  if (!body) return '';
  try { return JSON.stringify(JSON.parse(body), null, 2); } catch { return body; }
}

/** A start failed because of the repository's own code: the agent's explanation, where, and a button to ask for a fix. */
export function CodeErrorAlert({ events, onAskFix }: { events: RunboxEvent[]; onAskFix: (text: string) => void }) {
  const t = useTranslations('runbox.codeError');
  const last = [...events].reverse().find((e) => ['env.code_error', 'env.unresolved', 'env.ready', 'env.hot_reload'].includes(e.type));
  if (!last || last.type === 'env.ready' || last.type === 'env.hot_reload') return null;
  const p = last.payload;
  const where = p.file ? `${p.file}${p.line ? `:${p.line}` : ''}` : '';
  return (
    <Alert severity={last.type === 'env.code_error' ? 'error' : 'warning'} sx={{ mb: 1.5 }} data-testid="runbox-code-error"
      action={last.type === 'env.code_error' ? <Button color="inherit" onClick={() => onAskFix(t('prompt', { summary: p.message, where, suggestion: p.suggestion ?? '' }))}>{t('askFix')}</Button> : undefined}>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>{last.type === 'env.code_error' ? t('title') : t('unresolved')}</Typography>
      <AgentIdentity role="runbox_env" size={24} />
      <AiContent variant="body2" text={p.message} />{where && <Typography variant="caption" component="div">{where}</Typography>}
      {p.explanation && <AiContent variant="caption" text={p.explanation} />}
      {p.suggestion && <AiContent variant="caption" text={t('suggestion', { text: p.suggestion })} />}
    </Alert>
  );
}

