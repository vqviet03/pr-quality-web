import { Tab, Tabs } from '@mui/material';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { PageHeader } from '@prq/ui';
import { useMe } from '@prq/api';
import { Organizations } from './Organizations';
import { RolesPage } from './Roles';
import { Providers } from './Providers';
import { UsagePage } from './Usage';
import { ArtifactsPolicy } from './Artifacts';
import { AuditPage } from './Audit';
import { HealthPage } from './Health';
import { GitServers } from './GitServers';

const PAGES = [
  ['organizations', 'Tổ chức', 'members.manage'], ['roles', 'Vai trò', 'roles.manage'], ['git-servers', 'Máy chủ Git', 'git.servers'], ['providers', 'Nhà cung cấp AI', 'providers.manage'],
  ['usage', 'Sử dụng & ngân sách', 'usage.view'], ['artifacts', 'Lưu bằng chứng', 'retention.manage'], ['audit', 'Nhật ký', 'audit.view'], ['health', 'Tình trạng', 'ops.health'],
] as const;

/** Admin portal. The API enforces every permission; the UI only hides what the role cannot use (STA-04). */
export default function AdminModule() {
  const me = useMe();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const perms = me.data?.permissions ?? [];
  const allowed = PAGES.filter(([, , p]) => perms.includes(p));
  if (me.data && allowed.length === 0)
    return <div data-screen="STA-04"><PageHeader title="Không có quyền truy cập" subtitle="Portal quản trị dành cho vai trò quản trị hoặc vận hành. Liên hệ chủ sở hữu tổ chức nếu bạn cần quyền." /></div>;
  const current = pathname.split('/')[2] ?? '';
  return (
    <>
      <Tabs value={allowed.some(([k]) => k === current) ? current : false} onChange={(_, v) => navigate(`/admin/${v}`)} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2 }} aria-label="Quản trị">
        {allowed.map(([k, l]) => <Tab key={k} value={k} label={l} />)}
      </Tabs>
      <Routes>
        <Route index element={allowed[0] ? <Navigate to={`/admin/${allowed[0][0]}`} replace /> : null} />
        <Route path="organizations" element={<Organizations />} />
        <Route path="roles" element={<RolesPage />} />
        <Route path="git-servers" element={<GitServers />} />
        <Route path="providers" element={<Providers />} />
        <Route path="usage" element={<UsagePage />} />
        <Route path="artifacts" element={<ArtifactsPolicy />} />
        <Route path="audit" element={<AuditPage />} />
        <Route path="health" element={<HealthPage />} />
      </Routes>
    </>
  );
}
