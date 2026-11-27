import { Tab, Tabs } from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';

export interface RepoDto {
  id: string; owner: string; name: string; fullName: string; defaultBranch: string; postPolicy: string; inlineComments: boolean; enabled: boolean;
  webhookInstalled: boolean; lastSyncAt?: string; server: { id: string; name: string; kind: string }; access: string; actions: string[]; gitPermission?: string; webUrl: string;
}

export const accessLabel: Record<string, { tone: 'success' | 'info' | 'warn' | 'neutral'; label: string }> = {
  operate: { tone: 'success', label: 'Có quyền thao tác' }, read_only: { tone: 'info', label: 'Chỉ xem' }, git_unlinked: { tone: 'warn', label: 'Chưa liên kết GitHub' }, denied: { tone: 'neutral', label: 'Bị từ chối' },
};

/** Repository dashboard tabs; the URL is the source of truth so refresh/back keep the place. */
export function RepoTabs({ id, canConfigure }: { id: string; canConfigure: boolean }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const tabs = [
    { to: `/projects/${id}`, label: 'Tổng quan' },
    { to: `/quality?repo=${id}`, label: 'Pull request' },
    { to: `/projects/${id}/map`, label: 'Bản đồ dự án' },
    ...(canConfigure ? [{ to: `/projects/${id}/settings/triggers`, label: 'Trigger' }, { to: `/projects/${id}/settings/checks`, label: 'Kịch bản kiểm thử' }] : []),
  ];
  const value = tabs.find((t) => t.to === pathname)?.to ?? false;
  return (
    <Tabs value={value} onChange={(_, v) => navigate(v)} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2 }} aria-label="Dashboard repository">
      {tabs.map((t) => <Tab key={t.to} value={t.to} label={t.label} />)}
    </Tabs>
  );
}
