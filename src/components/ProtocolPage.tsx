import { Link } from 'react-router-dom';
import './research-tools.css';

const steps = [
  'Open the frozen benchmark prompt and submit it to the platform exactly as the protocol specifies.',
  'Capture the complete answer, including headings, citations, footnotes, links, and any refusal or error text.',
  'Submit each response exactly as received. Do not fabricate results and do not rewrite the response. If a login wall, CAPTCHA, payment screen or security warning appears, stop and request human assistance.',
  'Preserve the platform, model name, original timestamp, URLs and DOI strings as observed.',
  'Do not correct author names automatically, infer missing sample sizes, or convert unsupported claims into confirmed findings.',
  'Upload the raw text and optional original Markdown. Record protocol failures and uncertainty in the notes.',
  'Keep the SHA-256 receipt with the research log. A duplicate hash means the same raw response already exists; do not create a second copy unless the protocol explicitly confirms it.',
];

export default function ProtocolPage() {
  return <section className="research-tool-page">
    <div className="page-heading">
      <p className="eyebrow">COLLECTION PROTOCOL</p>
      <h1>Rules for genuine, reproducible collection</h1>
      <p>These rules govern every raw response uploaded to the hub. Records are append-only and cannot be edited or deleted after submission.</p>
    </div>
    <div className="panel">
      <ol className="protocol-steps">
        {steps.map((step) => <li key={step}>{step}</li>)}
      </ol>
    </div>
    <div className="cloud-note">Missing information stays missing. Uncertainty is recorded, never filled in. <Link to="/upload">Open the raw response upload →</Link></div>
  </section>;
}
