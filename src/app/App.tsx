import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from '../components/AppShell';
import PlaceholderPage from '../components/PlaceholderPage';
import SignInPage from '../features/auth/SignInPage';
import SignUpPage from '../features/auth/SignUpPage';
import ProtectedRoute from '../features/auth/ProtectedRoute';
import DashboardPage from '../features/dashboard/DashboardPage';
import AssessmentsPage from '../features/scanning/AssessmentsPage';
import ReconnaissancePage from '../features/reconnaissance/ReconnaissancePage';
import ReportsPage from '../features/reports/ReportsPage';
import SettingsPage from '../features/settings/SettingsPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<SignInPage />} />
      <Route path="/signup" element={<SignUpPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="assessments" element={<AssessmentsPage />} />
          <Route path="reconnaissance" element={<ReconnaissancePage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
