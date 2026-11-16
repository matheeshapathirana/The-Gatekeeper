export interface Puzzle {
  imageBase64: string;
  solution: number;
}

export interface PuzzleProvider {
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

function parsePuzzle(body: unknown): Puzzle | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null;
  const { question, solution } = body as Record<string, unknown>;
  if (typeof question !== 'string' || !BASE64.test(question)) return null;
  if (typeof solution !== 'number' || !Number.isInteger(solution) || solution < 0 || solution > 9) return null;
  return { imageBase64: question, solution };
}

export function createBananaClient({ baseUrl, timeoutMs, fetch: fetchImpl = fetch }: BananaOptions): PuzzleProvider {
  async function fetchBody(): Promise<unknown> {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetchImpl(`${baseUrl}?out=json&base64=yes`, {
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (response.ok) return await response.json();
        if (response.status < 500) return null;
      } catch (error) {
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
