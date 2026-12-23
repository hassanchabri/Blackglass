import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity, CalendarClock, CreditCard, FileText, FlaskConical, LayoutDashboard,
  LogOut, Radar, Settings, Shield, ShieldCheck, Users, UserRound, Bug, BookOpen, Wrench,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../features/auth/AuthProvider';

const navigation = [
  { heading: 'OPERATIONS', items: [
    { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/assessments', label: 'Assessments', icon: Shield },
    { to: '/reconnaissance', label: 'Reconnaissance', icon: Radar },
    { to: '/reports', label: 'Reports & findings', icon: FileText },
    { to: '/scheduling', label: 'Schedules', icon: CalendarClock },
  ] },
  { heading: 'RESOURCES', items: [
    { to: '/payload-library', label: 'Knowledge library', icon: BookOpen },
    { to: '/bug-bounty', label: 'Bug bounty', icon: Bug },
    { to: '/team', label: 'Team', icon: Users },
  ] },
  { heading: 'ACCOUNT', items: [
    { to: '/billing', label: 'Plans & billing', icon: CreditCard },
    { to: '/account', label: 'Profile & security', icon: UserRound },
    { to: '/settings', label: 'Workspace settings', icon: Settings },
    { to: '/admin', label: 'Administration', icon: Wrench },
  ] },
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
        <nav className="primary-nav" aria-label="Main navigation">
          {navigation.map(group => <div className="nav-group" key={group.heading}>
            <p className="nav-caption">{group.heading}</p>
            {group.items.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end}>
                <Icon size={16} strokeWidth={1.8} /><span>{label}</span>
              </NavLink>
            ))}
          </div>)}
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
