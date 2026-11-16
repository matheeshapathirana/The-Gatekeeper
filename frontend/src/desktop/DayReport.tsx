import { useEffect, useState } from 'react';
import { fetchReport, type DayReport as Report, type Topic } from '@/api/game';
import { cn } from '@/lib/utils';

export const TOPIC_LABELS: Record<Topic, string> = {
  sender: 'Senders',
  links: 'Links',
  login_page: 'Login pages',
  attachments: 'Attachments',
  pressure: 'Pressure tactics',
};

export const WEAKEST_TEXT: Record<Topic, string> = {
  sender: 'You keep trusting senders you should have questioned.',
  links: 'You keep missing lookalike links.',
  login_page: 'You keep missing fake login pages.',
  attachments: 'You keep trusting risky attachments.',
  pressure: 'You keep giving in to pressure.',
};

const VERDICT_PILLS = {
  safe: { word: 'SAFE', pill: 'bg-mint' },
  report: { word: 'REPORTED', pill: 'bg-alarm' },
  signed_in: { word: 'LOGGED IN', pill: 'bg-[#00b8a9]' },
} as const;

const TOPICS = Object.keys(TOPIC_LABELS) as Topic[];

const signed = (points: number) => `${points < 0 ? '−' : '+'}${Math.abs(points)}`;

function Mark({ ok }: { ok: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-ink font-display text-[15px] leading-none text-ink',
        ok ? 'bg-mint' : 'bg-alarm',
      )}
    >
      {ok ? '✓' : '✗'}
    </span>
  );
}

/** Every decision of the day with its points, accuracy per red-flag topic, and advice on the weakest topic. */
export function DayReport({ attemptId }: { attemptId: string }) {
  const [report, setReport] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    setReport(null);
    setFailed(false);
    void (async () => {
      try {
        const r = await fetchReport(attemptId);
        if (live) setReport(r);
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [attemptId]);

  if (failed) {
    return (
      <p role="alert" className="text-[16px] font-bold text-alarm-ink">
        Couldn't load the full report
      </p>
    );
  }
  if (!report) {
    return (
      <p role="status" className="text-[16px] text-muted">
        Loading your report…
      </p>
    );
  }

  const tally = new Map(report.categories.map((c) => [c.topic, c]));

  return (
    <section aria-label="Day report" className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="font-display text-[20px] leading-tight text-ink">YOUR DECISIONS</h3>
        <ul>
          {report.decisions.map((d) => {
            const pill = VERDICT_PILLS[d.verdict];
            // A wrong call shows what it missed: the red flags if the server named any, otherwise why.
            const lines = d.missedFlags.length > 0 ? d.missedFlags.map((f) => f.text) : [d.explanation];
            return (
              <li
                key={d.scenarioId}
                className={cn('flex flex-col gap-1.5 border-b-2 border-letter-edge py-1.5 pl-2.5 pr-3', !d.correct && 'bg-[#fff0f0]')}
              >
                <div className="flex items-center gap-3">
                  <Mark ok={d.correct} />
                  <span className="sr-only">{d.correct ? 'Correct:' : 'Wrong:'}</span>
                  <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-display text-[15px] text-ink">{d.sender}</span>
                    <span className="text-[14px] font-bold text-muted">{d.subject}</span>
                  </span>
                  <span className={cn('shrink-0 rounded-full border-2 border-ink px-2.5 py-0.5 font-display text-[11px] leading-tight text-ink', pill.pill)}>
                    {pill.word}
                  </span>
                  <span
                    className={cn(
                      'w-16 shrink-0 text-right font-mono text-[14px] font-bold',
                      d.scoreDelta < 0 ? 'text-[#c0392b]' : 'text-ink',
                    )}
                  >
                    {signed(d.scoreDelta)}
                  </span>
                </div>
                {!d.correct && (
                  <div className="flex items-start gap-2 pl-10">
                    <span className="mt-0.5 shrink-0 rounded-full border-2 border-ink bg-orange px-2.5 py-0.5 font-display text-[10px] leading-tight text-ink">
                      MISSED
                    </span>
                    <div className="flex flex-col text-[13px] font-bold text-[#7f1d1d]">
                      {lines.map((line) => (
                        <p key={line}>{line}</p>
                      ))}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex w-full shrink-0 flex-col gap-4 lg:w-[360px]">
        <h3 className="font-display text-[20px] leading-tight text-ink">ACCURACY BY RED FLAG</h3>
        <ul className="flex flex-col gap-3">
          {TOPICS.map((topic) => {
            const t = tally.get(topic);
            const seen = t !== undefined && t.decided > 0;
            const percent = seen ? Math.round((t.correct / t.decided) * 100) : 0;
            const weakest = report.weakestTopic === topic;
            return (
              <li key={topic} className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className={cn('flex items-center gap-1.5 text-[14px] font-extrabold', seen ? 'text-ink' : 'text-[#8a8aa3]')}>
                    {TOPIC_LABELS[topic]}
                    {weakest && (
                      <span className="rounded-full border-2 border-ink bg-alarm px-2.5 py-0.5 font-display text-[10px] leading-tight text-paper">
                        WEAKEST
                      </span>
                    )}
                  </span>
                  <span className={cn('font-mono text-[13px] font-bold', seen ? 'text-ink' : 'text-[#8a8aa3]')}>
                    {seen ? `${percent}%` : 'not seen today'}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={TOPIC_LABELS[topic]}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={seen ? percent : undefined}
                  className="h-3.5 overflow-hidden rounded-full border-2 border-ink bg-[#eeeef4]"
                >
                  <span className={cn('block h-full', weakest ? 'bg-alarm' : 'bg-mint')} style={{ width: `${percent}%` }} />
                </div>
              </li>
            );
          })}
        </ul>

        {report.weakestTopic && (
          <div className="rotate-[1.5deg] rounded-[4px] border-[2.5px] border-ink bg-sticky px-[18px] py-2.5 font-handwriting font-bold shadow-[4px_4px_0_0_var(--ink)]">
            <p className="text-[24px] leading-tight text-alarm">Weakest topic: {TOPIC_LABELS[report.weakestTopic]}</p>
            <p data-testid="weakest" className="text-[19px] leading-tight text-ink">
              {WEAKEST_TEXT[report.weakestTopic]}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
