import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import padlock from '@/assets/ransomware/padlock.svg';
import { Button } from '@/components/ui/button';
import GlitchText from '@/components/GlitchText';
import { formatClock } from '@/desktop/formatClock';
import { cn } from '@/lib/utils';
import { MAX_TRIES, useLockScreen, type LockPhase } from './useLockScreen';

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

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** The red-and-black stripes behind the lock, and the hazard tape's yellow-and-ink bands. */
const WALL_STRIPES = 'repeating-linear-gradient(120deg, rgba(179,18,46,0.18) 0 40px, transparent 40px 110px)';
const TAPE_STRIPES = 'repeating-linear-gradient(125deg, #1b1b2f 0 26px, #ffd23f 26px 56px)';

function HazardTape({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute -left-[5%] flex h-[46px] w-[110%] items-center justify-center border-4 border-ink',
        className,
      )}
      style={{ backgroundImage: TAPE_STRIPES }}
    >
      <span className="whitespace-pre rounded-full border-2 border-ink bg-sun px-2.5 py-1 font-display text-[16px] leading-none text-ink">
        {'  SYSTEM LOCKED  ·  DO NOT TURN OFF  '}
      </span>
    </div>
  );
}

interface DigitFormProps {
  phase: LockPhase;
  onSubmit(digit: number): void;
}

