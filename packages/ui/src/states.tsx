import { Alert, AlertTitle, Box, Button, Skeleton, Stack, Typography } from '@mui/material';
import Inbox from '@mui/icons-material/Inbox';
import Lock from '@mui/icons-material/Lock';
import CloudOff from '@mui/icons-material/CloudOff';
import HourglassBottom from '@mui/icons-material/HourglassBottom';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import LinkIcon from '@mui/icons-material/Link';
import type { ReactNode } from 'react';
import { Section } from './layout';
import { useTranslations } from '@prq/i18n';

export function LoadingState({ label, rows = 3 }: { label?: string; rows?: number }) {
  const t = useTranslations('ui');
  return (
    <Section>
      <Typography role="status" aria-live="polite" variant="body2" color="text.secondary" sx={{ mb: 1 }}>{label ?? t('loading')}</Typography>
      <Stack spacing={1}>{Array.from({ length: rows }).map((_, i) => <Skeleton key={i} variant="rounded" height={52} />)}</Stack>
    </Section>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <Section>
      <Stack alignItems="center" textAlign="center" spacing={1} sx={{ py: 3 }}>
        <Inbox color="disabled" sx={{ fontSize: 40 }} />
        <Typography variant="h3">{title}</Typography>
        {description && <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 520 }}>{description}</Typography>}
        {action}
      </Stack>
    </Section>
  );
}

export interface ErrorLike { status?: number; code?: string; message?: string; details?: unknown }

const known: Record<string, { icon: ReactNode; severity: 'error' | 'warning' | 'info' }> = {
  not_found_or_forbidden: { icon: <Lock />, severity: 'warning' }, permission_denied: { icon: <Lock />, severity: 'warning' },
  action_denied: { icon: <Lock />, severity: 'warning' }, git_identity_required: { icon: <LinkIcon />, severity: 'info' },
  no_organization: { icon: <Lock />, severity: 'info' }, quota_exceeded: { icon: <HourglassBottom />, severity: 'warning' },
  session_ended: { icon: <HourglassBottom />, severity: 'info' }, ai_unavailable: { icon: <CloudOff />, severity: 'warning' }, network: { icon: <CloudOff />, severity: 'error' },
};

/** Error/permission/quota/disconnect states. Messages come from the API and never include protected content. */
export function ErrorState({ error, onRetry, action }: { error: ErrorLike | null | undefined; onRetry?: () => void; action?: ReactNode }) {
  const t = useTranslations('errors');
  const code = error?.code ?? '';
  const k = known[code] ?? { icon: <ErrorOutline />, severity: 'error' as const };
  const title = known[code] ? t(code as any) : t('generic');
  // Known codes get a localized message; others show the server's message (never protected content).
  const message = code && t.has(`messages.${code}` as any) ? t(`messages.${code}` as any) : error?.message ?? t('unknown');
  return (
    <Alert severity={k.severity} icon={k.icon} data-error={error?.code}
      sx={{ mb: 2, borderRadius: 1, flexWrap: { xs: 'wrap', sm: 'nowrap' }, '& .MuiAlert-message': { flex: 1, minWidth: 0 }, '& .MuiAlert-action': { ml: { xs: 0, sm: 'auto' }, pl: { xs: 4.5, sm: 2 }, width: { xs: '100%', sm: 'auto' } } }}
      action={<Box sx={{ display: 'flex', gap: 1 }}>{action}{onRetry && <Button color="inherit" size="small" onClick={onRetry}>{t('retry')}</Button>}</Box>}>
      <AlertTitle>{title}</AlertTitle>
      {message}
    </Alert>
  );
}
