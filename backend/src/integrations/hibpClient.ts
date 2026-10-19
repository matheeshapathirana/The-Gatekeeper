import { createHash } from 'node:crypto';

export interface BreachChecker {
  // How many times the password appears in known breaches; null when HIBP could not be asked.
  timesSeen(password: string): Promise<number | null>;
}

export interface HibpOptions {
  baseUrl: string;
  timeoutMs: number;
  fetch?: typeof fetch;
}

const RANGE_LINE = /^([0-9A-F]{35}):(\d+)$/;

function isTimeout(error: unknown): boolean {
  return error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError');
}

// Pwned Passwords k-anonymity: only the first five characters of the SHA-1 leave this server.
export function createHibpClient({ baseUrl, timeoutMs, fetch: fetchImpl = fetch }: HibpOptions): BreachChecker {
  // At most one retry, and only for a timeout or a 5xx answer.
  async function fetchRange(prefix: string): Promise<string | null> {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetchImpl(`${baseUrl}/range/${prefix}`, {
          headers: { 'Add-Padding': 'true', 'User-Agent': 'The-Gatekeeper-SFE-Assignment' },
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (response.ok) return await response.text();
        if (response.status < 500) return null;
      } catch (error) {
        if (!isTimeout(error)) return null;
      }
    }
    return null;
  }

  return {
    async timesSeen(password) {
      const sha1 = createHash('sha1').update(password).digest('hex').toUpperCase();
      const prefix = sha1.slice(0, 5);
      const suffix = sha1.slice(5);

      const body = await fetchRange(prefix);
      if (body === null) return null;

      const lines = body.split(/\r?\n/).filter((line) => line.trim() !== '');
      if (lines.length === 0) return null;

      let seen = 0;
      for (const line of lines) {
        const match = RANGE_LINE.exec(line.trim());
        if (!match) return null;
        if (match[1] === suffix) seen = Number(match[2]);
      }
      return seen;
    },
  };
}
