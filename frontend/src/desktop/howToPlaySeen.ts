const key = (userId: number | null) => `gatekeeper:how-to-play-seen:${userId ?? 'anon'}`;

/** Whether this player has already been shown (and closed) the How to play card on this browser. */
export function hasSeenHowToPlay(userId: number | null): boolean {
  try {
    return localStorage.getItem(key(userId)) !== null;
  } catch {
    return false;
  }
}

export function markHowToPlaySeen(userId: number | null): void {
  try {
    localStorage.setItem(key(userId), '1');
  } catch {
    // Storage blocked: the card simply shows again next time.
  }
}
