// The event catalogue from docs/05-event-driven.md §3. Every event the game bus can carry,
// with the payload it must be emitted with.

export type Verdict = 'safe' | 'report' | 'signed_in';

export type DayEndReason = 'clock' | 'all_decided' | 'breach' | 'ransomware';

/** The page behind a link, shown by the Browser app. */
export type LoginPage = {
  url: string;
  secure: boolean;
  brand: string;
  title: string;
  fields: string[];
};

/** An email as served by `/next`: the public part only, never the answer. */
export type PublicScenario = {
  id: string;
  day: number;
  kind: 'email' | 'login_page';
  sender: { name: string; address: string };
  subject: string;
  body: string;
  links: {
    id: string;
    text: string;
    href: string;
    page: LoginPage | null;
  }[];
  attachment: { name: string; sizeKb: number } | null;
};

/** The server's reply to a verdict, minus the fields the bus carries separately. */
export type VerdictResult = {
  correct: boolean;
  scoreDelta: number;
  breachDelta: number;
  score: number;
  breach: number;
  redFlags: { category: string; text: string }[];
  explanation: string;
  ransomwareIncidentId?: string;
  dayFailed: boolean;
};

/** One leaderboard row; `you` marks the viewer's own row. */
export type LeaderboardEntry = { rank: number; displayName: string; score: number; you: boolean };

export type GameEvents = {
  dayStarted: { attemptId: string; day: number; clockSeconds: number };
  emailArrived: { scenario: PublicScenario };
  emailOpened: { scenarioId: string; openedAt: number };
  senderInspected: { scenarioId: string };
  linkHovered: { url: string | null };
  /** A link with a page behind it was clicked; the Browser app shows that page. */
  linkOpened: { scenarioId: string; page: LoginPage; openedAt: number; decided: boolean };
  verdictGiven: { scenarioId: string; verdict: Verdict; seconds: number };
  verdictResolved: { scenarioId: string; result: VerdictResult };
  /** The server call failed. `retryable: false` means the buttons stay disabled. */
  verdictFailed: { scenarioId: string; message: string; retryable: boolean };
  /** The player dismissed the feedback card for this email. */
  feedbackClosed: { scenarioId: string };
  breachChanged: { breach: number };
  /** The attachment chip was clicked; the attachment opener asks the server what is inside. */
  attachmentOpened: { scenarioId: string };
  /** A harmless attachment was opened; the chip shows its preview. */
  attachmentPreviewed: { scenarioId: string; preview: string };
  /** Opening the attachment failed; the chip shows the message. */
  attachmentFailed: { scenarioId: string; message: string };
  ransomwareTriggered: { incidentId: string };
  /** `contained` means the Banana service was unavailable: no penalty, the day goes on. */
  ransomwareResolved: { incidentId: string; solved: boolean; contained?: boolean };
  dayEnded: { reason: DayEndReason };
  leaderboardUpdated: { entries: LeaderboardEntry[] };
};
