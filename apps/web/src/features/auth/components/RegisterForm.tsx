import { useState, type FormEvent } from "react";
import AuthLayout from "./AuthLayout";
import Button from "../../../components/ui/Button";
import Field from "../../../components/ui/Field";

interface RegisterFormProps {
  onSubmit: (
    name: string,
    email: string,
    password: string
  ) => Promise<void>;
  loading: boolean;
  error: string | null;
}

export default function RegisterForm({
  onSubmit,
  loading,
  error,
}: RegisterFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const displayError = error ?? submitError;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    try {
      await onSubmit(name, email, password);
    } catch (requestError) {
      setSubmitError(
        requestError instanceof Error
          ? requestError.message
          : "Registration failed"
      );
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      description="Set up your space and get support when it matters."
      footerPrompt="Already have an account?"
      footerLink="Sign in"
      footerHref="/login"
    >
      <form onSubmit={handleSubmit} className="auth-form">
        <Field
          id="register-name"
          label="Full name"
          variant="auth"
          type="text"
          placeholder="Your name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="name"
          required
          aria-describedby={displayError ? "register-form-error" : undefined}
          icon={<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.7" /><path d="M4.5 20c.5-3.5 3.4-5.5 7.5-5.5s7 2 7.5 5.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>}
        />
        <Field
          id="register-email"
          label="Email address"
          variant="auth"
          type="email"
          placeholder="you@company.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
          aria-describedby={displayError ? "register-form-error" : undefined}
          icon={<svg viewBox="0 0 24 24" fill="none"><rect x="3.5" y="5" width="17" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.7" /><path d="m4.5 7 7.5 5.5L19.5 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>}
        />
        <div className="auth-password-wrap">
          <Field
            id="register-password"
            label="Password"
            variant="auth"
            type={showPassword ? "text" : "password"}
            placeholder="At least 8 characters"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            required
            minLength={8}
            aria-describedby={displayError ? "register-form-error" : undefined}
            icon={<svg viewBox="0 0 24 24" fill="none"><rect x="4.5" y="10" width="15" height="10.5" rx="2.2" stroke="currentColor" strokeWidth="1.7" /><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v2.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            iconOnly
            className="auth-password-toggle"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((visible) => !visible)}
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M2.8 12s3.2-5.2 9.2-5.2 9.2 5.2 9.2 5.2-3.2 5.2-9.2 5.2S2.8 12 2.8 12Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
              <circle cx="12" cy="12" r="2.4" stroke="currentColor" strokeWidth="1.6" />
              {showPassword && <path d="m4 4 16 16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}
            </svg>
          </Button>
        </div>

        {displayError && <p id="register-form-error" className="form-error" role="alert">{displayError}</p>}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          loadingLabel="Creating account..."
          className="primary-button"
        >
          Create account
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4 10h11m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </Button>
        <p className="secure-note"><svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M9 2.5 14 4.3v3.8c0 3-2.1 5.5-5 6.6-2.9-1.1-5-3.6-5-6.6V4.3L9 2.5Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /></svg>Your information is protected and secure</p>
      </form>
    </AuthLayout>
  );
}