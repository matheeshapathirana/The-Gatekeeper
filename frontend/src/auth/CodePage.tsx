import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { resendCode, verifyCode, type LoginChallenge } from '@/api/auth';
import { ApiError } from '@/api/client';
import { AuthHeading } from '@/components/AuthHeading';
import { AuthLayout } from '@/components/AuthLayout';
import { FieldError } from '@/components/FieldError';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const expiresIn = expiresAt - now;
  const expired = expiresIn <= 0;
  // The server sends a code CODE_LIFETIME_MS before it expires, so that moment is the last send.
  const resendIn = expiresAt - CODE_LIFETIME_MS + RESEND_GAP_MS - now;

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
    <AuthLayout>
      <Card>
        <Badge>Security check</Badge>
        <AuthHeading
          title="Check your inbox!"
          subtitle={
            <>
              We sent a 6-digit code to <strong className="font-bold text-ink">{challenge.emailHint}</strong>
            </>
          }
        />
        <form onSubmit={onSubmit} className="flex flex-col gap-[22px]">
          <InputOTP
            maxLength={6}
            pattern={REGEXP_ONLY_DIGITS}
            value={code}
            onChange={setCode}
            autoFocus
            aria-label="6-digit code"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? ERROR_ID : undefined}
          >
            <InputOTPGroup>
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <InputOTPSlot key={index} index={index} aria-invalid={error ? true : undefined} />
              ))}
            </InputOTPGroup>
          </InputOTP>
          {error && <FieldError id={ERROR_ID}>{error}</FieldError>}
          <p className="text-center text-[15px] text-muted">
            {expired ? (
              <strong className="font-extrabold text-alarm-ink">Code expired. Send a new one below.</strong>
            ) : (
              <>
                Code expires in <strong className="font-extrabold text-ink">{formatClock(expiresIn)}</strong>
              </>
            )}
          </p>
          <Button type="submit" disabled={busy || expired || code.length !== 6}>
            {busy ? 'Checking…' : 'Unlock my desk'}
          </Button>
        </form>
        <p className="text-center font-bold text-muted">
          Didn&apos;t get it?{' '}
          {resendIn > 0 ? (
            <strong className="font-extrabold text-ink">Resend code in {formatClock(resendIn)}</strong>
          ) : (
            <button
              type="button"
              onClick={() => void onResend()}
              className="rounded font-extrabold text-royal underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
            >
              Resend code
            </button>
          )}
        </p>
      </Card>
    </AuthLayout>
  );
}
