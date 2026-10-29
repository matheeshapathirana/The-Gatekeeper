import type { PublicScenario, VerdictResult } from '@/events/types';

// Test-only builders for the email app's tests.

export function makeScenario(partial: Partial<PublicScenario> = {}): PublicScenario {
  return {
    id: 's1',
    day: 1,
    kind: 'email',
    sender: { name: 'PayFlow Security', address: 'alerts@payflow-verify.net' },
    subject: 'Unusual sign-in detected',
    body: 'Hi',
    links: [],
    attachment: null,
    ...partial,
  };
}

export function makeResult(partial: Partial<VerdictResult> = {}): VerdictResult {
  return {
    correct: true,
    scoreDelta: 0,
    breachDelta: 0,
    score: 0,
    breach: 0,
    redFlags: [],
    explanation: '',
    dayFailed: false,
    ...partial,
  };
}
