export interface Puzzle {
  // Base64 PNG of the equation grid; the browser only ever gets this, never the solution.
  imageBase64: string;
  // The hidden digit, 0-9. Stays on the server.
  solution: number;
}

export interface PuzzleProvider {
  // The puzzle, or null when the Banana API could not be asked or answered with something unusable.
  getPuzzle(): Promise<Puzzle | null>;
}

export interface BananaOptions {
  baseUrl: string;
  timeoutMs: number;
  fetch?: typeof fetch;
}

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

function isTimeout(error: unknown): boolean {
  return error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError');
}

// Returns the puzzle only if the body has the documented shape: a base64 string and a digit 0-9.
function parsePuzzle(body: unknown): Puzzle | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null;
  const { question, solution } = body as Record<string, unknown>;
  if (typeof question !== 'string' || !BASE64.test(question)) return null;
  if (typeof solution !== 'number' || !Number.isInteger(solution) || solution < 0 || solution > 9) return null;
  return { imageBase64: question, solution };
}

// The Banana API sends the answer along with the puzzle, so only the server may call it.
export function createBananaClient({ baseUrl, timeoutMs, fetch: fetchImpl = fetch }: BananaOptions): PuzzleProvider {
  // At most one retry, and only for a timeout or a 5xx answer.
  async function fetchBody(): Promise<unknown> {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetchImpl(`${baseUrl}?out=json&base64=yes`, {
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (response.ok) return await response.json();
        if (response.status < 500) return null;
      } catch (error) {
        // A body that is not JSON throws a SyntaxError, which is not worth a second try.
        if (!isTimeout(error)) return null;
      }
    }
    return null;
  }

  return {
    async getPuzzle() {
      return parsePuzzle(await fetchBody());
    },
  };
}
