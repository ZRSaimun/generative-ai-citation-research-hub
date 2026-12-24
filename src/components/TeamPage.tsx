import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import './research-tools.css';

type TeamUser = { id: string; email: string; role: 'admin' | 'collector' | 'reviewer' | 'viewer'; created_at: string };

export default function TeamPage() {
  const [users, setUsers] = useState<TeamUser[]>([]); const [role, setRole] = useState(''); const [error, setError] = useState(''); const [message, setMessage] = useState('');
  async function load() { const { data, error: loadError } = await supabase.from('users').select('*').order('created_at', { ascending: true }); if (loadError) setError(loadError.message); setUsers((data ?? []) as TeamUser[]); const { data: current } = await supabase.auth.getUser(); const me = (data ?? []).find((user) => user.id === current.user?.id) as TeamUser | undefined; setRole(me?.role ?? ''); }
  useEffect(() => { load(); }, []);
  async function updateUser(user: TeamUser, nextRole: TeamUser['role']) { setError(''); setMessage(''); const { error: updateError } = await supabase.from('users').update({ role: nextRole }).eq('id', user.id); if (updateError) { setError(updateError.message); return; } setMessage(`Updated ${user.email}.`); await load(); }
  return <section className="research-tool-page"><div className="page-heading"><p className="eyebrow">TEAM & ACCESS</p><h1>Research team controls.</h1><p>Roles control who can collect, review, administer and view the benchmark. The first authenticated project user is bootstrapped as the admin.</p></div><div className="panel team-panel"><div className="panel-head"><div><p className="eyebrow">ACCESS REGISTER</p><h2>Approved users</h2></div><span className="file-count">Your role: {role || 'not signed in'}</span></div>{error && <div className="error">{error}</div>}{message && <div className="success">{message}</div>}{users.length === 0 ? <div className="empty"><span>♧</span><h3>No users registered yet</h3><p>Sign in once to create the first admin account.</p></div> : <div className="team-rows">{users.map((user) => <div className="team-row" key={user.id}><div><strong>{user.email}</strong><span>Joined {new Date(user.created_at).toLocaleDateString('en-GB')}</span></div><select value={user.role} onChange={(event) => updateUser(user, event.target.value as TeamUser['role'])}><option value="admin">Admin</option><option value="collector">Collector</option><option value="reviewer">Reviewer</option><option value="viewer">Viewer</option></select></div>)}</div>}</div></section>;
}
