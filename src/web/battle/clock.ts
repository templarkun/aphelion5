/**
 * The time the Field and its effects go by, in milliseconds. The gallery's pictures and the browser check
 * set `window.__fxClock` and step it themselves, so a picture is always of the same moment. Not a rule.
 */
declare global {
  interface Window {
    __fxClock?: number | undefined;
  }
}
export const fxNow = (): number => (typeof window !== "undefined" ? window.__fxClock : undefined) ?? performance.now();
