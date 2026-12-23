import { Link } from 'react-router-dom';
import { ShieldAlert, ShieldCheck } from 'lucide-react';

export default function AttackCenterPage() {
  return <section className="page-section">
    <div className="section-heading"><div><span className="eyebrow">CONTROLLED TESTING</span><h2>Attack testing centre</h2></div><span className="muted-label">Non-destructive workflow</span></div>
    <div className="surface migration-warning"><ShieldAlert size={18}/><div><strong>Live testing is currently disabled</strong><p>The previous scanner could not guarantee that the IP address validated during DNS checks was the same address used by the network connection. The new application will not run target requests until a DNS-pinning egress proxy and private-address protections are deployed.</p></div></div>
    <div className="surface attack-center-panel">
      <span className="eyebrow">ASSESSMENT SAFETY</span><h3>What this centre is designed to do</h3>
      <ul>
        <li>Record the target and written authorisation scope.</li>
        <li>Use bounded, non-destructive checks only.</li>
        <li>Prevent access to loopback, private, link-local and cloud metadata destinations.</li>
        <li>Pin DNS resolution to the actual connected IP address and validate every redirect.</li>
        <li>Apply per-account rate limits, timeouts and response-size limits.</li>
        <li>Store findings with evidence, confidence, impact and remediation.</li>
      </ul>
      <div className="attack-centre-status"><ShieldCheck size={17}/><span>Safety gate active. No network scan will be started from this page.</span></div>
      <Link className="secondary-button" to="/workspace/assessments">View assessment records</Link>
    </div>
  </section>;
}
