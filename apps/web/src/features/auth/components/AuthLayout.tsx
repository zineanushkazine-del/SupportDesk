import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import "./AuthRedesign.css";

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
    <main className="auth-page auth-coastal">
      <section className="auth-showcase auth-brand-panel" aria-label="SupportDesk">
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
          <h1>Support, in one clear place.</h1>
          <p>Create and track requests with your SupportDesk team.</p>
        </div>
      </section>

      <section className="auth-content auth-panel-content">
        <div className="auth-card">
          <div className="auth-card-heading">
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          {children}
          <p className="auth-footer">
            {footerPrompt} <Link to={footerHref}>{footerLink}</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
