import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { formatClock } from '@/desktop/formatClock';
import { cn } from '@/lib/utils';
import { useLockScreen, type LockPhase } from './useLockScreen';

export interface LockScreenProps {
  incidentId: string;
}

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

/** Keeps Tab and Shift+Tab inside the dialog. */
function trapTab(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== 'Tab') return;
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const first = items[0];
  const last = items[items.length - 1];
  if (!first || !last) {
    event.preventDefault();
    return;
  }
  const active = document.activeElement;
  if (event.shiftKey && (active === first || !items.includes(active as HTMLElement))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

/** Said aloud only when it crosses a mark, never every second. */
function countdownNotice(secondsLeft: number): string {
  if (secondsLeft < 10) return 'Under 10 seconds left.';
  if (secondsLeft < 30) return 'Under 30 seconds left.';
  return '';
}

const triesText = (tries: number) => `${tries} ${tries === 1 ? 'try' : 'tries'} left`;

const pill = 'flex items-center gap-2 rounded-full border-3 border-ink px-3.5 py-1.5 shadow-mark';

interface DigitFormProps {
  phase: LockPhase;
  onSubmit(digit: number): void;
}

/** One digit and a Submit. It is remounted for every new puzzle, which clears it and focuses it. */
function DigitForm({ phase, onSubmit }: DigitFormProps) {
  const inputId = useId();
  const [digit, setDigit] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const ready = phase === 'puzzle';

  useEffect(() => {
    input.current?.focus();
  }, []);

  function send(event: FormEvent) {
    event.preventDefault();
    // '0' is a real answer, so test for the empty string, not for a falsy value.
    if (digit !== '' && ready) onSubmit(Number(digit));
  }

  return (
    <form onSubmit={send} className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-[15px] font-extrabold text-ink">
        Missing digit (0–9)
      </label>
      <div className="flex items-stretch gap-4">
        <input
          ref={input}
          id={inputId}
          type="text"
          inputMode="numeric"
          pattern="[0-9]"
          maxLength={1}
          autoComplete="off"
          // Read-only rather than disabled while waiting, so focus stays here.
          readOnly={!ready}
          value={digit}
          onChange={(event) => setDigit(event.target.value.replace(/\D/g, '').slice(0, 1))}
          className={cn(
            'h-16 w-20 shrink-0 rounded-base border-3 border-ink bg-white text-center font-mono text-[40px] font-bold text-ink shadow-mark focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal focus-visible:ring-offset-2',
            !ready && 'opacity-60',
          )}
        />
        <Button type="submit" variant="alarm" className="flex-1" disabled={digit === '' || !ready}>
          Submit
        </Button>
      </div>
    </form>
  );
}

/**
 * The ransomware lock (spec §3): covers everything, counts down, and takes one digit at a time
 * until the incident is solved, failed or contained. The parent removes it on `ransomwareResolved`.
 */
export function LockScreen({ incidentId }: LockScreenProps) {
  const headingId = useId();
  const sublineId = useId();
  const card = useRef<HTMLDivElement>(null);
  const lock = useLockScreen(incidentId);
  const { phase, image, triesLeft, secondsLeft, message, canRetry } = lock;
  const contained = phase === 'contained';

  // A layout effect runs before the children's focus effects, so this still sees where focus was.
  useLayoutEffect(() => {
    const previous = document.activeElement;
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  // Focus never leaves the lock: when what held it goes away, the card takes it.
  useEffect(() => {
    if (card.current && !card.current.contains(document.activeElement)) card.current.focus();
  });

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={headingId}
      aria-describedby={sublineId}
      onKeyDown={trapTab}
      className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-ink/90 p-4"
    >
      <div
        ref={card}
        tabIndex={-1}
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-[640px] flex-col overflow-y-auto rounded-[24px] border-3 border-ink bg-paper shadow-[10px_10px_0_0_var(--alarm)] outline-none"
      >
        <div className="flex flex-col gap-2 border-b-3 border-ink bg-alarm px-6 py-6 sm:px-10">
          <span className="flex w-fit items-center gap-2 rounded-full border-2 border-ink bg-paper px-3 py-1 text-[13px] font-extrabold tracking-[0.08em] text-ink">
            <span aria-hidden="true">⚠</span>
            RANSOMWARE
          </span>
          <h2 id={headingId} className="font-display text-[34px] leading-[1.05] text-ink sm:text-[44px]">
            Your files have been encrypted.
          </h2>
          <p id={sublineId} className="text-[18px] font-bold text-ink">
            Recover the decryption key.
          </p>
        </div>

        <div className="flex flex-col gap-5 px-6 py-7 sm:px-10">
          {contained ? (
            <ContainedNotice onContinue={lock.dismiss} />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <span className={cn(pill, secondsLeft < 10 ? 'bg-alarm' : 'bg-white')}>
                  <span role="timer" aria-label="Time left" className="font-mono text-[18px] font-bold text-ink">
                    {formatClock(secondsLeft)}
                  </span>
                  <span aria-hidden="true" className="text-[13px] font-extrabold text-muted">
                    left
                  </span>
                </span>
                <span role="status" className={cn(pill, 'bg-sun text-[15px] font-extrabold text-ink')}>
                  {triesText(triesLeft)}
                </span>
              </div>

              <div className="flex min-h-[160px] items-center justify-center rounded-[16px] border-3 border-ink bg-white p-3">
                {image ? (
                  <img src={image} alt="Encrypted key fragment" className="block h-auto max-h-[260px] w-auto max-w-full" />
                ) : (
                  <span className="text-[16px] font-bold text-muted">
                    {canRetry ? 'No fragment to show.' : 'Fetching the encrypted fragment…'}
                  </span>
                )}
              </div>

              <DigitForm key={image ?? ''} phase={phase} onSubmit={lock.submit} />

              {message && (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <p role="alert" className="text-[16px] font-bold text-alarm-ink sm:flex-1">
                    {message}
                  </p>
                  {canRetry && <RetryButton onRetry={lock.retry} />}
                </div>
              )}

              <p aria-live="polite" aria-atomic="true" className="sr-only">
                {countdownNotice(secondsLeft)}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function RetryButton({ onRetry }: { onRetry(): void }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    button.current?.focus();
  }, []);
  return (
    <Button ref={button} variant="neutral" size="sm" onClick={onRetry}>
      Retry
    </Button>
  );
}

function ContainedNotice({ onContinue }: { onContinue(): void }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    button.current?.focus();
  }, []);
  return (
    <>
      <p role="status" className="text-[20px] font-bold text-ink">
        Decryption service offline — incident contained
      </p>
      <Button ref={button} variant="mint" onClick={onContinue}>
        Continue
      </Button>
    </>
  );
}
