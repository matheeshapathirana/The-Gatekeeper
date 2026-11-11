import { useEffect, useRef, useState } from 'react';
import { AppWindow } from '@/desktop/AppWindow';
import type { Verdict } from '@/events/types';
import { decideAt } from '@/mail/decide';
import { AddressBar } from './AddressBar';
import type { OpenBrowserState } from './browserState';
import { SignInPage } from './SignInPage';

export interface BrowserAppProps {
  state: OpenBrowserState;
  playerEmail: string;
  /** Esc or the tab's ×: closes the page without a verdict. */
  onClose(): void;
}

/** The in-game browser: shows the page behind an email's link, with Sign in and REPORT PHISHING. */
export function BrowserApp({ state, playerEmail, onClose }: BrowserAppProps) {
  const { scenarioId, page, openedAt, status, error } = state;
  const disabled = status !== 'ready';

  // Two clicks can land before the re-render that disables the buttons; only the first one counts.
  const sentRef = useRef(false);
  useEffect(() => {
    sentRef.current = false;
  }, [scenarioId, status]);

  function send(verdict: Verdict) {
    if (sentRef.current || disabled) return;
    sentRef.current = true;
    decideAt(scenarioId, openedAt, verdict);
  }

  // Esc and × hand focus back to the link that opened the page; a verdict leaves it to the feedback card.
  const rootRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  function dismiss() {
    restoreRef.current = true;
    onCloseRef.current();
  }

  // Read during the first render: the same commit that mounts the browser hides the Inbox, and the
  // browser drops focus from the link inside it before any effect could see where focus was.
  const [opener] = useState(() => document.activeElement);

  useEffect(() => {
    rootRef.current?.querySelector<HTMLElement>('[aria-label="Address"]')?.focus();
    return () => {
      if (restoreRef.current && opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      dismiss();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <AppWindow title="Browser" bare className="flex-1 rounded-[20px] border-3">
      <div ref={rootRef} className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex items-end gap-4 border-b-3 border-ink bg-royal px-4 pt-2.5">
          <div aria-hidden="true" className="flex gap-1.5 self-center">
            <span className="size-3 rounded-full border-2 border-ink bg-alarm" />
            <span className="size-3 rounded-full border-2 border-ink bg-sun" />
            <span className="size-3 rounded-full border-2 border-ink bg-mint" />
          </div>
          <span className="self-center font-display text-[18px] tracking-wide text-white">BROWSER</span>
          <div className="flex min-w-0 items-center gap-2 rounded-t-[10px] border-3 border-b-0 border-ink bg-paper px-3 py-1.5">
            <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded-[4px] bg-mint text-[12px] font-bold text-ink">
              {page.brand.charAt(0)}
            </span>
            <span className="truncate text-[14px] font-bold text-ink">{page.title}</span>
            <button
              type="button"
              aria-label="Close Browser"
              onClick={dismiss}
              className="ml-1 size-5 shrink-0 rounded-full text-[14px] font-extrabold leading-none text-ink hover:bg-ink/10"
            >
              ×
            </button>
          </div>
        </div>

        <AddressBar url={page.url} secure={page.secure} disabled={disabled} onReport={() => send('report')} />
        {error && (
          <p role="alert" className="border-b-2 border-ink bg-alarm/15 px-5 py-2 text-[14px] font-bold text-alarm-ink">
            {error}
          </p>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto">
          <SignInPage page={page} playerEmail={playerEmail} disabled={disabled} onSignIn={() => send('signed_in')} />
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t-3 border-ink bg-sun px-5 py-2.5 text-[14px] text-ink">
          <span className="font-display text-[16px]">YOUR CALL:</span>
          <span>
            <strong className="rounded-full border-2 border-ink bg-mint px-2 py-0.5 text-[12px]">SIGN IN</strong>
            {' '}= you trust this page (counts as SAFE)
          </span>
          <span>
            <strong className="rounded-full border-2 border-ink bg-alarm px-2 py-0.5 text-[12px]">REPORT PHISHING</strong>
            {" "}= you don't (counts as REPORT)
          </span>
          <span className="ml-auto font-mono text-[13px]">Esc closes the browser</span>
        </div>
      </div>
    </AppWindow>
  );
}
