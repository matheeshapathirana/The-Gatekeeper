import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ApiError } from '@/api/client';
import { login } from '@/api/auth';
import { AuthLayout } from '@/components/AuthLayout';
import { FieldError } from '@/components/FieldError';
import { Notice } from '@/components/Notice';
import { PasswordField } from '@/components/PasswordField';
import { TerminalWindow } from '@/components/office/TerminalWindow';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const ERROR_ID = 'login-error';

// Step one of two: email and password. The server then emails a 6-digit code.
export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const notice = (location.state as { notice?: string } | null)?.notice;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const challenge = await login({ email, password });
      navigate('/login/code', { state: { challenge } });
    } catch (caught) {
      // INVALID_CREDENTIALS, EMAIL_UNAVAILABLE and NETWORK all carry a message that is fine to show.
      setError(caught instanceof ApiError ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      locationTime="08:59 AM"
      stickyNoteText="Reminder: IT will NEVER ask for your login code!!"
      stickyNoteAuthor="— Sam, IT desk"
    >
      <TerminalWindow title="STAFF TERMINAL · RVM-SEC-01">
        <div className="flex flex-col gap-6">
          {/* Header */}
          <div className="flex flex-col gap-1.5">
            <h1 className="font-display text-[34px] sm:text-[44px] leading-tight text-ink">
              CLOCK IN, OFFICER!
            </h1>
            <p className="font-body text-[16px] sm:text-[17px] text-muted">
              Your inbox is already filling up. Sign in to start your shift.
            </p>
          </div>

          {notice && <Notice>{notice}</Notice>}

          {/* Form */}
          <form onSubmit={onSubmit} className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="login-email" className="font-body text-[13px] font-extrabold uppercase text-ink">
                STAFF EMAIL
              </Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="username"
                required
                className="font-mono text-[15px] sm:text-[16px]"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <PasswordField
                id="login-password"
                label="PASSWORD"
                labelClassName="font-body text-[13px] font-extrabold uppercase text-ink"
                autoComplete="current-password"
                value={password}
                onChange={setPassword}
                invalid={error !== null}
                describedBy={error ? ERROR_ID : undefined}
              />
              {error && <FieldError id={ERROR_ID}>{error}</FieldError>}
            </div>

            <Button type="submit" variant="mint" disabled={busy} className="mt-1">
              {busy ? 'CHECKING…' : 'START SHIFT'}
            </Button>
          </form>

          {/* Step Note */}
          <div className="flex items-center rounded-[10px] border-2 border-dashed border-royal bg-[#e8ecff] px-[14px] py-[10px]">
            <p className="font-body text-[14px] font-bold text-royal">
              Step 1 of 2 — next, we&apos;ll email you a 6-digit keycode.
            </p>
          </div>

          {/* New recruit link */}
          <p className="text-center font-body text-[16px] text-muted">
            New recruit?{' '}
            <Link to="/register" className="font-extrabold text-royal underline">
              Get your staff badge
            </Link>
          </p>
        </div>
      </TerminalWindow>
    </AuthLayout>
  );
}
