import { useState } from 'react';
import { AuthLayout } from './components/AuthLayout';
import { FieldError } from './components/FieldError';
import { PasswordField } from './components/PasswordField';
import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
import { Card } from './components/ui/card';
import { Input } from './components/ui/input';
import { InputOTP, InputOTPGroup, InputOTPSlot } from './components/ui/input-otp';
import { Label } from './components/ui/label';

// TEMPORARY visual preview of the UI foundation, replaced when routing arrives.
function App() {
  const [password, setPassword] = useState('••••••••••');
  const [code, setCode] = useState('4819');

  return (
    <AuthLayout>
      <div className="flex flex-col gap-10">
        <Card>
          <Badge>Staff terminal</Badge>
          <div className="flex flex-col gap-1.5">
            <h1 className="font-display text-[44px] leading-none">CLOCK IN, OFFICER!</h1>
            <p className="text-lg text-muted">Log in to start your shift.</p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" defaultValue="Matheesha.Pathirana@ravenmoor.com" />
          </div>
          <PasswordField
            id="password"
            label="Password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
          />
          <FieldError>Password is not secure, Please choose another password</FieldError>
          <Button>START SHIFT</Button>
          <p className="text-center text-sm text-muted">Next, we&apos;ll email you a 6-digit keycode.</p>
        </Card>
        <Card>
          <Badge>Security check</Badge>
          <InputOTP maxLength={6} value={code} onChange={setCode}>
            <InputOTPGroup>
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <InputOTPSlot key={index} index={index} />
              ))}
            </InputOTPGroup>
          </InputOTP>
          <Button variant="neutral" size="sm">Log out</Button>
        </Card>
      </div>
    </AuthLayout>
  );
}

export default App;
