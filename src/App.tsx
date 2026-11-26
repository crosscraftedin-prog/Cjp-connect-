import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { I18nProvider } from './i18n/index.tsx';
import { AuthProvider } from './firebase/AuthContext.tsx';
import { CjpConnectHomePage } from './pages/CjpConnectHomePage.tsx';
import { HelpdeskHomePage } from './pages/HelpdeskHomePage.tsx';
import { ReportComplaintPage } from './pages/ReportComplaintPage.tsx';
import { TrackComplaintPage } from './pages/TrackComplaintPage.tsx';
import { PublicDirectoryPage } from './pages/PublicDirectoryPage.tsx';
import { ComplaintDetailPage } from './pages/ComplaintDetailPage.tsx';
import { FindDepartmentPage } from './pages/FindDepartmentPage.tsx';
import { PublicIssuesTrackerPage } from './pages/PublicIssuesTrackerPage.tsx';
import { PublicCampaignsPage } from './pages/PublicCampaignsPage.tsx';
import { AboutHelpdeskPage } from './pages/AboutHelpdeskPage.tsx';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage.tsx';
import { AdminHelpdeskPage } from './pages/admin/AdminHelpdeskPage.tsx';

export default function App() {
  return (
    <ErrorBoundary>
      <I18nProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<CjpConnectHomePage />} />
              <Route path="/janata-helpdesk" element={<HelpdeskHomePage />} />
              <Route path="/janata-helpdesk/report" element={<ReportComplaintPage />} />
              <Route path="/janata-helpdesk/track" element={<TrackComplaintPage />} />
              <Route path="/janata-helpdesk/complaints" element={<PublicDirectoryPage />} />
              <Route path="/janata-helpdesk/complaints/:id" element={<ComplaintDetailPage />} />
              <Route path="/janata-helpdesk/find-department" element={<FindDepartmentPage />} />
              <Route path="/janata-helpdesk/public-issues" element={<PublicIssuesTrackerPage />} />
              <Route path="/janata-helpdesk/campaigns" element={<PublicCampaignsPage />} />
              <Route path="/janata-helpdesk/about" element={<AboutHelpdeskPage />} />
              <Route path="/janata-helpdesk/privacy" element={<PrivacyPolicyPage />} />
              <Route path="/admin" element={<AdminHelpdeskPage />} />
              <Route path="/admin/janata-helpdesk" element={<AdminHelpdeskPage />} />
              <Route path="*" element={<Navigate to="/janata-helpdesk" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </I18nProvider>
    </ErrorBoundary>
  );
}
