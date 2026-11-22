import type { ReactNode } from "react";
import { Link } from "react-router-dom";

interface AuthLayoutProps {
  title: string;
  description: string;
  footerPrompt: string;
  footerLink: string;
  footerHref: "/login" | "/register";
  children: ReactNode;
}

export default function AuthLayout({
  title,
  description,
  footerPrompt,
  footerLink,
  footerHref,
  children,
}: AuthLayoutProps) {
  return (
    <main className="auth-page">
      <section className="auth-showcase" aria-label="About SupportDesk">
        <Link className="brand-lockup" to="/login" aria-label="SupportDesk home">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path d="M7 8.5A3.5 3.5 0 0 1 10.5 5h11A3.5 3.5 0 0 1 25 8.5v9a3.5 3.5 0 0 1-3.5 3.5h-5.8L10 26v-5h-.5A3.5 3.5 0 0 1 6 17.5v-9A3.5 3.5 0 0 1 9.5 5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M11 12h10M11 16h6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </span>
          <span>SupportDesk</span>
        </Link>

        <div className="showcase-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> SUPPORT THAT MOVES YOU FORWARD</span>
          <h1>Better support.<br /><span>Less friction.</span></h1>
          <p>Everything you need to connect with your support team, all in one calm, clear place.</p>
        </div>

        <div className="showcase-note">
          <span className="note-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5 19 6v5.3c0 4.2-2.9 7.7-7 9.2-4.1-1.5-7-5-7-9.2V6l7-2.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><path d="m9 12 2 2 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
          <span><strong>Here when you need us</strong><small>A simpler way to get the help you need.</small></span>
        </div>
        <span className="showcase-orb showcase-orb-one" aria-hidden="true" />
        <span className="showcase-orb showcase-orb-two" aria-hidden="true" />
      </section>

      <section className="auth-content">
        <div className="auth-card">
          <div className="auth-card-heading">
            <span className="mobile-brand"><span className="brand-mark" aria-hidden="true">S</span> SupportDesk</span>
            <span className="auth-kicker">YOUR SUPPORT SPACE</span>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          {children}
          <p className="auth-footer">
            {footerPrompt} <Link to={footerHref}>{footerLink}</Link>
          </p>
        </div>
        <p className="auth-legal">A better support experience starts here.</p>
      </section>
    </main>
  );
}
