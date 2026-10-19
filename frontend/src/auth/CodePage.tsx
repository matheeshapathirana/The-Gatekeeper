import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { resendCode, verifyCode, type LoginChallenge } from '@/api/auth';
import { ApiError } from '@/api/client';
import { AuthLayout } from '@/components/AuthLayout';
import { FieldError } from '@/components/FieldError';
import { FuseTimer } from '@/components/office/FuseTimer';
import { FloatingEnvelope } from '@/components/office/OfficeProps';
import { TerminalWindow } from '@/components/office/TerminalWindow';
import { Button } from '@/components/ui/button';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { useAuth } from './AuthContext';

// These mirror the server's rules (docs/07): a code lives 5 minutes and can be re-sent after 60 seconds.
const CODE_LIFETIME_MS = 5 * 60 * 1000;
const RESEND_GAP_MS = 60 * 1000;
const ERROR_ID = 'code-error';

function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

// Step two of two. The challenge from step one arrives in the router state; without it there is
// nothing to answer, so go back to the start.
export function CodePage() {
  const challenge = (useLocation().state as { challenge?: LoginChallenge } | null)?.challenge;
  if (!challenge) return <Navigate to="/login" replace />;
  return <CodeForm challenge={challenge} />;
}

function CodeForm({ challenge }: { challenge: LoginChallenge }) {
  const navigate = useNavigate();
  const { setUser } = useAuth();

  const [code, setCode] = useState('');
  const [expiresAt, setExpiresAt] = useState(() => Date.parse(challenge.expiresAt));
  const [attemptsLeft, setAttemptsLeft] = useState(5);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const expiresIn = Math.max(0, expiresAt - now);
  const expired = expiresIn <= 0;
  // The server sends a code CODE_LIFETIME_MS before it expires, so that moment is the last send.
  const resendIn = Math.max(0, expiresAt - CODE_LIFETIME_MS + RESEND_GAP_MS - now);

  function backToLogin(notice: string) {
    navigate('/login', { replace: true, state: { notice } });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (code.length !== 6 || expired) return;
    setError(null);
    setBusy(true);
    try {
      const { user } = await verifyCode({ challengeId: challenge.challengeId, code });
      setUser(user);
      navigate('/', { replace: true });
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'CHALLENGE_EXPIRED') {
        backToLogin('That code has expired. Please clock in again.');
        return;
      }
      if (caught instanceof ApiError && caught.code === 'INVALID_CODE') {
        const left = typeof caught.details?.attemptsLeft === 'number' ? caught.details.attemptsLeft : 0;
        setAttemptsLeft(left);
        setError(
          left > 0
            ? `Wrong code, ${left} ${left === 1 ? 'try' : 'tries'} left.`
            : 'Wrong code, and that was your last try. Clock in again to get a new one.',
        );
        setCode('');
      } else {
        setError(caught instanceof ApiError ? caught.message : 'Something went wrong. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function onResend() {
    setError(null);
    try {
      const { expiresAt: next } = await resendCode({ challengeId: challenge.challengeId });
      setExpiresAt(Date.parse(next));
      setNow(Date.now());
      setAttemptsLeft(5);
      setCode('');
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'CHALLENGE_EXPIRED') {
        backToLogin('That code has expired. Please clock in again.');
        return;
      }
      setError(caught instanceof ApiError ? caught.message : 'Something went wrong. Please try again.');
    }
  }

  return (
    <AuthLayout
      locationTime="09:00 AM"
      stickyNoteText="Only type the code HERE. Never send it to anyone!!"
      stickyNoteAuthor="— Sam, IT desk"
    >
      <TerminalWindow
        title="STAFF TERMINAL · SECURITY CHECK"
        decorations={<FloatingEnvelope className="hidden sm:block -left-[30px] -top-[44px] sm:-left-[44px]" />}
      >
        <div className="flex flex-col items-center gap-6">
          {/* Header */}
          <div className="flex flex-col items-center gap-1.5 text-center">
            <h1 className="font-display text-[34px] sm:text-[44px] leading-tight text-ink">
              CHECK YOUR INBOX!
            </h1>
            <p className="font-body text-[16px] sm:text-[17px] text-muted max-w-[440px]">
              We emailed a 6-digit keycode to{' '}
              <strong className="font-bold text-ink">{challenge.emailHint}</strong>
            </p>
          </div>

          {/* Form */}
          <form onSubmit={onSubmit} className="flex w-full flex-col items-center gap-5">
            <InputOTP
              maxLength={6}
              pattern={REGEXP_ONLY_DIGITS}
              value={code}
              onChange={setCode}
              autoFocus
              aria-label="6-digit code"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? ERROR_ID : undefined}
              containerClassName="justify-center"
            >
              <InputOTPGroup className="gap-2 sm:gap-3">
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <InputOTPSlot key={index} index={index} aria-invalid={error ? true : undefined} />
                ))}
              </InputOTPGroup>
            </InputOTP>

            {error && <FieldError id={ERROR_ID}>{error}</FieldError>}

            {/* Fuse timer and attempts */}
            <FuseTimer
              expiresInMs={expiresIn}
              totalDurationMs={CODE_LIFETIME_MS}
              attemptsLeft={attemptsLeft}
              maxAttempts={5}
            />

            {expired && (
              <p className="font-body text-[15px] font-extrabold text-alarm-ink">
                Code expired. Send a new one below.
              </p>
            )}

            <Button
              type="submit"
              variant="mint"
              disabled={busy || expired || code.length !== 6}
              className="mt-1 w-full"
            >
              {busy ? 'CHECKING…' : 'UNLOCK MY DESK'}
            </Button>
          </form>

          {/* Footer: resend and wrong account link */}
          <div className="flex w-full flex-col sm:flex-row items-center justify-between gap-3 pt-1">
            {resendIn > 0 ? (
              <div className="rounded-[10px] border-2 border-ink bg-paper px-[14px] py-[8px] text-[14px] font-extrabold text-ink opacity-60">
                Resend code in {formatClock(resendIn)}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void onResend()}
                className="rounded-[10px] border-2 border-ink bg-sun px-[14px] py-[8px] text-[14px] font-extrabold text-ink shadow-[2px_2px_0px_0px_#1b1b2f] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none transition-all"
              >
                Resend code
              </button>
            )}

            <Link
              to="/login"
              className="font-body text-[15px] font-extrabold text-royal underline"
            >
              Wrong account? Go back
            </Link>
          </div>
        </div>
      </TerminalWindow>
    </AuthLayout>
  );
}
