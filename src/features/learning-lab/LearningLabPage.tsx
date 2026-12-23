import { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, LockKeyhole, ShieldCheck } from 'lucide-react';

type Topic = 'sqli' | 'xss' | 'idor' | 'bruteforce' | 'password' | 'headers' | 'validation' | 'tls';
const topics: { id: Topic; title: string; level: string; description: string }[] = [
  { id: 'sqli', title: 'SQL injection', level: 'Beginner', description: 'Understand why query parameters must be bound as data.' },
  { id: 'xss', title: 'Cross-site scripting', level: 'Beginner', description: 'Compare safe text rendering with unsafe HTML insertion.' },
  { id: 'idor', title: 'Access control (IDOR)', level: 'Beginner', description: 'Test object ownership rules against a mock dataset.' },
  { id: 'bruteforce', title: 'Login rate limiting', level: 'Beginner', description: 'See how attempt limits and lockouts reduce automated guessing.' },
  { id: 'password', title: 'Password strength', level: 'Beginner', description: 'Review password length and composition without sending it anywhere.' },
  { id: 'headers', title: 'Security headers', level: 'Intermediate', description: 'Review a sample response header set.' },
  { id: 'validation', title: 'Input validation', level: 'Intermediate', description: 'Validate sample values on the client without contacting a server.' },
  { id: 'tls', title: 'HTTPS and TLS', level: 'Intermediate', description: 'Interpret a sample transport-security report.' },
];

