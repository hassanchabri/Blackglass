import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Bug, Radar, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import ThemeToggle from '../../components/ThemeToggle';
import { loadPlans } from '../billing/billing.service';

type Plans = Awaited<ReturnType<typeof loadPlans>>;
const naira = (kobo: number, currency = 'NGN') => new Intl.NumberFormat('en-NG', { style: 'currency', currency }).format(kobo / 100);

export default function PublicHomePage() {
  const [plans, setPlans] = useState<Plans>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    loadPlans().then(data => { if (active) setPlans(data); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Plans are temporarily unavailable.'); });
    return () => { active = false; };
  }, []);

  return (
    <main className="public-site">
      <header className="public-nav">
        <Link className="public-brand" to="/"><span className="brand-mark"><ShieldCheck size={18} /></span><strong>BLACKGLASS</strong></Link>
        <nav><ThemeToggle /><Link to="/legal/terms">Terms</Link><Link to="/legal/privacy">Privacy</Link><Link className="public-login" to="/login">Sign in</Link><Link className="public-cta" to="/signup">Create account <ArrowRight size={14} /></Link></nav>
      </header>
      <section className="public-hero">
        <span className="eyebrow">DISCOVER · ANALYZE · SECURE</span>
        <h1>Security work,<br/><em>with clarity.</em></h1>
        <p>One workspace for authorised website assessments, passive reconnaissance, security findings, and responsible disclosure programmes.</p>
        <div className="public-actions"><Link className="public-cta" to="/signup">Create your account <ArrowRight size={15} /></Link><Link className="public-secondary" to="/login">Already have an account</Link></div>
        <div className="public-hero-foot"><span>BUILT FOR AUTHORISED SECURITY WORK</span><span>BLACKGLASS / 01</span></div>
      </section>
      <section className="public-features">
        <div className="public-section-heading"><span className="eyebrow">THE WORKSPACE</span><h2>Keep the work in one place.</h2></div>
        <div className="public-feature-grid">
          <article><ShieldCheck size={20}/><h3>Assessments</h3><p>Organise approved website testing and maintain a clear record of findings.</p></article>
          <article><Radar size={20}/><h3>Reconnaissance</h3><p>Review DNS, registration and certificate transparency information from public sources.</p></article>
          <article><BookOpen size={20}/><h3>Knowledge library</h3><p>Learn about vulnerability classes, safe detection methods and practical prevention.</p></article>
          <article><Bug size={20}/><h3>Bug bounty programmes</h3><p>Document programme rules, eligibility and the assets that are in or out of scope.</p></article>
        </div>
        <div className="public-note"><strong>Responsible use comes first.</strong><span>BLACKGLASS is intended for systems you own or are explicitly authorised to assess. Live scanning is currently paused while the secure network egress layer is completed.</span></div>
      </section>
      <section className="public-pricing">
        <div className="public-section-heading"><span className="eyebrow">PLANS</span><h2>Choose how you work.</h2><p>Prices and features are loaded from the current BLACKGLASS billing configuration.</p></div>
        {error && <p className="form-error">{error}</p>}
        <div className="public-plan-grid">{plans.map(plan => <article key={plan.id}><span className="eyebrow">{plan.kind === 'lab_credits' ? 'CREDIT PACK' : 'PLAN'}</span><h3>{plan.name}</h3><strong>{naira(plan.price_kobo, plan.currency)}</strong><p>{plan.tagline}</p><Link to="/signup">Get started <ArrowRight size={14}/></Link></article>)}</div>
      </section>
      <footer className="public-footer"><Link className="public-brand" to="/"><strong>BLACKGLASS</strong></Link><span>Authorised security work. Clear records. Responsible disclosure.</span><div><Link to="/legal/terms">Terms</Link><Link to="/legal/privacy">Privacy</Link></div></footer>
    </main>
  );
}
