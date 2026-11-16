import type { ReactNode } from 'react';

// The "THINK BEFORE YOU CLICK!" phishing fish poster taped to the wall.
export function PhishingPoster({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`relative w-[280px] select-none -rotate-4 rounded-[6px] border-3 border-ink bg-alarm p-5 shadow-[6px_6px_0px_0px_#1b1b2f] ${
        className ?? ''
      }`}
    >
      {/* Tape on top */}
      <div className="absolute -top-[12px] left-1/2 h-[22px] w-[80px] -translate-x-1/2 rotate-6 rounded-[2px] bg-white/70 shadow-sm" />

      {/* Poster text */}
      <h2 className="font-display text-[40px] leading-[0.95] text-paper">
        THINK
        <br />
        BEFORE
        <br />
        YOU CLICK!
      </h2>

      {/* Fish illustration */}
      <div className="relative my-4 flex h-[120px] w-full items-center justify-center">
        <svg
          viewBox="0 0 240 120"
          className="h-[120px] w-[240px] overflow-visible"
          stroke="#1b1b2f"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Hook */}
          <path d="M 109 11 A 17 17 0 1 0 136 23" fill="none" />
          {/* Body */}
          <ellipse cx="103" cy="78" rx="64" ry="35" fill="#ffd23f" />
          {/* Tail */}
          <polygon points="158,75 198,47 201,94" fill="#ffd23f" />
          {/* Eye */}
          <circle cx="70" cy="75" r="8" fill="#1b1b2f" stroke="none" />
        </svg>
      </div>

      <p className="font-body text-[17px] font-extrabold text-paper">
        Phishing season is OPEN.
      </p>
    </div>
  );
}

// In-Tray stacked papers on desk.
export function InTray({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`relative h-[50px] w-[200px] select-none ${className ?? ''}`}
    >
      {/* Paper 1 (bottom) */}
      <div className="absolute inset-0 -rotate-3 rounded-[4px] border-3 border-ink bg-paper" />
      {/* Paper 2 (top) */}
      <div className="absolute inset-0 flex rotate-2 items-center justify-center rounded-[4px] border-3 border-ink bg-white shadow-sm">
        <span className="font-display text-[14px] text-muted">IN TRAY</span>
      </div>
    </div>
  );
}

// Yellow pinned sticky note.
export function StickyNote({
  children,
  author = '— Sam, IT desk',
  className,
}: {
  children: ReactNode;
  author?: string;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`relative w-[240px] xl:w-[250px] select-none rotate-5 rounded-[2px] border-3 border-ink bg-sticky p-5 shadow-[5px_5px_0px_0px_#1b1b2f] ${
        className ?? ''
      }`}
    >
      {/* Pushpin */}
      <div className="absolute -top-[12px] left-1/2 flex -translate-x-1/2 items-center justify-center">
        <div className="relative size-[22px] rounded-full border-2 border-ink bg-alarm shadow-[2px_2px_0px_0px_#1b1b2f]">
          <div className="absolute left-[3px] top-[3px] size-[5px] rounded-full bg-white" />
        </div>
      </div>

      <div className="pt-2 font-handwriting text-[29px] font-bold leading-[1.1] text-ink">
        {children}
      </div>

      {author && (
        <div className="mt-3 text-right font-handwriting text-[23px] font-bold text-muted">
          {author}
        </div>
      )}
    </div>
  );
}

// Desk coffee mug: "#1 OFFICER".
export function DeskMug({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`relative h-[110px] w-[130px] select-none ${className ?? ''}`}
    >
      {/* Cup body */}
      <div className="relative z-10 flex h-[106px] w-[88px] flex-col items-center justify-center rounded-[14px] border-3 border-ink bg-paper">
        <span className="font-display text-[17px] leading-none text-royal">#1</span>
        <span className="font-display text-[15px] leading-tight text-royal">OFFICER</span>
      </div>
      {/* Handle */}
      <div className="absolute right-[16px] top-[26px] z-0 h-[52px] w-[42px] rounded-r-[26px] border-3 border-ink bg-transparent" />
    </div>
  );
}

// Keyboard resting on desk surface.
export function DeskKeyboard({ className }: { className?: string }) {
  const row1 = 14;
  const row2 = 14;
  const row3 = 14;

  return (
    <div
      aria-hidden="true"
      className={`flex h-[68px] w-[360px] lg:w-[380px] select-none flex-col justify-between rounded-[12px] border-3 border-ink bg-[#e4e4ee] p-2 shadow-[0px_6px_0px_0px_#1b1b2f] ${
        className ?? ''
      }`}
    >
      {[row1, row2, row3].map((count, rowIndex) => (
        <div key={rowIndex} className="flex justify-between gap-[3px]">
          {Array.from({ length: count }).map((_, keyIndex) => (
            <div
              key={keyIndex}
              className="h-[13px] flex-1 rounded-[3px] border-[1.5px] border-ink bg-white"
            />
          ))}
        </div>
      ))}
    </div>
  );
}

// Monitor stand (neck + base) supporting the terminal window.
export function MonitorStand({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`flex select-none flex-col items-center ${className ?? ''}`}
    >
      {/* Neck */}
      <div className="h-[32px] w-[80px] border-3 border-ink bg-[#8a8aa3]" />
      {/* Base */}
      <div className="h-[18px] w-[200px] rounded-[9px] border-3 border-ink bg-[#8a8aa3]" />
    </div>
  );
}

// Floating Envelope with "NEW!" ping badge (used on Keycode screen).
export function FloatingEnvelope({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute -rotate-12 select-none ${className ?? ''}`}
    >
      <div className="relative h-[95px] w-[145px] rounded-[6px] border-3 border-ink bg-white shadow-[6px_6px_0px_0px_#1b1b2f]">
        {/* Envelope back flap lines */}
        <svg viewBox="0 0 145 95" className="absolute inset-0 size-full">
          <path
            d="M 0 0 L 72.5 54 L 145 0"
            fill="none"
            stroke="#1b1b2f"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M 0 95 L 52 42"
            fill="none"
            stroke="#1b1b2f"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M 145 95 L 93 42"
            fill="none"
            stroke="#1b1b2f"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>

        {/* "NEW!" notification ping badge */}
        <div className="absolute -right-3 -top-3 rotate-12 rounded-full border-[2.5px] border-ink bg-alarm px-2.5 py-0.5 shadow-[2px_2px_0px_0px_#1b1b2f]">
          <span className="font-display text-[15px] leading-none text-paper">NEW!</span>
        </div>
      </div>
    </div>
  );
}
