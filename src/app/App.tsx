import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from '../components/AppShell';
import DashboardPage from '../features/dashboard/DashboardPage';
import PlaceholderPage from '../components/PlaceholderPage';
import SignInPage from '../features/auth/SignInPage';
import SignUpPage from '../features/auth/SignUpPage';
import ProtectedRoute from '../features/auth/ProtectedRoute';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<SignInPage />} />
      <Route path="/signup" element={<SignUpPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="assessments" element={<PlaceholderPage title="Assessments" />} />
          <Route path="reconnaissance" element={<PlaceholderPage title="Reconnaissance" />} />
          <Route path="reports" element={<PlaceholderPage title="Reports" />} />
          <Route path="settings" element={<PlaceholderPage title="Settings" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
