import { useEffect, useState } from 'react';

const bootLines = [
  'BLACKGLASS SECURE WORKSPACE',
  'Loading interface modules ........ OK',
  'Checking local application shell .. OK',
  'Verifying connection layer ........ READY',
  'Preparing your workspace .......... DONE',
];

export default function StartupSequence() {
  const [visible, setVisible] = useState(true);
  const [lineCount, setLineCount] = useState(0);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setVisible(false);
      return;
    }
    const lineTimer = window.setInterval(() => {
      setLineCount(current => Math.min(current + 1, bootLines.length));
    }, 260);
    const closeTimer = window.setTimeout(() => setVisible(false), 1900);
    return () => {
      window.clearInterval(lineTimer);
      window.clearTimeout(closeTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div className="startup-screen" role="status" aria-live="polite" aria-label="BLACKGLASS is starting">
      <div className="startup-grid" aria-hidden="true" />
      <div className="startup-panel">
        <div className="startup-emblem" aria-hidden="true">
          <svg viewBox="0 0 64 64" role="presentation">
            <path d="M32 5 54 17v30L32 59 10 47V17z" />
            <path d="M15 32h11l6-12 8 24 6-12h5" />
          </svg>
        </div>
        <p className="startup-kicker">SECURE SESSION / INITIALIZATION</p>
        <h1>BLACK<span>GLASS</span></h1>
        <div className="startup-terminal">
          {bootLines.slice(0, lineCount).map((line, index) => (
            <p key={line}><span>{String(index + 1).padStart(2, '0')}</span> {line}</p>
          ))}
          <i aria-hidden="true" />
        </div>
        <div className="startup-progress"><span style={{ width: `${(lineCount / bootLines.length) * 100}%` }} /></div>
        <p className="startup-foot">AUTHORISED SECURITY WORKSPACE <span>v1.0</span></p>
      </div>
    </div>
  );
}
