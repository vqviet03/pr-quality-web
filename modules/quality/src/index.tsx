import { Route, Routes } from 'react-router-dom';
import { PullList } from './List';
import { NewReview } from './NewReview';
import { PrLayout } from './PrLayout';
import { PrOverview } from './Overview';
import { RequirementsPage } from './Requirements';
import { FindingsPage } from './Findings';
import { FindingDetail } from './FindingDetail';
import { EvidencePage, ArtifactViewer } from './Evidence';
import { HistoryPage } from './History';
import { FixProgress, FixDiff, FixPublish, FixRecheck, FixLegacyScope } from './Fixes';
import { ChangesPage } from './Changes';
import { SolutionsPage } from './Solutions';
import { ScanLayout } from './scan/ScanLayout';
import { ScanOverview } from './scan/ScanOverview';

/** Quality module: PR list and detail, the repository scans, requirements, findings, evidence, history and the fix/approval flow. */
export default function QualityModule() {
  return (
    <Routes>
      <Route index element={<PullList />} />
      <Route path="new" element={<NewReview />} />
      {/* A repository's full scan: its own pages, built from the same parts as a pull request's. */}
      <Route path="scans/:repo" element={<ScanLayout />}>
        <Route index element={<ScanOverview />} />
        <Route path="findings" element={<FindingsPage />} />
        <Route path="findings/:finding" element={<FindingDetail />} />
        <Route path="requirements" element={<RequirementsPage />} />
        <Route path="solutions" element={<SolutionsPage />} />
        <Route path="evidence" element={<EvidencePage />} />
        <Route path="evidence/:artifact" element={<ArtifactViewer />} />
        <Route path="fixes/new" element={<FixLegacyScope />} />
        <Route path="fixes/:fix" element={<FixProgress />} />
        <Route path="fixes/:fix/diff" element={<FixDiff />} />
        <Route path="fixes/:fix/publish" element={<FixPublish />} />
        <Route path="fixes/:fix/recheck" element={<FixRecheck />} />
      </Route>
      <Route path=":id" element={<PrLayout />}>
        <Route index element={<PrOverview />} />
        <Route path="requirements" element={<RequirementsPage />} />
        <Route path="findings" element={<FindingsPage />} />
        <Route path="findings/:finding" element={<FindingDetail />} />
        <Route path="changes" element={<ChangesPage />} />
        <Route path="solutions" element={<SolutionsPage />} />
        <Route path="evidence" element={<EvidencePage />} />
        <Route path="evidence/:artifact" element={<ArtifactViewer />} />
        <Route path="history" element={<HistoryPage />} />
        <Route path="fixes/new" element={<FixLegacyScope />} />
        <Route path="fixes/:fix" element={<FixProgress />} />
        <Route path="fixes/:fix/diff" element={<FixDiff />} />
        <Route path="fixes/:fix/publish" element={<FixPublish />} />
        <Route path="fixes/:fix/recheck" element={<FixRecheck />} />
      </Route>
    </Routes>
  );
}
