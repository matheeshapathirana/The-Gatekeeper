import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { fetchLeaderboard, fetchProgress, type Leaderboard, type Progress } from '@/api/game';
import { DeskMug } from '@/components/office/OfficeProps';
import { Button } from '@/components/ui/button';
import { formatClock } from './formatClock';
import { CoachNote } from './office/CoachNote';
import { LeaderboardBoard } from './office/LeaderboardBoard';
import { PerformanceReview } from './office/PerformanceReview';
import { ShiftCalendar } from './office/ShiftCalendar';
import { coachStanding } from './office/topics';
import { HowToPlay } from './HowToPlay';
import { hasSeenHowToPlay, markHowToPlaySeen } from './howToPlaySeen';
import { Achievements } from './Achievements';
import { Rulebook } from './Rulebook';

export const DAY_TOPICS = ['Obvious scams', 'Lookalike links', 'Fake login pages', 'Attachments', 'Everything mixed'];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('') || '?';

export interface DayStartScreenProps {
  playerId: number | null;
  starting: boolean;
  error: string | null;
  onStart: (day: number) => void;
  /** The signed-in player's display name, for the staff chip. */
  playerName?: string;
  /** Logs the player out; the CLOCK OUT button only shows when this is given. */
  onClockOut?: () => void;
}

/** A side-panel app (Rulebook, Achievements) shown over the office; Esc or a click outside closes it. */
function PanelOverlay({ label, onClose, children }: { label: string; onClose(): void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement;
    panel.current?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/60 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div ref={panel} className="flex max-h-[calc(var(--app-h)-2rem)] w-full max-w-[640px] flex-col">
        {children}
      </div>
    </div>
  );
}

/**
 * The office: the week's shifts, how the player is doing per red flag, the coach's advice and the
 * leaderboard. Picking a day (or START) begins that shift.
 */
