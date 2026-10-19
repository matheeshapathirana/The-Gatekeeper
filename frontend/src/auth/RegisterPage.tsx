import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError } from '@/api/client';
import { register } from '@/api/auth';
import { AuthLayout } from '@/components/AuthLayout';
import { FieldError } from '@/components/FieldError';
import { PasswordField } from '@/components/PasswordField';
import { StaffBadge } from '@/components/office/StaffBadge';
import { TerminalWindow } from '@/components/office/TerminalWindow';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Field = 'displayName' | 'email' | 'password';
type Errors = Partial<Record<Field | 'form', string>>;

const FIELD_MESSAGES: Record<Field, string> = {
  displayName: 'Use 2 to 24 letters, digits, spaces, - or _.',
  email: 'Enter a valid email address.',
  password: 'Use 12 to 64 characters.',
};

const isField = (name: unknown): name is Field => typeof name === 'string' && name in FIELD_MESSAGES;

export function RegisterPage() {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [breachTimesSeen, setBreachTimesSeen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  // Turns the API's error into one message under the field it belongs to.
  function handleCaughtError(caught: unknown) {
    if (!(caught instanceof ApiError)) {
      setErrors({ form: 'Something went wrong. Please try again.' });
      return;
    }

    switch (caught.code) {
      case 'PASSWORD_BREACHED': {
        const seen = typeof caught.details?.timesSeen === 'number' ? caught.details.timesSeen : 0;
        setBreachTimesSeen(seen);
        setErrors({
          password: `Password is not secure, please choose another password.${
            seen > 0 ? ` It has appeared in ${seen.toLocaleString()} known data breaches.` : ''
          }`,
        });
        break;
      }
      case 'EMAIL_TAKEN':
        setErrors({ email: 'An account with this email already exists.' });
        break;
      case 'VALIDATION': {
        const fields: unknown[] = Array.isArray(caught.details?.fields) ? caught.details.fields : [];
        const nextErrors: Errors = {};
        for (const name of fields) {
          if (isField(name)) nextErrors[name] = FIELD_MESSAGES[name];
        }
        setErrors(Object.keys(nextErrors).length > 0 ? nextErrors : { form: caught.message });
        break;
      }
      default:
        setErrors({ form: caught.message });
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setErrors({});
    setBreachTimesSeen(null);
    setBusy(true);
    try {
      await register({ displayName, email, password });
      navigate('/login', { state: { notice: "You're registered. Clock in to start your shift." } });
    } catch (caught) {
      handleCaughtError(caught);
    } finally {
      setBusy(false);
    }
  }

  const isLengthValid = password.length >= 12 && password.length <= 64;
  const isBreached = breachTimesSeen !== null;

  return (
    <AuthLayout
      variant="badge"
      badgeSlot={<StaffBadge displayName={displayName} />}
    >
      <TerminalWindow title="STAFF TERMINAL · NEW RECRUIT">
        <div className="flex flex-col gap-5">
          {/* Header */}
          <div className="flex flex-col gap-1.5">
            <h1 className="font-display text-[32px] sm:text-[38px] leading-tight text-ink">
              PRINT YOUR STAFF BADGE
            </h1>
            <p className="font-body text-[15px] sm:text-[16px] text-muted">
              Your display name goes on the leaderboard. Your email never does.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            {/* Display Name */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="register-name" className="font-body text-[13px] font-extrabold uppercase text-ink">
                DISPLAY NAME
              </Label>
              <Input
                id="register-name"
                autoComplete="nickname"
                required
                minLength={2}
                maxLength={24}
                className="h-[52px] font-mono text-[15px] sm:text-[16px]"
                aria-invalid={errors.displayName ? true : undefined}
                aria-describedby={errors.displayName ? 'register-name-error' : 'register-name-help'}
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
              />
              <p id="register-name-help" className="font-body text-[13px] font-bold text-muted">
                2–24 characters · shown on the leaderboard
              </p>
              {errors.displayName && <FieldError id="register-name-error">{errors.displayName}</FieldError>}
            </div>

            {/* Staff Email */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="register-email" className="font-body text-[13px] font-extrabold uppercase text-ink">
                STAFF EMAIL
              </Label>
              <Input
                id="register-email"
                type="email"
                autoComplete="email"
                required
                className="h-[52px] font-mono text-[15px] sm:text-[16px]"
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? 'register-email-error' : undefined}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              {errors.email && <FieldError id="register-email-error">{errors.email}</FieldError>}
            </div>

            {/* Password */}
            <div className="flex flex-col gap-2">
              <PasswordField
                id="register-password"
                label="PASSWORD"
                labelClassName="font-body text-[13px] font-extrabold uppercase text-ink"
                autoComplete="new-password"
                className="h-[52px]"
                value={password}
                onChange={(val) => {
                  setPassword(val);
                  if (breachTimesSeen !== null) setBreachTimesSeen(null);
                }}
                invalid={errors.password !== undefined}
                describedBy={errors.password ? 'register-password-error' : undefined}
              />

              {/* Breach alert banner */}
              {isBreached && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-[12px] border-3 border-ink bg-alarm p-3.5 text-paper shadow-[4px_4px_0px_0px_#1b1b2f]"
                >
                  <div
                    aria-hidden="true"
                    className="flex size-[34px] shrink-0 items-center justify-center rounded-full border-3 border-ink bg-paper font-display text-[22px] leading-none text-alarm"
                  >
                    !
                  </div>
                  <div className="flex flex-1 flex-col gap-1">
                    <p className="font-display text-[16px] sm:text-[17px] leading-tight text-paper">
                      UH-OH! This password is in {breachTimesSeen > 0 ? breachTimesSeen.toLocaleString() : 'known'} leaked databases.
                    </p>
                    <p className="font-body text-[13px] font-bold leading-snug text-paper">
                      Hackers already have it on their list. Pick another one. (Checked with Have I Been Pwned: only 5 characters of the password&apos;s hash ever leave the game.)
                    </p>
                  </div>
                </div>
              )}

              {errors.password && !isBreached && (
                <FieldError id="register-password-error">{errors.password}</FieldError>
              )}

              {/* Password rules pills */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <div
                  className={`flex items-center rounded-full border-2 border-ink px-2.5 py-1 text-[12px] font-extrabold transition-colors ${
                    isLengthValid
                      ? 'bg-mint text-ink'
                      : password.length > 0
                        ? 'bg-[#ffe3e3] text-alarm-ink'
                        : 'bg-paper text-muted'
                  }`}
                >
                  <span>{isLengthValid ? 'OK' : '•'} 12–64 characters</span>
                </div>

                <div
                  className={`flex items-center rounded-full border-2 border-ink px-2.5 py-1 text-[12px] font-extrabold transition-colors ${
                    isBreached
                      ? 'bg-alarm text-paper'
                      : 'bg-mint text-ink'
                  }`}
                >
                  <span>{isBreached ? 'NO  Not in a breach' : 'OK  Not in a breach'}</span>
                </div>
              </div>
            </div>

            {errors.form && <FieldError>{errors.form}</FieldError>}

            <Button
              type="submit"
              disabled={busy}
              className="mt-2 h-[58px] text-[22px] sm:text-[24px]"
            >
              {busy ? 'PRINTING…' : 'PRINT MY BADGE'}
            </Button>
          </form>

          {/* Footer link */}
          <p className="text-center font-body text-[16px] text-muted">
            Already on the team?{' '}
            <Link to="/login" className="font-extrabold text-royal underline">
              Clock in
            </Link>
          </p>
        </div>
      </TerminalWindow>
    </AuthLayout>
  );
}