/** A keypad of ten digits and DECRYPT FILES. It is remounted for every new puzzle, which clears it and focuses it. */
function DigitForm({ phase, onSubmit }: DigitFormProps) {
  const labelId = useId();
  const [digit, setDigit] = useState<number | null>(null);
  const keys = useRef<Array<HTMLButtonElement | null>>([]);
  const ready = phase === 'puzzle';

  useEffect(() => {
    keys.current[0]?.focus();
  }, []);

  function send(event?: FormEvent) {
    event?.preventDefault();
    // 0 is a real answer, so test for null, not for a falsy value.
    if (digit !== null && ready) onSubmit(digit);
  }

  // Typing a digit picks it and moves focus to its key; Enter on a key sends that key's digit.
  function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (!ready) return;
    if (/^[0-9]$/.test(event.key)) {
      event.preventDefault();
      setDigit(Number(event.key));
      keys.current[Number(event.key)]?.focus();
    } else if (event.key === 'Enter') {
      const index = keys.current.findIndex((key) => key === event.target);
      if (index !== -1) {
        event.preventDefault();
        setDigit(index);
        onSubmit(index);
      }
    }
  }

  return (
    <form onSubmit={send} onKeyDown={onKeyDown} className="flex flex-col gap-4">
      <p id={labelId} className="text-[14px] font-extrabold text-muted">
        PICK THE MISSING DIGIT
      </p>
      <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-1.5">
        {DIGITS.map((value) => (
          <button
            key={value}
            ref={(el) => {
              keys.current[value] = el;
            }}
            type="button"
            aria-pressed={digit === value}
            disabled={!ready}
            onClick={() => setDigit(value)}
            className={cn(
              'h-14 w-12 rounded-[10px] border-3 font-display text-[28px] leading-none text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal disabled:opacity-60',
              digit === value
                ? 'border-4 border-royal bg-sun shadow-[2px_2px_0_0_var(--ink)]'
                : 'border-ink bg-white shadow-[4px_4px_0_0_var(--ink)]',
            )}
          >
            {value}
          </button>
        ))}
      </div>
      <Button type="submit" variant="mint" className="h-auto w-full rounded-[14px] border-4 py-4 text-[28px] leading-none" disabled={digit === null || !ready}>
        DECRYPT FILES
      </Button>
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
      className="fixed inset-0 z-[60] overflow-y-auto overflow-x-hidden bg-[#14101f]"
      style={{ backgroundImage: WALL_STRIPES }}
    >
      <HazardTape className="top-[22px] rotate-[1.5deg]" />
      <HazardTape className="bottom-[22px] rotate-[-1.5deg]" />

      <div
        ref={card}
        tabIndex={-1}
        className="relative mx-auto flex min-h-full w-full max-w-[1280px] flex-col items-center justify-center gap-10 px-6 pb-28 pt-28 outline-none lg:flex-row lg:items-center lg:justify-between lg:gap-16 lg:px-[90px]"
      >
        <section className="flex w-full max-w-[600px] flex-col gap-[22px]">
          <img src={padlock} alt="" width={150} height={170} className="h-[170px] w-[150px]" />

          <h2 id={headingId} className="font-display text-[44px] uppercase leading-[0.95] text-paper sm:text-[64px]">
            <GlitchText
              mode="slices"
              trigger="always"
              speed={1}
              intensity={0.5}
              offset={5}
              fontSize="inherit"
              fontWeight={400}
              shadowColors={['#ff4d4d', '#00e5ff']}
            >
              Your files have been encrypted!
            </GlitchText>
          </h2>
          <p id={sublineId} className="text-[18px] font-bold text-[#d8d3e8]">
            Recover the decryption key. The ransomware got in, so rebuild it before the timer hits zero.
          </p>

          <div className="flex flex-wrap items-center gap-[18px]">
            <div className="rounded-[14px] border-[5px] border-alarm bg-black px-[22px] py-1.5 shadow-[6px_6px_0_0_#b3122e]">
              <span
                role="timer"
                aria-label="Time left"
                className="font-mono text-[56px] font-bold leading-tight text-alarm sm:text-[72px]"
              >
                {formatClock(secondsLeft)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-display text-[22px] leading-tight text-paper">SECONDS LEFT</span>
              <span className="text-[14px] font-bold text-[#a9a3bf]">60 s shared across all {MAX_TRIES} tries</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="flex flex-col gap-0.5 rounded-xl border-[2.5px] border-mint bg-[#1f3d2c] px-3.5 py-2.5">
              <span className="font-display text-[16px] text-mint">SOLVE IT</span>
              <span className="w-[230px] max-w-full text-[13px] font-bold text-[#c9f2d9]">
                Files restored · Breach +10% · 30 s off your shift
              </span>
            </div>
            <div className="flex flex-col gap-0.5 rounded-xl border-[2.5px] border-alarm bg-[#3d1f26] px-3.5 py-2.5">
              <span className="font-display text-[16px] text-alarm">FAIL IT</span>
              <span className="w-[230px] max-w-full text-[13px] font-bold text-[#f7c9d0]">
                Ravenmoor is breached. The day fails.
              </span>
            </div>
          </div>
        </section>

        <section className="flex w-full max-w-[620px] flex-col overflow-hidden rounded-[20px] border-[5px] border-ink bg-paper shadow-[12px_12px_0_0_#000]">
          <div className="flex items-center justify-between gap-3 border-b-4 border-ink bg-sun px-6 py-3.5">
            <span className="font-display text-[24px] leading-tight text-ink">ENCRYPTED KEY FRAGMENT</span>
            <span className="shrink-0 rounded-full border-2 border-ink bg-ink px-2.5 py-1 font-display text-[12px] leading-none text-sun">
              via BANANA API
            </span>
          </div>

          <div className="flex flex-col gap-4 px-7 pb-6 pt-[22px]">
            {contained ? (
              <ContainedNotice onContinue={lock.dismiss} />
            ) : (
              <>
                <p className="text-[17px] font-extrabold text-ink">Find the digit hidden under the banana.</p>

                <div className="flex min-h-[160px] flex-col items-center justify-center gap-2.5 rounded-xl border-3 border-ink bg-white p-4">
                  {image ? (
                    <>
                      <img src={image} alt="Encrypted key fragment" className="block h-auto max-h-[240px] w-auto max-w-full" />
                      <span className="font-mono text-[12px] text-muted">image served by marcconrad.com/uob/banana</span>
                    </>
                  ) : (
                    <span className="text-[16px] font-bold text-muted">
                      {canRetry ? 'No fragment to show.' : 'Fetching the encrypted fragment…'}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div role="status" className="flex items-center gap-3">
                    <span aria-hidden="true" className="text-[14px] font-extrabold text-muted">
                      TRIES
                    </span>
                    <span aria-hidden="true" className="flex gap-3">
                      {Array.from({ length: MAX_TRIES }, (_, index) => (
                        <span
                          key={index}
                          className={cn(
                            'flex size-[34px] items-center justify-center rounded-lg border-[2.5px] border-ink font-display text-[16px] leading-none',
                            index < MAX_TRIES - triesLeft ? 'bg-[#e4e4ee] text-[#8a8aa3]' : 'bg-sun text-ink',
                          )}
                        >
                          {index < MAX_TRIES - triesLeft ? 'X' : '●'}
                        </span>
                      ))}
                    </span>
                    <span className="sr-only">{triesText(triesLeft)}</span>
                  </div>
                  {message && (
                    <div className="flex items-center gap-3">
                      <p role="alert" className="rounded-full border-2 border-ink bg-orange px-2.5 py-1 text-[13px] font-extrabold text-ink">
                        {message}
                      </p>
                      {canRetry && <RetryButton onRetry={lock.retry} />}
                    </div>
                  )}
                </div>

                <DigitForm key={image ?? ''} phase={phase} onSubmit={lock.submit} />

                <p className="rounded-[10px] bg-[#e8ecff] px-3 py-2 text-[13px] font-bold text-royal">
                  The answer stays on our server. Your browser only ever gets the picture.
                </p>

                <p aria-live="polite" aria-atomic="true" className="sr-only">
                  {countdownNotice(secondsLeft)}
                </p>
              </>
            )}
          </div>
        </section>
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
