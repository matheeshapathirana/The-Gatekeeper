import { useId } from 'react';
import { Button } from '@/components/ui/button';
import type { LoginPage } from '@/events/types';
import { fieldValue } from './fieldValues';

export interface SignInPageProps {
  page: LoginPage;
  playerEmail: string;
  disabled: boolean;
  onSignIn(): void;
}

/** The page behind the link: the brand, a sign-in card with filled-in, read-only fields, and Sign in. */
export function SignInPage({ page, playerEmail, disabled, onSignIn }: SignInPageProps) {
  const id = useId();

  return (
    <div className="flex min-h-full flex-col bg-white">
      <div className="flex items-center gap-3 border-b-2 border-letter-edge px-8 py-4">
        <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-[8px] bg-mint font-display text-[20px] text-ink">
          {page.brand.charAt(0)}
        </span>
        <span className="font-display text-[24px] text-ink">{page.brand}</span>
      </div>

      <div className="flex flex-1 flex-col items-center gap-6 bg-paper px-6 py-10">
        <div className="flex w-full max-w-[420px] flex-col gap-4 rounded-[14px] border-3 border-ink bg-white px-7 py-6 shadow-card">
          <h2 className="font-display text-[26px] leading-tight text-ink">{page.title}</h2>
          {page.fields.map((field, index) => {
            const { label, value } = fieldValue(field, playerEmail);
            const inputId = `${id}-${index}`;
            return (
              <div key={field} className="flex flex-col gap-1">
                <label htmlFor={inputId} className="text-[13px] font-bold text-muted">
                  {label}
                </label>
                <input
                  id={inputId}
                  type="text"
                  readOnly
                  value={value}
                  className="rounded-[8px] border-2 border-letter-edge bg-white px-3 py-2 text-[16px] text-ink"
                />
              </div>
            );
          })}
          <Button variant="mint" size="sm" className="w-full font-display" disabled={disabled} onClick={onSignIn}>
            Sign in
          </Button>
        </div>
        <p className="text-[13px] text-muted">© 2026 {page.brand}</p>
      </div>
    </div>
  );
}
