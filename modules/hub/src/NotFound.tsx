import { Link as RouterLink } from 'react-router-dom';
import { EmptyState, GlassButton } from '@prq/ui';
import { useTranslations } from '@prq/i18n';

export function NotFound() {
  const t = useTranslations('hub.notFound');
  return <EmptyState title={t('title')} description={t('body')} action={<GlassButton component={RouterLink as any} to="/">{t('home')}</GlassButton>} />;
}
