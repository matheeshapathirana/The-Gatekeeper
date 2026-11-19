/**
 * The UI is drawn with fixed pixel sizes for a large window. On smaller ones (a 1080p monitor, a laptop)
 * it looks oversized and overflows, so the whole page is shrunk with CSS `zoom` until it fits.
 * It never scales above 1, so large screens look exactly as designed.
 */
export const REFERENCE_WIDTH = 1600;
export const REFERENCE_HEIGHT = 820;
export const MIN_SCALE = 0.5;

export function computeUiScale(width: number, height: number): number {
  const fit = Math.min(width / REFERENCE_WIDTH, height / REFERENCE_HEIGHT);
  return Math.round(Math.min(1, Math.max(MIN_SCALE, fit)) * 100) / 100;
}

/** Applies the scale now and whenever the window is resized. Returns a function that undoes it. */
export function startUiScale(root: HTMLElement = document.documentElement): () => void {
  const apply = () => {
    root.style.setProperty('--ui-zoom', String(computeUiScale(window.innerWidth, window.innerHeight)));
  };
  apply();
  window.addEventListener('resize', apply);
  return () => {
    window.removeEventListener('resize', apply);
    root.style.removeProperty('--ui-zoom');
  };
}
