import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from '../components/AppShell';
import SignInPage from '../features/auth/SignInPage';
import SignUpPage from '../features/auth/SignUpPage';
import ForgotPasswordPage from '../features/auth/ForgotPasswordPage';
import ResetPasswordPage from '../features/auth/ResetPasswordPage';
import VerifyEmailPage from '../features/auth/VerifyEmailPage';
import ProtectedRoute from '../features/auth/ProtectedRoute';
import DashboardPage from '../features/dashboard/DashboardPage';
import AssessmentsPage from '../features/scanning/AssessmentsPage';
import AttackCenterPage from '../features/scanning/AttackCenterPage';
import ScanHistoryPage from '../features/scanning/ScanHistoryPage';
import ScanReportPage from '../features/scanning/ScanReportPage';
import LearningLabPage from '../features/learning-lab/LearningLabPage';
import LinkLabPage from '../features/link-lab/LinkLabPage';
import PublicConsentPage from '../features/link-lab/PublicConsentPage';
import ReconnaissancePage from '../features/reconnaissance/ReconnaissancePage';
import ReportsPage from '../features/reports/ReportsPage';
import SettingsPage from '../features/settings/SettingsPage';
import SchedulingPage from '../features/scheduling/SchedulingPage';
import TeamsPage from '../features/teams/TeamsPage';
import PayloadLibraryPage from '../features/payload-library/PayloadLibraryPage';
import BugBountyPage from '../features/bug-bounty/BugBountyPage';
import BillingPage from '../features/billing/BillingPage';
import AdminPage from '../features/admin/AdminPage';
import AccountPage from '../features/account/AccountPage';
import LegalPage from '../features/legal/LegalPage';
import PublicHomePage from '../features/public/PublicHomePage';
import StartupSequence from '../components/StartupSequence';

export default function App() {
  return (
    <>
      <StartupSequence />
      <Routes>
      <Route path="/" element={<PublicHomePage />} />
      <Route path="/login" element={<SignInPage />} />
      <Route path="/signup" element={<SignUpPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/legal/:kind" element={<LegalPage />} />
      <Route path="/share/:token" element={<PublicConsentPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/workspace" element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="assessments" element={<AssessmentsPage />} />
          <Route path="attack-center" element={<AttackCenterPage />} />
          <Route path="scan-history" element={<ScanHistoryPage />} />
          <Route path="reports/:scanId" element={<ScanReportPage />} />
          <Route path="reconnaissance" element={<ReconnaissancePage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="scheduling" element={<SchedulingPage />} />
          <Route path="team" element={<TeamsPage />} />
          <Route path="payload-library" element={<PayloadLibraryPage />} />
          <Route path="learning-lab" element={<LearningLabPage />} />
          <Route path="link-lab" element={<LinkLabPage />} />
          <Route path="bug-bounty" element={<BugBountyPage />} />
          <Route path="billing" element={<BillingPage />} />
          <Route path="account" element={<AccountPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="admin" element={<AdminPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
