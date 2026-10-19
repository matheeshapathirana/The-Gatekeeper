import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ApiError } from '@/api/client';
import { login } from '@/api/auth';
import { AuthHeading } from '@/components/AuthHeading';
import { AuthLayout } from '@/components/AuthLayout';
import { FieldError } from '@/components/FieldError';
import { Notice } from '@/components/Notice';
import { PasswordField } from '@/components/PasswordField';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
    <AuthLayout>
      <Card>
        <Badge>Staff terminal</Badge>
        <AuthHeading title="Clock in, officer!" subtitle="Log in to start your shift." />
        {notice && <Notice>{notice}</Notice>}
        <form onSubmit={onSubmit} className="flex flex-col gap-[22px]">
          <div className="flex flex-col gap-2">
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2">
            <PasswordField
              id="login-password"
              label="Password"
              autoComplete="current-password"
              value={password}
              onChange={setPassword}
              invalid={error !== null}
              describedBy={error ? ERROR_ID : undefined}
            />
            {error && <FieldError id={ERROR_ID}>{error}</FieldError>}
          </div>
          <Button type="submit" disabled={busy}>
            {busy ? 'Checking…' : 'Start shift'}
          </Button>
        </form>
        <p className="text-center text-sm text-muted">Next, we&apos;ll email you a 6-digit keycode.</p>
        <p className="text-center font-bold">
          New here?{' '}
          <Link to="/register" className="font-extrabold text-royal underline">
            Sign Up
          </Link>
        </p>
      </Card>
    </AuthLayout>
  );
}
