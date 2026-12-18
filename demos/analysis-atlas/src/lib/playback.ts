export const STEP_MS = 300;

/** Prefixes of length 1..n. */
export const playbackFrames = (path: string[]): string[][] => path.map((_, i) => path.slice(0, i + 1));

/** Calls onFrame for each frame, waiting stepMs between them; stops at once when aborted. */
export async function runPlayback(frames: string[][], stepMs: number, onFrame: (f: string[]) => void, signal: AbortSignal): Promise<void> {
  for (let i = 0; i < frames.length; i++) {
    if (signal.aborted) return;
    onFrame(frames[i]);
    if (signal.aborted) return;
    if (stepMs > 0 && i < frames.length - 1) {
      await new Promise<void>((res) => {
        const t = setTimeout(res, stepMs);
        signal.addEventListener('abort', () => { clearTimeout(t); res(); }, { once: true });
      });
    }
  }
}
