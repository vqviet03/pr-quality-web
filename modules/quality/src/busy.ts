import { useTranslations } from '@prq/i18n';
import { usePr } from './PrLayout';

/** What the PR's latest review is still doing, as a short line for the spinner of the sections waiting on it. */
export function useReviewBusy(): string | undefined {
  const { data: d } = usePr();
  const t = useTranslations('ui.busy');
  const status = d.latestRun?.status;
  if (status === 'Reading') return t('reading');
  if (status === 'Verifying') return t('verifying');
  if (status === 'Queued' || status === 'Reviewing') return t('reviewing');
  return undefined;
}
