import { Link, useParams } from 'react-router-dom';

const documents = {
  terms: {
    title: 'Terms of Service',
    sections: [
      ['Agreement', 'By creating an account or using BLACKGLASS you agree to these terms. If you do not agree, do not use the service.'],
      ['Your account', 'You must provide accurate information, keep your password secure, and verify your email address. You are responsible for activity on your account. Tell us promptly if you suspect unauthorised use.'],
      ['Plans and payments', 'Paid plans are charged in Nigerian naira (NGN) unless shown otherwise, and are processed by Paystack. A paid plan starts only after the payment is confirmed by the payment provider. Prices and features may change; changes do not affect a period you have already paid for.'],
      ['Renewals and cancellation', 'Some plans renew automatically, others are paid period by period. You can cancel at any time from your billing page. Cancelling stops future renewals and you keep access until the end of the period you have paid for. Fees for a period already started are not refunded unless required by law.'],
      ['Acceptable use', 'Do not misuse the service: no attempts to break its security, access other people’s data, resell access without permission, or use it for unlawful purposes. We may suspend accounts that breach these terms.'],
      ['Availability', 'We work to keep the service running but do not promise it will be uninterrupted or error-free.'],
      ['Liability', 'To the extent the law allows, we are not liable for indirect or consequential losses. Nothing in these terms limits liability that cannot be limited by law.'],
      ['Changes', 'We may update these terms. If a change is material we will notify you by email or in the app before it takes effect.'],
      ['Governing law', 'These terms are governed by the laws of the Federal Republic of Nigeria.'],
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    sections: [
      ['What we collect', 'Account details you give us (name, email, optional phone and company), your plan and payment records (amount, status, date, payment channel), and basic technical data needed to keep the service secure.'],
      ['What we do not collect', 'We never see or store your card details. Card and bank information is entered on Paystack’s checkout and handled by Paystack.'],
      ['How we use it', 'To create and secure your account, send verification and password-reset emails, process payments and show your billing history, provide support, and meet legal obligations.'],
      ['Who we share it with', 'Service providers that run the product: Supabase (authentication and database hosting), Paystack (payments) and our email delivery provider. We do not sell your personal data.'],
      ['Security', 'Passwords are hashed by our authentication provider. Database row-level security restricts each account to its own records, and payment confirmation happens on our servers.'],
      ['Retention', 'We keep account data while your account is open. Payment records are kept as long as needed for accounting and legal requirements.'],
      ['Your rights', 'Under the Nigeria Data Protection Act 2023 and similar laws you may ask to access, correct, or delete your personal data, and to object to or restrict certain processing. Contact the service operator to make a request.'],
      ['Cookies and storage', 'We use browser storage only to keep you signed in (if you choose to) and to run the app. We do not use advertising trackers.'],
      ['Changes', 'We will post updates here and, for material changes, notify you.'],
    ],
  },
};

export default function LegalPage() {
  const { kind = 'terms' } = useParams();
  const document = documents[kind as keyof typeof documents];
  if (!document) return <main className="auth-layout"><div className="surface auth-card"><h1>Page not found</h1><Link to="/">Return to BLACKGLASS</Link></div></main>;
  return <main className="legal-layout"><article className="surface legal-document"><span className="eyebrow">BLACKGLASS / LEGAL</span><h1>{document.title}</h1><p className="legal-draft-note">Draft template. Have qualified counsel review this text and confirm the operator’s legal name, address, contact details, data-retention periods and all actual service providers before public launch.</p>{document.sections.map(([heading, body]) => <section key={heading}><h2>{heading}</h2><p>{body}</p></section>)}<Link to="/signup">Back to account creation</Link></article></main>;
}
