import { Alert, AlertTitle, Box, Button, Skeleton, Stack, Typography } from '@mui/material';
import Inbox from '@mui/icons-material/Inbox';
import Lock from '@mui/icons-material/Lock';
import CloudOff from '@mui/icons-material/CloudOff';
import HourglassBottom from '@mui/icons-material/HourglassBottom';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import LinkIcon from '@mui/icons-material/Link';
import type { ReactNode } from 'react';
import { Section } from './layout';

export function LoadingState({ label = 'Đang tải…', rows = 3 }: { label?: string; rows?: number }) {
  return (
    <Section>
      <Typography role="status" aria-live="polite" variant="body2" color="text.secondary" sx={{ mb: 1 }}>{label}</Typography>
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

const known: Record<string, { title: string; icon: ReactNode; severity: 'error' | 'warning' | 'info' }> = {
  not_found_or_forbidden: { title: 'Không thể mở mục này', icon: <Lock />, severity: 'warning' },
  permission_denied: { title: 'Không có quyền truy cập', icon: <Lock />, severity: 'warning' },
  action_denied: { title: 'Không có quyền thao tác', icon: <Lock />, severity: 'warning' },
  git_identity_required: { title: 'Chưa liên kết GitHub', icon: <LinkIcon />, severity: 'info' },
  no_organization: { title: 'Chưa thuộc tổ chức', icon: <Lock />, severity: 'info' },
  quota_exceeded: { title: 'Đã hết hạn mức', icon: <HourglassBottom />, severity: 'warning' },
  session_ended: { title: 'Phiên đã kết thúc', icon: <HourglassBottom />, severity: 'info' },
  ai_unavailable: { title: 'AI tạm gián đoạn', icon: <CloudOff />, severity: 'warning' },
  network: { title: 'Mất kết nối máy chủ', icon: <CloudOff />, severity: 'error' },
};

/** Error/permission/quota/disconnect states. Messages come from the API and never include protected content. */
export function ErrorState({ error, onRetry, action }: { error: ErrorLike | null | undefined; onRetry?: () => void; action?: ReactNode }) {
  const k = (error?.code && known[error.code]) || { title: 'Đã có lỗi', icon: <ErrorOutline />, severity: 'error' as const };
  return (
    <Alert severity={k.severity} icon={k.icon} data-error={error?.code}
      sx={{ mb: 2, borderRadius: 1, flexWrap: { xs: 'wrap', sm: 'nowrap' }, '& .MuiAlert-message': { flex: 1, minWidth: 0 }, '& .MuiAlert-action': { ml: { xs: 0, sm: 'auto' }, pl: { xs: 4.5, sm: 2 }, width: { xs: '100%', sm: 'auto' } } }}
      action={<Box sx={{ display: 'flex', gap: 1 }}>{action}{onRetry && <Button color="inherit" size="small" onClick={onRetry}>Thử lại</Button>}</Box>}>
      <AlertTitle>{k.title}</AlertTitle>
      {error?.message ?? 'Không rõ nguyên nhân.'}
    </Alert>
  );
}
