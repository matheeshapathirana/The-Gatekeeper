import { useEffect, useId, useRef, useState } from "react";
import { fetchProgress, type Progress } from "@/api/game";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DayDialog } from "./DayDialog";
import { TOPIC_LABELS, WEAKEST_TEXT } from "./DayReport";
import { HowToPlay } from "./HowToPlay";
import { hasSeenHowToPlay, markHowToPlaySeen } from "./howToPlaySeen";

export const DAY_TOPICS = [
  "Obvious scams",
  "Lookalike links",
  "Fake login pages",
  "Attachments",
  "Everything mixed",
];

export interface DayStartScreenProps {
  playerId: number | null;
  starting: boolean;
  error: string | null;
  onStart: (day: number) => void;
}

/** The office: the week's five days, open up to the player's progress. Picking one starts it. */
export function DayStartScreen({
  playerId,
  starting,
  error,
  onStart,
}: DayStartScreenProps) {
  const headingId = useId();
  // Day 1 is always open, so the screen is usable before (or without) the progress reply.
  const [unlockedDay, setUnlockedDay] = useState(1);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [progressFailed, setProgressFailed] = useState(false);
  const [howToOpen, setHowToOpen] = useState(false);
  const firstDay = useRef<HTMLButtonElement>(null);

  const closeHowTo = () => {
    markHowToPlaySeen(playerId);
    setHowToOpen(false);
  };

  useEffect(() => {
    let live = true;
    fetchProgress().then(
      (reply) => {
        if (!live) return;
        setUnlockedDay(reply.unlockedDay);
        setProgress(reply);
        if (
          reply.topics.every((t) => t.decided === 0) &&
          !hasSeenHowToPlay(playerId)
        )
          setHowToOpen(true);
      },
      () => {
        if (live) setProgressFailed(true);
      },
    );
    return () => {
      live = false;
    };
    // Fetched once per mount: playerId does not change while the screen is up.
  }, []);

  useEffect(() => {
    firstDay.current?.focus();
  }, []);

  return (
    <>
      <DayDialog
        labelledBy={headingId}
        className="max-w-[960px]"
        inert={howToOpen}
      >
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id={headingId}
              className="font-display text-[44px] leading-none text-ink sm:text-[56px]"
            >
              YOUR WEEK
            </h2>
            <Button
              type="button"
              variant="neutral"
              size="sm"
              onClick={() => setHowToOpen(true)}
            >
              How to play
            </Button>
          </div>
          <p className="text-[18px] text-muted">
            Spot the phishing emails before Ravenmoor gets breached.
          </p>
        </div>

        {progressFailed && (
          <p className="text-[15px] font-bold text-alarm-ink">
            Couldn't load your progress
          </p>
        )}

        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {DAY_TOPICS.map((topic, index) => {
            const day = index + 1;
            const locked = day > unlockedDay;
            const next = day === unlockedDay;
            const status = locked ? "LOCKED" : next ? "UP NEXT" : "PLAY AGAIN";
            const best = progress?.days.find((d) => d.day === day);
            return (
              <li key={day}>
                <button
                  ref={day === 1 ? firstDay : undefined}
                  type="button"
                  aria-label={`Day ${day}, ${topic}, ${status.toLowerCase()}`}
                  disabled={locked || starting}
                  onClick={() => onStart(day)}
                  className={cn(
                    "flex h-full min-h-[180px] w-full flex-col items-start gap-1.5 rounded-[18px] border-3 p-4 text-left transition-[translate,box-shadow] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal focus-visible:ring-offset-2",
                    locked
                      ? "border-muted/40 bg-letter-edge/50 text-muted"
                      : "border-ink text-ink shadow-shadow hover:translate-x-[5px] hover:translate-y-[5px] hover:shadow-none",
                    !locked && (next ? "bg-sun" : "bg-white"),
                    starting && !locked && "opacity-60",
                  )}
                >
                  <span className="font-display text-[28px] leading-none uppercase">
                    Day {day}
                  </span>
                  <span className="text-[16px] font-bold">{topic}</span>
                  {best?.passed && (
                    <span className="text-[14px] text-muted">
                      Best {best.bestScore.toLocaleString("en-US")}
                    </span>
                  )}
                  <span
                    className={cn(
                      "mt-auto whitespace-nowrap rounded-full px-3 py-1 text-[12px] font-extrabold tracking-[0.08em]",
                      locked && "bg-letter-edge text-muted",
                      next && !locked && "bg-royal text-white",
                      !next && !locked && "bg-mint text-ink",
                    )}
                  >
                    {status}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {progress && <ProgressPanel progress={progress} />}

        {starting && (
          <p className="text-[16px] font-bold text-muted">Opening the inbox…</p>
        )}
        {error && (
          <p role="alert" className="text-[16px] font-bold text-alarm-ink">
            {error}
          </p>
        )}
      </DayDialog>
      {howToOpen && <HowToPlay onClose={closeHowTo} />}
    </>
  );
}

/** How the player is doing across all their play: their score, accuracy per topic and the weakest one. */
function ProgressPanel({ progress }: { progress: Progress }) {
  const played = progress.topics.filter((t) => t.decided > 0);
  if (played.length === 0) return null;

  return (
    <section aria-label="Your progress" className="flex flex-col gap-3">
      <h3 className="text-[12px] font-extrabold tracking-[0.1em] text-muted">
        YOUR PROGRESS
      </h3>
      <p className="text-[16px] text-ink">
        Leaderboard score{" "}
        <strong data-testid="leaderboard-score">
          {progress.leaderboardScore.toLocaleString("en-US")}
        </strong>
      </p>
      {progress.weakestTopic && (
        <p
          data-testid="weakest"
          className="w-fit rounded-[16px] border-3 border-ink bg-alarm px-5 py-3 text-[16px] font-bold text-ink"
        >
          {WEAKEST_TEXT[progress.weakestTopic]}
        </p>
      )}
      <ul className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
        {played.map((t) => (
          <li
            key={t.topic}
            className="flex justify-between gap-4 text-[16px] text-ink"
          >
            <span>{TOPIC_LABELS[t.topic]}</span>
            <span>
              {t.correct} of {t.decided} right
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
