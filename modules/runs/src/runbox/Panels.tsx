import { Box, Button, Card, Link, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import type { RunboxEvent } from '@prq/api';
import { GlassButton, RunStatusChip, StatusChip } from '@prq/ui';
import { activityLabel, chatFrom, tlabel } from './model';

/** Agent activity: only observable actions with file, step, time, status and result links. */
export function ActivityPanel({ events, onOpenChange }: { events: RunboxEvent[]; onOpenChange: (id: string) => void }) {
  const items = events.filter((e) => e.channel === 'activity').slice(-30).reverse();
  return (
    <Card sx={{ p: 1.75, mb: 1.5 }} component="section" aria-label="Hoạt động agent">
      <Typography variant="h3" component="h2" sx={{ mb: 1 }}>Hoạt động agent · trực tiếp</Typography>
      <Box sx={{ maxHeight: 220, overflow: 'auto' }} role="log" aria-live="polite">
        {items.length === 0 && <Typography variant="body2" color="text.secondary">Chưa có hoạt động.</Typography>}
        {items.map((e) => {
          const p = e.payload;
          return (
            <Box key={e.seq} sx={{ mb: 0.75 }} data-type={e.type}>
              <Typography variant="body2"><b>{tlabel(e.createdAt)}</b> · v{e.version} · {activityLabel[e.type] ?? e.type}{p.path ? ` · ${p.path}` : ''}{p.files ? ` · ${p.files.join(', ')}` : ''}{p.name ? ` · ${p.name}` : ''}{p.title ? ` · ${p.title}` : ''}</Typography>
              <Stack direction="row" spacing={0.5} alignItems="center">
                {p.status && <RunStatusChip value={p.status} />}{p.mode && <StatusChip tone="info" label={p.mode === 'hot' ? 'cập nhật nóng' : 'khởi động lại'} />}
                {p.changeId && <Link component="button" variant="body2" onClick={() => onOpenChange(p.changeId)}>Xem diff {p.code}</Link>}
              </Stack>
              {p.steps?.filter((s: any) => s.error).map((s: any, i: number) => <Typography key={i} variant="caption" color="error.main" display="block">{s.name}: {s.error}</Typography>)}
            </Box>
          );
        })}
      </Box>
    </Card>
  );
}

/** Environment state: running version, build/restart, readiness and new artifacts. */
export function EnvPanel({ events, status, version }: { events: RunboxEvent[]; status: string; version: number }) {
  const env = events.filter((e) => e.channel === 'env' && (e.type.startsWith('env.') && e.type !== 'env.output' || e.type === 'artifact.created')).slice(-6).reverse();
  return (
    <Card sx={{ p: 1.75, mb: 1.5 }} component="section" aria-label="Môi trường">
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}><Typography variant="h3" component="h2">Môi trường · v{version}</Typography><RunStatusChip value={status} /></Stack>
      {env.map((e) => <Typography key={e.seq} variant="body2" color={e.type === 'env.failed' ? 'error.main' : 'text.primary'} sx={{ mb: 0.5 }}>{tlabel(e.createdAt)} · v{e.version} · {e.payload.message ?? (e.type === 'artifact.created' ? `Ảnh/trace mới · ${e.payload.scenario}` : e.type)}</Typography>)}
    </Card>
  );
}

/** Chat with the agent: two-way, streamed replies, sending/answering states. Proposed changes stay drafts until applied. */
export function ChatPanel({ events, onSend, disabled, onOpenChange, sessionLabel }: { events: RunboxEvent[]; onSend: (t: string) => Promise<void>; disabled?: boolean; onOpenChange: (id: string) => void; sessionLabel: string }) {
  const { messages, typing } = chatFrom(events);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [messages.length, typing]);
  const send = async () => { const t = text.trim(); if (!t) return; setSending(true); setText(''); try { await onSend(t); } finally { setSending(false); } };
  return (
    <Card sx={{ p: 1.75 }} component="section" aria-label="Chat với agent">
      <Typography variant="h3" component="h2" sx={{ mb: 1 }}>Chat với agent · Realtime</Typography>
      {(typing || sending) && <Box sx={(t) => ({ bgcolor: t.palette.prq.primary, borderRadius: 1, p: 1, mb: 1 })}><Typography variant="body2" sx={{ fontWeight: 600 }}>{sending && !typing ? 'Đang gửi…' : 'Tin nhắn · Đang nhận phản hồi'}</Typography></Box>}
      <Typography variant="caption" color="text.secondary">{sessionLabel}</Typography>
      <Box sx={{ maxHeight: 320, overflow: 'auto', my: 1 }} role="log" aria-live="polite">
        {messages.map((m) => (
          <Box key={m.id} sx={(t) => ({ border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, p: 1, mb: 1, bgcolor: m.role === 'user' ? 'background.default' : 'background.paper' })}>
            <Typography variant="caption" color="text.secondary">{m.role === 'user' ? 'Bạn' : `Agent${m.changeId ? ' · Đề xuất đang chờ' : ''}`}{!m.done ? ' · đang trả lời…' : ''}</Typography>
            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{m.text}</Typography>
            {m.changeId && <Stack direction="row" spacing={1} sx={{ mt: 0.75 }}><Button size="small" onClick={() => onOpenChange(m.changeId!)}>Xem diff {m.changeCode}</Button></Stack>}
          </Box>
        ))}
        <div ref={end} />
      </Box>
      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.75 }}>Thay đổi áp dụng trong bản nháp của phiên. Có thể xem diff, thử lại hoặc hoàn tác.</Typography>
      <TextField multiline minRows={2} label="Nhắn với agent" placeholder="Nhập yêu cầu sửa thử, thêm test hoặc mock…" value={text} disabled={disabled} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} inputProps={{ 'data-testid': 'runbox-chat-input' }} />
      <Box sx={{ mt: 1 }}><GlassButton size="small" onClick={send} disabled={disabled || !text.trim() || sending} data-testid="runbox-chat-send">Gửi</GlassButton></Box>
    </Card>
  );
}
