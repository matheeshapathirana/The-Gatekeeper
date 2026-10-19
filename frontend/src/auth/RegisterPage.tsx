import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError } from '@/api/client';
import { register } from '@/api/auth';
import { AuthHeading } from '@/components/AuthHeading';
import { AuthLayout } from '@/components/AuthLayout';
import { FieldError } from '@/components/FieldError';
import { PasswordField } from '@/components/PasswordField';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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

// Turns the API's error into one message under the field it belongs to.
function toErrors(caught: unknown): Errors {
  if (!(caught instanceof ApiError)) return { form: 'Something went wrong. Please try again.' };

  switch (caught.code) {
    case 'PASSWORD_BREACHED': {
      const seen = typeof caught.details?.timesSeen === 'number' ? caught.details.timesSeen : 0;
      const times = seen > 0 ? ` It has appeared in ${seen.toLocaleString()} known data breaches.` : '';
      return { password: `Password is not secure, please choose another password.${times}` };
    }
    case 'EMAIL_TAKEN':
      return { email: 'An account with this email already exists.' };
    case 'VALIDATION': {
      const fields: unknown[] = Array.isArray(caught.details?.fields) ? caught.details.fields : [];
      const errors: Errors = {};
      for (const name of fields) {
        if (isField(name)) errors[name] = FIELD_MESSAGES[name];
      }
      return Object.keys(errors).length > 0 ? errors : { form: caught.message };
    }
    default:
      return { form: caught.message };
  }
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setErrors({});
    setBusy(true);
    try {
      await register({ displayName, email, password });
      navigate('/login', { state: { notice: "You're registered. Clock in to start your shift." } });
    } catch (caught) {
      setErrors(toErrors(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <Card className="gap-[18px] pb-[34px] pt-9">
        <Badge>New recruit</Badge>
        <AuthHeading size="md" title="Get your staff badge" subtitle="Create an account to join the team." />
        <form onSubmit={onSubmit} className="flex flex-col gap-[18px]">
          <div className="flex flex-col gap-2">
            <Label htmlFor="register-name">Your name</Label>
            <Input
              id="register-name"
              autoComplete="nickname"
              required
              minLength={2}
              maxLength={24}
              className="h-[52px]"
              aria-invalid={errors.displayName ? true : undefined}
              aria-describedby={errors.displayName ? 'register-name-error' : undefined}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
            />
            {errors.displayName && <FieldError id="register-name-error">{errors.displayName}</FieldError>}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="register-email">Work email</Label>
            <Input
              id="register-email"
              type="email"
              autoComplete="email"
              required
              className="h-[52px]"
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? 'register-email-error' : undefined}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            {errors.email && <FieldError id="register-email-error">{errors.email}</FieldError>}
          </div>
          <div className="flex flex-col gap-2">
            <PasswordField
              id="register-password"
              label="Password"
              autoComplete="new-password"
              className="h-[52px]"
              value={password}
              onChange={setPassword}
              invalid={errors.password !== undefined}
              describedBy={errors.password ? 'register-password-error' : undefined}
            />
            {errors.password && <FieldError id="register-password-error">{errors.password}</FieldError>}
          </div>
          {errors.form && <FieldError>{errors.form}</FieldError>}
          <Button type="submit" disabled={busy} className="h-[60px]">
            {busy ? 'Printing…' : 'Sign up'}
          </Button>
        </form>
        <p className="text-center font-bold">
          Already have a member?{' '}
          <Link to="/login" className="font-extrabold text-royal underline">
            Clock in
          </Link>
        </p>
      </Card>
    </AuthLayout>
  );
}
