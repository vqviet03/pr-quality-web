import { Box, Button, Card, Link, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import type { RunboxEvent } from '@prq/api';
import { AgentActivity, AgentIdentity, AiContent, GlassButton, RunStatusChip, StatusChip } from '@prq/ui';
import { useTranslations } from '@prq/i18n';
import { chatFrom, tlabel, typeKey } from './model';

/** Agent activity: only observable actions with file, step, time, status and result links. */
export function ActivityPanel({ events, onOpenChange }: { events: RunboxEvent[]; onOpenChange: (id: string) => void }) {
  const items = events.filter((e) => e.channel === 'activity').slice(-30).reverse();
  const t = useTranslations('runbox.activity');
  return (
    <Card sx={{ p: 1.75, mb: 1.5 }} component="section" aria-label={t('label')}>
      <Typography variant="h3" component="h2" sx={{ mb: 1 }}>{t('title')}</Typography>
      <Box sx={{ maxHeight: 220, overflow: 'auto' }} role="log" aria-live="polite">
        {items.length === 0 && <Typography variant="body2" color="text.secondary">{t('none')}</Typography>}
        {items.map((e) => {
          const p = e.payload;
          return (
            <Box key={e.seq} sx={{ mb: 0.75 }} data-type={e.type}>
              {e.type.startsWith('guide.') && <AgentIdentity role="runbox_env" size={24} />}
              {e.type.startsWith('agent.') && <AgentIdentity role="fix_proposer" size={18} />}
              <Typography variant="body2"><b>{tlabel(e.createdAt)}</b> · v{e.version} · {t.has(`type.${typeKey(e.type)}` as any) ? t(`type.${typeKey(e.type)}` as any) : e.type}{p.path ? ` · ${p.path}` : ''}{p.files ? ` · ${p.files.join(', ')}` : ''}{p.name ? ` · ${p.name}` : ''}{p.title ? ` · ${p.title}` : ''}</Typography>
              <Stack direction="row" spacing={0.5} alignItems="center">
                {p.status && <RunStatusChip value={p.status} />}{p.mode && <StatusChip tone="info" label={p.mode === 'hot' ? t('hot') : t('restart')} />}
                {p.changeId && <Link component="button" variant="body2" onClick={() => onOpenChange(p.changeId)}>{t('viewDiff', { code: p.code })}</Link>}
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
  const env = events.filter((e) => e.channel === 'env' && (e.type.startsWith('env.') && e.type !== 'env.output' || e.type === 'artifact.created' || e.type.startsWith('screenshot.'))).slice(-6).reverse();
  const t = useTranslations('runbox.env');
  return (
    <Card sx={{ p: 1.75, mb: 1.5 }} component="section" aria-label={t('label')}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}><Typography variant="h3" component="h2">{t('title', { version })}</Typography><RunStatusChip value={status} /></Stack>
      {env.map((e) => <Box key={e.seq}>
        {e.type === 'screenshot.reviewed' && <AgentIdentity role="visual_inspector" size={24} />}
        {['env.setup', 'env.profile', 'env.diagnosing', 'env.repaired', 'env.code_error'].includes(e.type) && <AgentIdentity role="runbox_env" size={24} />}
        <Typography variant="body2" color={e.type === 'env.failed' ? 'error.main' : 'text.primary'} sx={{ mb: 0.5 }}>{tlabel(e.createdAt)} · v{e.version} · {e.type === 'artifact.created' ? t('artifact', { scenario: e.payload.scenario }) : t.has(`type.${typeKey(e.type)}` as any) ? t(`type.${typeKey(e.type)}` as any, { version: e.version, message: e.payload.message ?? '' }) : (e.payload.caption ?? e.payload.message ?? e.type)}</Typography></Box>)}
    </Card>
  );
}

/** Chat with the agent: two-way, streamed replies, sending/answering states. Proposed changes stay drafts until applied. */
export function ChatPanel({ events, onSend, disabled, onOpenChange, sessionLabel }: { events: RunboxEvent[]; onSend: (t: string) => Promise<void>; disabled?: boolean; onOpenChange: (id: string) => void; sessionLabel: string }) {
  const { messages, typing } = chatFrom(events);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const t = useTranslations('runbox.chat');
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [messages.length, typing]);
  const send = async () => { const t = text.trim(); if (!t) return; setSending(true); setText(''); try { await onSend(t); } finally { setSending(false); } };
  return (
    <Card sx={{ p: 1.75 }} component="section" aria-label={t('label')}>
      <AgentIdentity role="fix_proposer" />
      {(typing || sending) && <Box sx={{ p: 1, mb: 1 }}><AgentActivity role="fix_proposer" busy /></Box>}
      <Typography variant="caption" color="text.secondary">{sessionLabel}</Typography>
      <Box sx={{ maxHeight: 320, overflow: 'auto', my: 1 }} role="log" aria-live="polite">
        {messages.map((m) => (
          <Box key={m.id} sx={(t) => ({ border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, p: 1, mb: 1, bgcolor: m.role === 'user' ? 'background.default' : 'background.paper' })}>
            {m.role === 'user' ? <Typography variant="caption" color="text.secondary">{t('you')}</Typography>
              : <AgentIdentity role="fix_proposer" size={18}>{m.changeId && <Typography variant="caption" color="text.secondary">{t('pending')}</Typography>}</AgentIdentity>}
            {m.error && <Typography variant="caption" color="error" sx={{ display: 'block' }}>{t('replyFailed')}</Typography>}
            {m.role === 'user' || m.error ? <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.text}</Typography> : <AiContent variant="body2" text={m.text} />}
            {m.changeId && <Stack direction="row" spacing={1} sx={{ mt: 0.75 }}><Button size="small" onClick={() => onOpenChange(m.changeId!)}>{t('viewDiff', { code: m.changeCode ?? '' })}</Button></Stack>}
          </Box>
        ))}
        <div ref={end} />
      </Box>
      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.75 }}>{t('note')}</Typography>
      <TextField multiline minRows={2} label={t('field')} placeholder={t('placeholder')} value={text} disabled={disabled} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} inputProps={{ 'data-testid': 'runbox-chat-input' }} />
      <Box sx={{ mt: 1 }}><GlassButton size="small" onClick={send} disabled={disabled || !text.trim() || sending} data-testid="runbox-chat-send">{t('send')}</GlassButton></Box>
    </Card>
  );
}
