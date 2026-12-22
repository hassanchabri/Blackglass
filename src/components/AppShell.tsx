import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Activity, FileText, LayoutDashboard, LogOut, Radar, Settings, Shield } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../features/auth/AuthProvider';

const navigation = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/assessments', label: 'Assessments', icon: Shield },
  { to: '/reconnaissance', label: 'Reconnaissance', icon: Radar },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function AppShell() {
  const { user } = useAuth();
  const navigate = useNavigate();

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (!error) navigate('/login', { replace: true });
  }

  return (
    <div className="application">
      <aside className="sidebar">
        <NavLink className="brand" to="/" aria-label="BLACKGLASS home">
          <span className="brand-mark"><Activity size={18} /></span>
          <span><strong>BLACKGLASS</strong><small>SECURITY WORKSPACE</small></span>
        </NavLink>
        <p className="nav-caption">WORKSPACE</p>
        <nav className="primary-nav" aria-label="Main navigation">
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <span className="status-dot" />
          <span className="account-email">{user?.email ?? 'Signed in'}</span>
          <button className="signout-button" type="button" onClick={signOut} aria-label="Sign out"><LogOut size={15} /></button>
        </div>
      </aside>
      <main className="content">
        <header className="content-header">
          <div><span className="eyebrow">BLACKGLASS / WORKSPACE</span><h1>Security operations</h1></div>
          <span className="environment">MIGRATION PREVIEW</span>
        </header>
        <Outlet />
      </main>
    </div>
  );
}
