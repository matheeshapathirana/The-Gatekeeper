const PARTS = /^([a-z][a-z0-9+.-]*:\/\/)([^/?#]+)(.*)$/i;

/**
 * Splits an address so the bar can bold the host, the part that tells a real site from a lookalike.
 * Works on the string as written, so nothing is lowercased, added or dropped.
 */
export function urlParts(url: string): { scheme: string; host: string; rest: string } {
  const match = PARTS.exec(url);
  if (!match) return { scheme: '', host: url, rest: '' };
  return { scheme: match[1]!, host: match[2]!, rest: match[3]! };
}
