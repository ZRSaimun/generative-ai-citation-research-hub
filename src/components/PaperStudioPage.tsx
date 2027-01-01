import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import type { ResearchFile } from '../lib/types';

type Stage = 'idea' | 'evidence' | 'audit' | 'draft' | 'review' | 'ready';
type PaperPlan = { id: string; title: string; week: string; stage: Stage; updatedAt: string };
const stages: Array<{ value: Stage; label: string }> = [
  { value: 'idea', label: 'Idea' }, { value: 'evidence', label: 'Evidence collection' }, { value: 'audit', label: 'Citation audit' },
  { value: 'draft', label: 'Drafting' }, { value: 'review', label: 'Peer review' }, { value: 'ready', label: 'Submission ready' },
];
const starterPlans: PaperPlan[] = [{ id: 'paper-01', title: 'Citation accuracy across generative-AI research assistants', week: 'Week 1', stage: 'audit', updatedAt: new Date().toISOString() }];

export default function PaperStudioPage() {
  const [plans, setPlans] = useState<PaperPlan[]>(() => {
    try { return JSON.parse(localStorage.getItem('research-hub-paper-plans') || 'null') || starterPlans; } catch { return starterPlans; }
  });
  const [files, setFiles] = useState<ResearchFile[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => { localStorage.setItem('research-hub-paper-plans', JSON.stringify(plans)); }, [plans]);
  useEffect(() => {
    let active = true;
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active) return;
      setSignedIn(Boolean(user));
      if (!user) return;
      const { data } = await supabase.from('research_files').select('*').order('created_at', { ascending: false });
      if (active) setFiles((data || []) as ResearchFile[]);
    }
    load(); return () => { active = false; };
  }, []);
  function addPaper() {
    const number = plans.length + 1;
    setPlans(current => [...current, { id: crypto.randomUUID(), title: `Weekly journal paper ${number}`, week: `Week ${number}`, stage: 'idea', updatedAt: new Date().toISOString() }]);
  }
  function updateStage(id: string, stage: Stage) { setPlans(current => current.map(plan => plan.id === id ? { ...plan, stage, updatedAt: new Date().toISOString() } : plan)); }
  const manuscriptFiles = files.filter(file => /manuscript|draft|analysis|audit|table|figure|paper/i.test(`${file.display_name} ${file.original_file_name}`));

  return <section className="research-tool-page">
    <div className="page-heading"><p className="eyebrow">PAPER STUDIO</p><h1>One organised place for every paper.</h1><p>Plan one rigorous journal paper each week, keep evidence separate from drafts, and preserve every version in the Research Cloud.</p></div>
    <div className="manuscript-status"><div><span>Planned papers</span><strong>{plans.length}</strong></div><div><span>Current paper</span><strong>{plans[plans.length - 1]?.stage ? stages.find(s => s.value === plans[plans.length - 1].stage)?.label : '—'}</strong></div><div><span>Stored draft files</span><strong>{signedIn ? manuscriptFiles.length : 'Sign in'}</strong></div></div>
    <div className="manuscript-actions"><button className="primary" type="button" onClick={addPaper}>＋ Add weekly paper</button><Link className="outline-button" to="/files#cloud-upload">Upload a draft or evidence file</Link><Link className="outline-button" to="/manuscript">Open manuscript builder</Link><Link className="outline-button" to="/audits">Open citation audits</Link></div>
    <div className="panel"><div className="panel-head"><div><p className="eyebrow">WEEKLY PUBLICATION PIPELINE</p><h2>Paper schedule</h2></div><span className="file-count">{plans.length} planned</span></div><div className="file-list">{plans.map(plan => <div className="file-card" key={plan.id}><div className="file-number">{plan.week}</div><div className="file-card-main"><strong>{plan.title}</strong><span>Updated {new Date(plan.updatedAt).toLocaleDateString('en-GB')}</span></div><label className="paper-stage"><span className="hint">Stage</span><select value={plan.stage} onChange={e => updateStage(plan.id, e.target.value as Stage)}>{stages.map(stage => <option key={stage.value} value={stage.value}>{stage.label}</option>)}</select></label></div>)}</div></div>
    <div className="panel"><div className="panel-head"><div><p className="eyebrow">DRAFT LIBRARY</p><h2>Manuscripts and analysis files</h2></div><Link className="all-documents-link" to="/files">Open Research Cloud →</Link></div>
      {!signedIn ? <div className="empty"><h3>Sign in to view private drafts</h3><p>Your files remain protected until you authenticate.</p><Link className="workspace-primary-action" to="/login">Sign in →</Link></div> : manuscriptFiles.length === 0 ? <div className="empty"><h3>No draft files yet</h3><p>Upload Word, PDF, Markdown, tables or figures. They will remain unchanged with a timestamp and SHA-256 receipt.</p><Link className="workspace-primary-action" to="/files#cloud-upload">Upload first file →</Link></div> : <div className="file-list">{manuscriptFiles.slice(0, 12).map(file => <Link className="file-card" key={file.id} to="/files"><div className="file-number">#{file.file_number}</div><div className="file-card-main"><strong>{file.display_name}</strong><span>{file.original_file_name} · {new Date(file.created_at).toLocaleString('en-GB')}</span></div><span className="workspace-card-open">Open cloud →</span></Link>)}</div>}
    </div>
    <div className="cloud-note">Recommended weekly cycle: choose a question → freeze the prompt → collect evidence → verify citations → analyse results → draft → independent review → prepare submission. Raw responses remain immutable; drafts and interpretations are stored separately.</div>
  </section>;
}
