import { Route, Routes } from 'react-router-dom';
import { ProjectList } from './ProjectList';
import { ConnectPage } from './Connect';
import { ProjectDetail } from './ProjectDetail';
import { TriggersPage } from './Triggers';
import { ChecksPage } from './Checks';
import { MapPage } from './Map';
import { AccessPage } from './Access';
import { ScanPage } from './Scan';

/** Projects/Git module: repositories, dashboards, triggers, checks and Bản đồ dự án. */
export default function ProjectsModule() {
  return (
    <Routes>
      <Route index element={<ProjectList />} />
      <Route path="connect" element={<ConnectPage />} />
      <Route path=":id" element={<ProjectDetail />} />
      <Route path=":id/settings/triggers" element={<TriggersPage />} />
      <Route path=":id/settings/checks" element={<ChecksPage />} />
      <Route path=":id/map" element={<MapPage />} />
      <Route path=":id/access" element={<AccessPage />} />
      <Route path=":id/scan" element={<ScanPage />} />
    </Routes>
  );
}
