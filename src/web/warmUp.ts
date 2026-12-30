/**
 * Getting things ready before they are needed (designer 2026-12-28: "it feels heavy every time I reveal a new
 * Unit"): small jobs done one at a time while nothing plays, so that no Reveal has to wait for a picture to
 * be unpacked or for the graphics card to see an effect for the first time. Screen only; no rule.
 */

export interface WarmUp {
  /** Adds a job; one with a name already given is not done again. `first`: before all that wait. */
  add(name: string, job: () => void | Promise<void>, first?: boolean): void;
  stop(): void;
}

/** `free`: nothing plays now. */
export function warmUp(free: () => boolean, later: (f: () => void, ms: number) => unknown = (f, ms) => setTimeout(f, ms)): WarmUp {
  const seen = new Set<string>();
  const jobs: (() => void | Promise<void>)[] = [];
  let going = false;
  let over = false;
  const next = async () => {
    if (over || !jobs.length) return void (going = false);
    if (!free()) return void later(() => void next(), 150);
    try {
      await jobs.shift()!();
    } catch (e) {
      console.warn("warm-up:", e); // it is then got ready when first needed, as before
    }
    // A breath between two jobs: a picture of the Field in between.
    later(() => void next(), 24);
  };
  return {
    add(name, job, first) {
      if (over || seen.has(name)) return;
      seen.add(name);
      if (first) jobs.unshift(job);
      else jobs.push(job);
      if (!going) {
        going = true;
        later(() => void next(), 24);
      }
    },
    stop() {
      over = true;
      jobs.length = 0;
    },
  };
}
