import { NavTabs } from '@prq/ui';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslations } from '@prq/i18n';

export interface RepoDto {
  id: string; owner: string; name: string; fullName: string; defaultBranch: string; postPolicy: string; inlineComments: boolean; enabled: boolean;
  webhookInstalled: boolean; lastSyncAt?: string; server: { id: string; name: string; kind: string }; access: string; actions: string[]; gitPermission?: string; webUrl: string;
}

export const accessTone: Record<string, 'success' | 'info' | 'warn' | 'neutral'> = { operate: 'success', read_only: 'info', git_unlinked: 'warn', denied: 'neutral' };

/** Repository dashboard tabs; the URL is the source of truth so refresh/back keep the place. */
export function RepoTabs({ id, canConfigure }: { id: string; canConfigure: boolean }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const t = useTranslations('projects.tabs');
  const tabs = [
    { to: `/projects/${id}`, label: t('overview') },
    { to: `/quality?repo=${id}`, label: t('pulls') },
    { to: `/projects/${id}/map`, label: t('map') },
    { to: `/quality/scans/${id}`, label: t('scan') },
    { to: `/projects/${id}/access`, label: t('access') },
    { to: `/projects/${id}/skills`, label: t('skills') },
    ...(canConfigure ? [{ to: `/projects/${id}/settings/triggers`, label: t('triggers') }, { to: `/projects/${id}/settings/checks`, label: t('checks') }] : []),
  ];
  const value = tabs.find((t) => t.to === pathname)?.to ?? false;
  return (
    <NavTabs value={value} onChange={(v) => navigate(v)} label={t('label')} items={tabs.map((x) => ({ value: x.to, label: x.label }))} />
  );
}
