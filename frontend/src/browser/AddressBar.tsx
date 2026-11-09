import { Button } from '@/components/ui/button';
import { urlParts } from './urlParts';

export interface AddressBarProps {
  url: string;
  secure: boolean;
  /** Turns REPORT PHISHING off while a verdict is on its way or the email is already decided. */
  disabled: boolean;
  onReport(): void;
}

const NAV = [
  { label: 'Back', glyph: '‹' },
  { label: 'Forward', glyph: '›' },
  { label: 'Reload', glyph: '↻' },
];

/** Back / forward / reload (for show), the lock badge and address, and REPORT PHISHING. */
export function AddressBar({ url, secure, disabled, onReport }: AddressBarProps) {
  const { scheme, host, rest } = urlParts(url);

  return (
    <div className="flex items-center gap-3 border-b-3 border-ink bg-paper px-4 py-3">
      <div className="flex shrink-0 gap-2">
        {NAV.map(({ label, glyph }) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            disabled
            className="size-9 rounded-full border-2 border-ink bg-white font-mono text-[18px] font-bold leading-none text-ink opacity-60"
          >
            <span aria-hidden="true">{glyph}</span>
          </button>
        ))}
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-3 rounded-full border-3 border-ink bg-white px-4 py-2">
        {secure ? (
          <span role="img" aria-label="Secure connection" className="shrink-0 text-[18px]">
            🔒
          </span>
        ) : (
          <span className="flex shrink-0 items-center gap-1 rounded-full border-2 border-alarm-ink bg-alarm/20 px-2.5 py-0.5 text-[13px] font-extrabold text-alarm-ink">
            <span aria-hidden="true">🔓</span>
            Not secure
          </span>
        )}
        {/* Never truncated: a lookalike such as ravenmoor.com.login-portal.net hides its real domain at the end. */}
        <span aria-label="Address" tabIndex={-1} className="min-w-0 break-all font-mono text-[16px] text-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-royal">
          {scheme}
          <strong className="font-bold">{host}</strong>
          {rest}
        </span>
      </div>

      <Button variant="alarm" size="sm" className="shrink-0 gap-2 font-display" disabled={disabled} onClick={onReport}>
        <span aria-hidden="true">⚑</span> REPORT PHISHING
      </Button>
    </div>
  );
}
