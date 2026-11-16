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

const VERDICT_LABELS = { safe: 'Safe', report: 'Reported', signed_in: 'Signed in' } as const;

/** Accuracy per red-flag category for the day, weakest-topic advice, and every decision with its explanation. */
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

  const tallied = report.categories.filter((c) => c.decided > 0);

  return (
    <section aria-label="Day report" className="flex flex-col gap-5">
      <p data-testid="accuracy" className="text-[18px] text-ink">
        Accuracy <strong>{report.accuracy}%</strong>
      </p>

      {report.weakestTopic && (
        <p data-testid="weakest" className="rounded-[16px] border-3 border-ink bg-alarm px-5 py-3 text-[16px] font-bold text-ink">
          {WEAKEST_TEXT[report.weakestTopic]}
        </p>
      )}

      {tallied.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-[12px] font-extrabold tracking-[0.1em] text-muted">ACCURACY BY TOPIC</h3>
          <ul className="flex flex-col gap-2">
            {tallied.map((c) => (
              <li key={c.topic} className="flex items-center justify-between gap-4 text-[16px] text-ink">
                <span>{TOPIC_LABELS[c.topic]}</span>
                <span>
                  {c.correct} of {c.decided}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {report.decisions.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-[12px] font-extrabold tracking-[0.1em] text-muted">YOUR DECISIONS</h3>
          <ul className="flex flex-col gap-2">
            {report.decisions.map((d) => (
              <li key={d.scenarioId} className="rounded-[16px] border-2 border-ink bg-white">
                <details>
                  <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-[16px] text-ink">
                    <span aria-hidden="true">{d.correct ? '✓' : '✗'}</span>
                    <span className="sr-only">{d.correct ? 'Correct:' : 'Wrong:'}</span>
                    <span className="font-bold">{d.subject}</span>
                    <span className={cn('text-muted')}>
                      {VERDICT_LABELS[d.verdict]} · {d.isPhishing ? 'it was phishing' : 'it was legitimate'}
                    </span>
                  </summary>
                  <div className="flex flex-col gap-2 border-t-2 border-ink px-4 py-3 text-[16px] text-ink">
                    <p>{d.explanation}</p>
                    {d.missedFlags.length > 0 && (
                      <>
                        <p className="font-bold">Red flags you missed</p>
                        <ul className="list-disc pl-5">
                          {d.missedFlags.map((f) => (
                            <li key={f.text}>{f.text}</li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
