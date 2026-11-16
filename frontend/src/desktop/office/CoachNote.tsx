import type { Topic } from '@/api/game';
import type { Standing } from './topics';

const ADVICE: Record<Topic, { missing: string; tip: string }> = {
  sender: { missing: 'FAKE SENDERS', tip: 'Read the address, not the name!' },
  links: { missing: 'LOOKALIKE LINKS', tip: 'Hover first, click later!' },
  pressure: { missing: 'URGENT DEADLINES', tip: 'Real IT never rushes you!' },
  login_page: { missing: 'FAKE LOGIN PAGES', tip: 'Check the address bar first!' },
  attachments: { missing: 'RISKY ATTACHMENTS', tip: "Didn't expect a file? Don't open it!" },
};

export interface CoachNoteProps {
  /** The topic the player struggles with, if any. */
  focus: Topic | null;
  /** How much the coach knows when there is nothing to work on: no decisions yet, too few, or all good. */
  standing: Standing;
}

const NO_FOCUS: Record<Standing, string> = {
  new: "Coach says: welcome aboard! Play a shift and I'll tell you what to work on.",
  learning: "Coach says: keep going! A few more emails and I'll spot your weak point.",
  sharp: 'Coach says: sharp work! Nothing is slipping past you.',
};

/** A sticky note from the coach: what to work on next, from the player's weakest topic. */
export function CoachNote({ focus, standing }: CoachNoteProps) {
  const advice = focus ? ADVICE[focus] : null;

  return (
    <aside
      aria-label="Coach's note"
      className="relative mx-auto w-full max-w-[280px] rotate-3 rounded-[3px] border-3 border-ink bg-sticky px-5 pb-5 pt-6 shadow-[6px_6px_0_0_var(--ink)]"
    >
      <span
        aria-hidden="true"
        className="absolute -top-3 left-1/2 size-[22px] -translate-x-1/2 rounded-full border-2 border-ink bg-alarm shadow-[2px_2px_0_0_var(--ink)]"
      />
      <p className="font-handwriting text-[27px] leading-[1.1] text-ink">
        {advice ? (
          <>
            Coach says: you keep missing <span className="underline decoration-alarm decoration-3">{advice.missing}</span>.
          </>
        ) : (
          NO_FOCUS[standing]
        )}
      </p>
      {advice && <p className="mt-3 font-handwriting text-[23px] leading-tight text-alarm-ink">{advice.tip}</p>}
    </aside>
  );
}
