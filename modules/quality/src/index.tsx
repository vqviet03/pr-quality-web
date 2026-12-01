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

/** Quality module: PR list and detail, requirements, findings, evidence, history and the fix/approval flow. */
export default function QualityModule() {
  return (
    <Routes>
      <Route index element={<PullList />} />
      <Route path="new" element={<NewReview />} />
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
