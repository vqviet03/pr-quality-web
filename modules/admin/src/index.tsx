import { Tab, Tabs } from '@mui/material';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { PageHeader } from '@prq/ui';
import { useMe } from '@prq/api';
import { useTranslations } from '@prq/i18n';
import { Organizations } from './Organizations';
import { RolesPage } from './Roles';
import { Providers } from './Providers';
import { UsagePage } from './Usage';
import { ArtifactsPolicy } from './Artifacts';
import { AuditPage } from './Audit';
import { HealthPage } from './Health';
import { GitServers } from './GitServers';
import { SecretsPage } from './Secrets';
import { CostsPage } from './costs/Costs';

const PAGES = [
  ['organizations', 'members.manage'], ['roles', 'roles.manage'], ['git-servers', 'git.servers'], ['providers', 'providers.manage'], ['secrets', 'secrets.manage'],
  ['usage', 'usage.view'], ['costs', 'usage.view'], ['artifacts', 'retention.manage'], ['audit', 'audit.view'], ['health', 'ops.health'],
] as const;

/** Admin portal. The API enforces every permission; the UI only hides what the role cannot use (STA-04). */
export default function AdminModule() {
  const t = useTranslations('admin');
  const me = useMe();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const perms = me.data?.permissions ?? [];
  const allowed = PAGES.filter(([, p]) => perms.includes(p));
  if (me.data && allowed.length === 0)
    return <div data-screen="STA-04"><PageHeader title={t('denied.title')} subtitle={t('denied.body')} /></div>;
  const current = pathname.split('/')[2] ?? '';
  return (
    <>
      <Tabs value={allowed.some(([k]) => k === current) ? current : false} onChange={(_, v) => navigate(`/admin/${v}`)} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2 }} aria-label={t('tabs.label')}>
        {allowed.map(([k]) => <Tab key={k} value={k} label={t(`tabs.${k}` as any)} />)}
      </Tabs>
      <Routes>
        <Route index element={allowed[0] ? <Navigate to={`/admin/${allowed[0][0]}`} replace /> : null} />
        <Route path="organizations" element={<Organizations />} />
        <Route path="roles" element={<RolesPage />} />
        <Route path="git-servers" element={<GitServers />} />
        <Route path="providers" element={<Providers />} />
        <Route path="secrets" element={<SecretsPage />} />
        <Route path="usage" element={<UsagePage />} />
        <Route path="costs" element={<CostsPage />} />
        <Route path="artifacts" element={<ArtifactsPolicy />} />
        <Route path="audit" element={<AuditPage />} />
        <Route path="health" element={<HealthPage />} />
      </Routes>
    </>
  );
}
