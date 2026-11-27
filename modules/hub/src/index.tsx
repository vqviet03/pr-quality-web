import { Route, Routes } from 'react-router-dom';
import { Overview } from './Overview';
import { SearchPage } from './Search';
import { NotificationsPage } from './Notifications';
import { AskPage } from './Ask';
import { AccountPage, GitHubLinkPage } from './Account';
import { InvitePage } from './Invite';
import { NotFound } from './NotFound';

/** Hub module: workspace overview, search, notifications, Q&A and personal settings. */
export default function HubModule() {
  return (
    <Routes>
      <Route index element={<Overview />} />
      <Route path="search" element={<SearchPage />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="ask" element={<AskPage />} />
      <Route path="account" element={<AccountPage />} />
      <Route path="account/github" element={<GitHubLinkPage />} />
      <Route path="invite/:token" element={<InvitePage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
