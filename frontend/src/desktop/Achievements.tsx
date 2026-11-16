import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '@/api/client';
import { fetchAchievements, type Achievement, type AchievementsResponse } from '@/api/game';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useShare } from '@/share/useShare';
import { AppWindow } from './AppWindow';

const earnedOn = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function Row({ achievement, onShare, busy }: { achievement: Achievement; onShare: () => void; busy: boolean }) {
  const { title, description, earned, days, earnedAt } = achievement;
  return (
    <li
      data-locked={earned ? 'false' : 'true'}
      className={cn(
        'flex items-center gap-3 rounded-[14px] border-3 border-ink px-3 py-2.5',
        earned ? 'bg-sun shadow-[4px_4px_0_0_var(--ink)]' : 'bg-white/60 text-muted',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-full border-3 border-ink font-display text-lg',
          earned ? 'bg-mint text-ink' : 'bg-paper text-muted',
        )}
      >
        {earned ? '★' : '🔒'}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={cn('font-display text-[18px] leading-none', earned ? 'text-ink' : 'text-muted')}>{title}</span>
        {earned ? (
          <div className="flex flex-wrap items-center gap-1.5 text-[13px] font-bold text-ink">
            {days.map((day) => (
              <span key={day} className="rounded-full border-2 border-ink bg-white px-2 py-0.5 leading-none">
                Day {day}
              </span>
            ))}
            {earnedAt && <span className="text-muted">{earnedOn(earnedAt)}</span>}
          </div>
        ) : (
          <span className="text-[13px] font-bold">{description}</span>
        )}
      </div>
      {earned && (
        <Button size="sm" variant="neutral" aria-label={`Share ${title}`} disabled={busy} onClick={onShare}>
          Share
        </Button>
      )}
    </li>
  );
}

/** The player's six achievements: earned ones can be shared as an image card, locked ones say how to earn them. */
export function Achievements({ onClose }: { onClose: () => void }) {
  const [data, setData] = useState<AchievementsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { share, busy, dialog } = useShare();

  const load = useCallback((signal: { cancelled: boolean }) => {
    setError(null);
    fetchAchievements()
      .then((response) => {
        if (!signal.cancelled) setData(response);
      })
      .catch((e: unknown) => {
        if (signal.cancelled) return;
        setError(e instanceof ApiError ? e.message : 'Could not load your achievements.');
      });
  }, []);

  useEffect(() => {
    const signal = { cancelled: false };
    load(signal);
    return () => {
      signal.cancelled = true;
    };
  }, [load]);

  const unlocked = data?.achievements.filter((a) => a.earned).length ?? 0;

  return (
    <AppWindow title="Achievements" onClose={onClose}>
      <div aria-live="polite" className="flex flex-col gap-3">
        {data === null && error === null && <p className="text-[14px] text-muted">Loading…</p>}
        {data === null && error !== null && (
          <div className="flex flex-col items-start gap-3">
            <p className="text-[14px] text-ink">{error}</p>
            <Button size="sm" variant="neutral" onClick={() => load({ cancelled: false })}>
              Retry
            </Button>
          </div>
        )}
        {data !== null && (
          <>
            <p className="text-[14px] font-extrabold text-ink">
              {unlocked} of {data.achievements.length} unlocked
            </p>
            <ul className="flex flex-col gap-3">
              {data.achievements.map((achievement) => (
                <Row
                  key={achievement.id}
                  achievement={achievement}
                  busy={busy}
                  onShare={() =>
                    void share({
                      kind: 'achievement',
                      achievement,
                      rank: data.rank,
                      score: data.leaderboardScore,
                      displayName: data.displayName,
                    })
                  }
                />
              ))}
            </ul>
          </>
        )}
      </div>
      {dialog}
    </AppWindow>
  );
}