export function DayStartScreen({ playerId, starting, error, onStart, playerName, onClockOut }: DayStartScreenProps) {
  const headingId = useId();
  // Null until the reply arrives; days, lengths and best scores all come from the server.
  const [progress, setProgress] = useState<Progress | null>(null);
  const [progressFailed, setProgressFailed] = useState(false);
  const [board, setBoard] = useState<Leaderboard | null>(null);
  const [boardFailed, setBoardFailed] = useState(false);
  const [rulebookOpen, setRulebookOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [howToOpen, setHowToOpen] = useState(false);
  const startButton = useRef<HTMLButtonElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const closeRulebook = useCallback(() => setRulebookOpen(false), []);
  const closeAchievements = useCallback(() => setAchievementsOpen(false), []);
  const closeHowTo = () => {
    markHowToPlaySeen(playerId);
    setHowToOpen(false);
  };

  useEffect(() => {
    let live = true;
    fetchProgress().then(
      (reply) => {
        if (!live) return;
        setProgress(reply);
        // A player who has never decided an email gets the how-to-play card once.
        if (reply.topics.every((topic) => topic.decided === 0) && !hasSeenHowToPlay(playerId)) setHowToOpen(true);
      },
      () => live && setProgressFailed(true),
    );
    fetchLeaderboard().then(
      (reply) => live && setBoard(reply),
      () => live && setBoardFailed(true),
    );
    return () => {
      live = false;
    };
    // Fetched once per mount: playerId does not change while the screen is up.
  }, []);

  // Modal: when the office closes, focus goes back to where it was before it opened.
  useEffect(() => {
    const previous = document.activeElement;
    // The office scrolls on its own; the desk page behind it must not show scrollbars of its own.
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = overflow;
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  // Nothing starts before the progress is known, so an early Enter cannot start the wrong day.
  // If it never arrives, Day 1 (always open) is still playable.
  const loading = progress === null && !progressFailed;
  const busy = starting || loading;
  const unlockedDay = progress?.unlockedDay ?? 1;
  const days = progress?.days ?? DAY_TOPICS.map((_, index) => ({ day: index + 1, passed: false, bestScore: 0 }));
  const next = days[unlockedDay - 1]!;
  const nextRule = progress?.days[unlockedDay - 1];
  const cleared = days.filter((day) => day.passed).length;
  const topics = progress?.topics ?? [];
  const focus = progress?.weakestTopic ?? null;

  // Focus sits on START whenever it can be pressed. While it is disabled (loading, starting) focus waits
  // on the office itself rather than falling out of the dialog, and comes back to START afterwards.
  // Focus the player moved elsewhere inside the office is left alone.
  useEffect(() => {
    const office = screen.current;
    if (!office) return;
    const active = document.activeElement;
    const stranded =
      active === office ||
      !office.contains(active) ||
      (active instanceof HTMLButtonElement && active.disabled);
    if (!stranded) return;
    const start = startButton.current;
    if (start && !start.disabled) start.focus();
    else office.focus();
  }, [busy]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
      ref={screen}
      tabIndex={-1}
      className="fixed inset-0 z-50 overflow-y-auto bg-wall outline-none"
      style={{
        backgroundImage:
          'repeating-linear-gradient(to right, var(--wall-stripe) 0px, var(--wall-stripe) 60px, transparent 60px, transparent 130px)',
      }}
    >
      <div inert={rulebookOpen || achievementsOpen || howToOpen} className="relative flex min-h-full flex-col">
        {/* The desk the clipboard and mug stand on. */}
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[150px] border-t-3 border-ink bg-desk" />

        <header className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-4 pt-6 sm:px-10 sm:pt-8">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex size-11 items-center justify-center rounded-[12px] border-3 border-ink bg-sun font-display text-[26px] leading-none text-ink shadow-[4px_4px_0_0_var(--ink)] sm:size-[52px] sm:text-[30px]"
            >
              G
            </span>
            <span className="font-display text-[24px] leading-none text-ink sm:text-[34px]">THE GATEKEEPER</span>
          </div>

          <div className="flex items-center gap-3">
            {playerName && (
              <div className="flex items-center gap-3 rounded-full border-3 border-ink bg-paper py-1.5 pl-1.5 pr-5 shadow-mark">
                <span
                  aria-hidden="true"
                  className="flex size-10 items-center justify-center rounded-full border-3 border-ink bg-sun font-display text-[16px] text-ink"
                >
                  {initials(playerName)}
                </span>
                <span className="flex flex-col leading-tight">
                  <span className="max-w-[12rem] truncate text-[16px] font-extrabold text-ink">{playerName}</span>
                  <span className="text-[12px] font-bold text-muted">
                    Cyber-safety Officer · {cleared === 0 ? 'Trainee' : `Lvl ${cleared}`}
                  </span>
                </span>
              </div>
            )}
            {onClockOut && (
              <Button size="sm" variant="neutral" disabled={starting} onClick={onClockOut}>
                Clock out
              </Button>
            )}
          </div>
        </header>

        <div className="relative z-10 mx-auto grid w-full max-w-[1360px] flex-1 gap-8 px-4 pb-10 pt-8 sm:px-10 xl:grid-cols-[minmax(0,1fr)_minmax(340px,400px)] xl:gap-10">
          <div className="flex min-w-0 flex-col gap-7">
            <ShiftCalendar
              headingId={headingId}
              topics={DAY_TOPICS}
              days={days}
              cleared={cleared}
              unlockedDay={unlockedDay}
              disabled={busy}
              onPick={onStart}
            />

            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-stretch">
                <Button
                  ref={startButton}
                  variant="mint"
                  disabled={busy}
                  onClick={() => onStart(next.day)}
                  className="h-auto min-h-16 flex-wrap gap-x-4 gap-y-1 py-3 sm:w-auto sm:flex-1 sm:text-[32px]"
                >
                  {loading ? 'Start' : next.passed ? `Replay day ${next.day}` : `Start day ${next.day}`}
                  {/* A real space, so the accessible name reads "Start day 3 3:30 shift", not "33:30". */}{' '}
                  <span className="font-body text-[15px] font-extrabold normal-case">
                    {loading
                      ? 'Loading your week…'
                      : nextRule && `${formatClock(nextRule.clockSeconds)} shift · ${nextRule.emailCount} emails`}
                  </span>
                </Button>
                {/* Their own group, so the row wraps below START instead of running into the leaderboard. */}
                <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap">
                  <Button variant="neutral" onClick={() => setRulebookOpen(true)} className="sm:w-auto sm:px-8">
                    Rulebook
                  </Button>
                  <Button variant="neutral" onClick={() => setAchievementsOpen(true)} className="sm:w-auto sm:px-8">
                    Achievements
                  </Button>
                  <Button variant="neutral" onClick={() => setHowToOpen(true)} className="sm:w-auto sm:px-8">
                    How to play
                  </Button>
                </div>
              </div>

              {progressFailed && <p className="text-[15px] font-bold text-alarm-ink">Couldn't load your progress</p>}
              {starting && (
                <p role="status" className="text-[16px] font-bold text-ink">
                  Opening the inbox…
                </p>
              )}
              {error && (
                <p role="alert" className="text-[16px] font-bold text-alarm-ink">
                  {error}
                </p>
              )}
            </div>

            <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_260px]">
              <PerformanceReview topics={topics} focus={focus} />
              <div className="pt-6">
                <CoachNote focus={focus} standing={coachStanding(topics)} />
              </div>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-8">
            <LeaderboardBoard board={board} failed={boardFailed} />
            <DeskMug className="ml-auto mr-6 mt-auto hidden xl:block" />
          </div>
        </div>
      </div>

      {rulebookOpen && (
        <PanelOverlay label="Rulebook" onClose={closeRulebook}>
          <Rulebook onClose={closeRulebook} />
        </PanelOverlay>
      )}
      {achievementsOpen && (
        <PanelOverlay label="Achievements" onClose={closeAchievements}>
          <Achievements onClose={closeAchievements} />
        </PanelOverlay>
      )}
      {howToOpen && <HowToPlay onClose={closeHowTo} />}
    </div>
  );
}