export default function LearningLabPage() {
  const [topic, setTopic] = useState<Topic>('sqli');
  const [value, setValue] = useState('');
  const [attempts, setAttempts] = useState(7);
  const [record, setRecord] = useState('invoice-102');
  const [owner, setOwner] = useState('user-a');
  const [sample, setSample] = useState('user@example.com');
  const selected = topics.find(item => item.id === topic)!;

  const passwordChecks = useMemo(() => ({
    length: value.length >= 12,
    letter: /[A-Za-z]/.test(value),
    number: /\d/.test(value),
    symbol: /[^A-Za-z0-9]/.test(value),
  }), [value]);

  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sample);
  const headerChecks = [
    ['Content-Security-Policy', 'Restricts the sources a browser may load.'],
    ['Strict-Transport-Security', 'Instructs browsers to use HTTPS for future requests.'],
    ['X-Content-Type-Options', 'Prevents MIME-type sniffing.'],
    ['Referrer-Policy', 'Controls how much referrer information is shared.'],
    ['Permissions-Policy', 'Restricts access to selected browser features.'],
  ];

  return (
    <section className="page-section">
      <div className="section-heading"><div><span className="eyebrow">PRACTICE / SIMULATED</span><h2>Learning lab</h2></div><span className="muted-label">Runs locally in this page</span></div>
      <div className="surface migration-warning"><ShieldCheck size={18} /><div><strong>Isolated learning exercises</strong><p>Every exercise uses mock data and local calculations. It sends no requests to real targets, does not execute payloads, and does not consume assessment credits.</p></div></div>
      <div className="learning-layout">
        <aside className="surface learning-topics">
          <div className="learning-topics-heading"><BookOpen size={16}/> <strong>Exercises</strong></div>
          {topics.map(item => <button type="button" key={item.id} className={topic === item.id ? 'learning-topic active' : 'learning-topic'} onClick={() => { setTopic(item.id); setValue(''); }}><span><strong>{item.title}</strong><small>{item.level}</small></span></button>)}
        </aside>
        <article className="surface learning-exercise">
          <span className="eyebrow">{selected.level} / SIMULATION</span><h3>{selected.title}</h3><p className="form-description">{selected.description}</p>
          {topic === 'sqli' && <><div className="learning-explain"><strong>Core idea</strong><p>SQL injection happens when an application combines untrusted input into query text. Use parameterized queries so the database treats user input as a value, not executable SQL.</p></div><div className="learning-code"><span>Unsafe pattern (do not use)</span><code>query = "SELECT * FROM users WHERE email = '" + input + "'"</code><span>Safer pattern</span><code>db.query("SELECT * FROM users WHERE email = $1", [input])</code></div><div className="learning-result"><CheckCircle2 size={15}/> A parameterized query keeps the input separate from the SQL statement.</div></>}
          {topic === 'xss' && <><label>Try a text sample<input value={value} onChange={e => setValue(e.target.value)} placeholder="Type text, including angle brackets…" /></label><div className="learning-columns"><div><strong>Safe text output</strong><div className="learning-output">{value || 'Your text appears here as text.'}</div><small>React renders this as text, not HTML.</small></div><div><strong>Unsafe pattern</strong><pre>element.innerHTML = userInput</pre><small>Do not insert untrusted values as HTML.</small></div></div></>}
          {topic === 'idor' && <><p className="learning-copy">The mock account owns <code>invoice-101</code>. Try selecting another record. The simulation checks ownership before showing the data.</p><label>Record<select value={record} onChange={e => setRecord(e.target.value)}><option value="invoice-101">invoice-101</option><option value="invoice-102">invoice-102</option><option value="invoice-103">invoice-103</option></select></label><div className={record === 'invoice-101' ? 'learning-result' : 'learning-result blocked'}>{record === 'invoice-101' ? 'Access allowed: this record belongs to the signed-in mock user.' : 'Access denied: the selected record belongs to a different mock user.'}</div></>}
          {topic === 'bruteforce' && <><p className="learning-copy">Move the attempt count to see a simple mock rate-limit policy. This is a local demonstration, not an actual login endpoint.</p><label>Attempts in one minute <strong>{attempts}</strong><input type="range" min={0} max={20} value={attempts} onChange={e => setAttempts(Number(e.target.value))}/></label><div className={attempts > 5 ? 'learning-result blocked' : 'learning-result'}>{attempts > 5 ? 'Rate limit triggered: pause authentication attempts and apply a temporary cooldown.' : 'Within this example limit. Continue monitoring and apply layered protections.'}</div></>}
          {topic === 'password' && <><label>Example password<input type="password" value={value} onChange={e => setValue(e.target.value)} placeholder="Only evaluated in your browser" /></label><div className="password-checks">{Object.entries(passwordChecks).map(([key,ok]) => <span key={key} className={ok ? 'passed' : ''}><CheckCircle2 size={14}/>{key === 'length' ? '12+ characters' : key === 'letter' ? 'Contains a letter' : key === 'number' ? 'Contains a number' : 'Contains a symbol'}</span>)}</div><small className="learning-copy">This exercise does not store or transmit the text you enter.</small></>}
          {topic === 'headers' && <><p className="learning-copy">Example response review. A production assessment should inspect the actual response and the site's requirements.</p><div className="header-check-list">{headerChecks.map(([name,description],i) => <div key={name}><span className={i < 3 ? 'header-present' : 'header-missing'}>{i < 3 ? 'Present' : 'Review'}</span><strong>{name}</strong><small>{description}</small></div>)}</div></>}
          {topic === 'validation' && <><label>Sample email address<input value={sample} onChange={e => setSample(e.target.value)} /></label><div className={validEmail ? 'learning-result' : 'learning-result blocked'}>{validEmail ? 'Format accepted by this simple client-side example.' : 'Invalid format. Check the address structure.'}</div><p className="learning-copy">Client-side validation improves usability. The server must repeat validation and enforce business rules.</p></>}
          {topic === 'tls' && <><div className="tls-report"><div><span>Scheme</span><strong>HTTPS</strong></div><div><span>Protocol</span><strong>TLS 1.3</strong></div><div><span>Certificate</span><strong>Valid (sample)</strong></div><div><span>HSTS</span><strong>Enabled</strong></div></div><p className="learning-copy">This is an illustrative report, not a live certificate check. Verify certificate chain, expiry, hostname and protocol configuration using trusted tooling.</p></>}
          <div className="learning-footer"><LockKeyhole size={14}/> Simulation only · No live target requests · No stored exercise data</div>
        </article>
      </div>
    </section>
  );
}
