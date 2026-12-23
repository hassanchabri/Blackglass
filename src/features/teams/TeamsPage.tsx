import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { Copy, RefreshCw, UserMinus, Users } from 'lucide-react';
import { acceptTeamInvite, inviteTeamMember, listTeamMembers, removeTeamMember } from './teams.service';
import { useAuth } from '../auth/AuthProvider';

type Members = Awaited<ReturnType<typeof listTeamMembers>>;
type Member = { member_user_id: string; email: string; role: string; is_owner: boolean; joined_at: string };

export default function TeamsPage() {
  const location = useLocation();
  const { user } = useAuth();
  const [members, setMembers] = useState<Members>([]);
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [inviteUrl, setInviteUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try { setMembers(await listTeamMembers()); setError(''); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load team.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => { const invite = new URLSearchParams(location.search).get('invite'); if (invite) setToken(invite); }, [location.search]);

  const rows = (members ?? []) as unknown as Member[];
  const current = rows.find(member => member.member_user_id === user?.id);
  const isOwner = !!current?.is_owner;
  const isInTeam = rows.some(member => !member.is_owner);

  async function createInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setInviteUrl(''); setNotice('');
    try {
      const value = await inviteTeamMember(email);
      const inviteToken = String(value);
      setInviteUrl(window.location.origin + window.location.pathname + '#/workspace/team?invite=' + encodeURIComponent(inviteToken));
      setEmail('');
      setNotice('Invitation created. Share the link only with the invited email address.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to create invitation.'); }
    finally { setBusy(false); }
  }

  async function accept(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try { await acceptTeamInvite(token.trim()); setToken(''); setNotice('You joined the team.'); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to accept invitation.'); }
    finally { setBusy(false); }
  }

  async function remove(id: string, self: boolean) {
    if (!window.confirm(self ? 'Leave this team? You will lose access to shared workspace records.' : 'Remove this team member?')) return;
    try { await removeTeamMember(id); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to update team membership.'); }
  }

  return (
    <section className="page-section">
      <div className="section-heading"><div><span className="eyebrow">COLLABORATION</span><h2>Team management</h2></div><button className="secondary-button" onClick={() => void refresh()} disabled={loading}><RefreshCw size={14} /> Refresh</button></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      {isOwner && <div className="surface assessment-form"><h3><Users size={16} /> Invite a teammate</h3><p className="form-description">Invitations are tied to the recipient's email address and expire after seven days.</p>
        <form className="inline-form" onSubmit={createInvite}><input type="email" required placeholder="teammate@example.com" value={email} onChange={e => setEmail(e.target.value)} /><button className="secondary-button" disabled={busy}>Create invitation</button></form>
        {inviteUrl && <div className="one-time-secret"><strong>Invitation link</strong><code>{inviteUrl}</code><button className="secondary-button" type="button" onClick={() => void navigator.clipboard.writeText(inviteUrl)}><Copy size={13} /> Copy link</button></div>}
      </div>}
      {!isInTeam && <form className="surface assessment-form settings-panel" onSubmit={accept}><h3>Accept an invitation</h3><p className="form-description">Use the invitation link sent to your email address. You must sign in with that same address.</p><label>Invitation token<input required value={token} onChange={e => setToken(e.target.value)} placeholder="Paste invitation token" /></label><button className="submit-button inline-submit" disabled={busy}>Join team</button></form>}
      {!isOwner && isInTeam && <div className="surface migration-warning"><Users size={18}/><div><strong>Shared team workspace</strong><p>You can view the team's shared workspace records. Only the owner can invite or remove other members.</p></div></div>}
      <div className="section-heading subheading"><div><span className="eyebrow">MEMBERS</span><h2>Your team</h2></div></div>
      <div className="surface activity-list">
        {loading && <p className="activity-empty">Loading team…</p>}
        {!loading && !rows.length && <p className="activity-empty">No team members found.</p>}
        {!loading && rows.map(member => <div className="settings-row" key={member.member_user_id}><span><strong>{member.email}</strong><small>{member.role} · {member.is_owner ? 'Owner' : 'Member'}</small></span>
          {isOwner && !member.is_owner && <button className="secondary-button" type="button" onClick={() => void remove(member.member_user_id, false)}><UserMinus size={13} /> Remove</button>}
          {!isOwner && member.member_user_id === user?.id && <button className="secondary-button" type="button" onClick={() => void remove(member.member_user_id, true)}><UserMinus size={13} /> Leave team</button>}
        </div>)}
      </div>
    </section>
  );
}
