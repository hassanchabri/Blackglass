import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import {
  Activity, CalendarClock, CreditCard, FileText, LayoutDashboard, History,
  LogOut, Radar, Settings, Shield, Users, UserRound, Bug, BookOpen, Wrench, GraduationCap, Link,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../features/auth/AuthProvider';
import ThemeToggle from './ThemeToggle';
import { loadBranding } from '../features/settings/settings.service';

const navigation = [
  { heading: 'OPERATIONS', items: [
    { to: '/workspace', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/workspace/assessments', label: 'Assessments', icon: Shield },
    { to: '/workspace/attack-center', label: 'Attack centre', icon: Shield },
    { to: '/workspace/scan-history', label: 'Scan history', icon: History },
    { to: '/workspace/reconnaissance', label: 'Reconnaissance', icon: Radar },
    { to: '/workspace/reports', label: 'Reports & findings', icon: FileText },
    { to: '/workspace/scheduling', label: 'Schedules', icon: CalendarClock },
  ] },
  { heading: 'RESOURCES', items: [
    { to: '/workspace/payload-library', label: 'Knowledge library', icon: BookOpen },
    { to: '/workspace/learning-lab', label: 'Learning lab', icon: GraduationCap },
    { to: '/workspace/link-lab', label: 'Link Lab', icon: Link },
    { to: '/workspace/bug-bounty', label: 'Bug bounty', icon: Bug },
    { to: '/workspace/team', label: 'Team', icon: Users },
  ] },
  { heading: 'ACCOUNT', items: [
    { to: '/workspace/billing', label: 'Plans & billing', icon: CreditCard },
    { to: '/workspace/account', label: 'Profile & security', icon: UserRound },
    { to: '/workspace/settings', label: 'Workspace settings', icon: Settings },
    { to: '/workspace/admin', label: 'Administration', icon: Wrench },
  ] },
];

export default function AppShell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [brandName, setBrandName] = useState('BLACKGLASS');
  const [logoUrl, setLogoUrl] = useState('');

  useEffect(() => {
    const applyBranding = (branding: { brand_name?: string | null; accent_color?: string | null; logo_url?: string | null } | null) => {
      setBrandName(branding?.brand_name || 'BLACKGLASS');
      let safeLogo = '';
      try { const parsed = new URL(branding?.logo_url || ''); if (parsed.protocol === 'https:') safeLogo = parsed.toString(); } catch { safeLogo = ''; }
      setLogoUrl(safeLogo);
      if (branding?.accent_color) document.documentElement.style.setProperty('--info', branding.accent_color);
    };
    let active = true;
    loadBranding().then(data => { if (active) applyBranding(data); }).catch(() => undefined);
    const onUpdate = (event: Event) => applyBranding((event as CustomEvent).detail ?? null);
    window.addEventListener('blackglass:branding-updated', onUpdate);
    return () => { active = false; window.removeEventListener('blackglass:branding-updated', onUpdate); };
  }, []);

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (!error) navigate('/login', { replace: true });
  }

  return (
    <div className="application">
      <aside className="sidebar">
        <NavLink className="brand" to="/workspace" aria-label="BLACKGLASS workspace">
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
          <div className="header-actions"><ThemeToggle /><span className="environment">SECURITY WORKSPACE</span></div>
        </header>
        <Outlet />
      </main>
    </div>
  );
}
