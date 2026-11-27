import { Button, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { ErrorState, LoadingState, PageHeader, RowItem, Section, StatusChip, formatTime, type Tone } from '@prq/ui';
import { useAction, useApi, useTz } from '@prq/api';
import { useTranslations } from '@prq/i18n';

interface N { id: string; kind: string; title: string; link: string; severity: string; createdAt: string; read: boolean }

/** HUB-03 · /notifications */
export function NotificationsPage() {
  const tz = useTz();
  const t = useTranslations('hub.notifications');
  const navigate = useNavigate();
  const list = useApi<{ unread: number; items: N[] }>('/v1/notifications');
  const mark = useAction<{ ids: string[] }>('post', '/v1/notifications/read', ['/v1/notifications']);
  const tone = (s: string): Tone => (s === 'error' ? 'error' : s === 'success' ? 'success' : s === 'warn' ? 'warn' : 'info');
  return (
    <>
      <PageHeader code="HUB-03" title={t('title')} subtitle={t('subtitle')} actions={list.data && list.data.unread > 0 ? <Button onClick={() => mark.mutate({ ids: list.data!.items.filter((i) => !i.read).map((i) => i.id) })}>{t('markAll')}</Button> : undefined} />
      {list.error && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.isLoading ? <LoadingState /> : (
        <Section title={t('results', { count: list.data?.unread ?? 0 })}>
          {list.data?.items.length === 0 && <Typography color="text.secondary">{t('none')}</Typography>}
          {list.data?.items.map((n) => (
            <RowItem key={n.id} selected={!n.read} onClick={() => { mark.mutate({ ids: [n.id] }); navigate(n.link); }} primary={n.title} secondary={formatTime(n.createdAt, tz)}
              trailing={<StatusChip tone={tone(n.severity)} label={n.read ? t('read') : t('new')} />} />
          ))}
        </Section>
      )}
    </>
  );
}
