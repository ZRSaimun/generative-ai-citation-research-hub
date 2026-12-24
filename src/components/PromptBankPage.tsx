import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Prompt } from '../lib/types';
import './research-tools.css';

export default function PromptBankPage() {
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase
      .from('prompts')
      .select('*')
      .order('prompt_code', { ascending: true })
      .then(({ data, error: loadError }) => {
        if (loadError) setError(loadError.message);
        setPrompts((data ?? []) as Prompt[]);
        setLoading(false);
      });
  }, []);

  return <section className="research-tool-page">
    <div className="page-heading">
      <p className="eyebrow">PROMPT BANK</p>
      <h1>Frozen P01–P40 prompts</h1>
      <p>Each prompt is shown exactly as stored. Entries still marked “Pending confirmation” have not yet been confirmed against the frozen protocol.</p>
    </div>
    {error && <div className="error">{error}</div>}
    {loading ? <p>Loading the prompt bank…</p> : prompts.length === 0 ? <div className="empty"><h3>No prompts are stored yet</h3><p>The prompt bank is empty for this account.</p></div> : <div className="export-grid">
      {prompts.map((prompt) => <div className="export-card" key={prompt.id}>
        <p className="eyebrow">{prompt.prompt_code}</p>
        <h2>{prompt.title || 'Untitled prompt'}</h2>
        <p>{prompt.domain || 'Domain not recorded'} · {prompt.required_reference_count} required reference{prompt.required_reference_count === 1 ? '' : 's'}</p>
        {prompt.full_prompt
          ? <details><summary>Show prompt text</summary><pre className="file-text-preview">{prompt.full_prompt}</pre></details>
          : <p><em>Prompt text not yet confirmed.</em></p>}
      </div>)}
    </div>}
  </section>;
}
