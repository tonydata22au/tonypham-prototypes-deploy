import { describe, it, expect } from 'vitest';
import { playbackFrames, runPlayback } from '@/lib/playback';

describe('playback', () => {
  const path = ['root', 'q06', 'q06-ab-test'];
  it('builds prefixes', () => {
    const f = playbackFrames(path);
    expect(f).toHaveLength(3);
    expect(f[0]).toEqual(['root']);
    expect(f[2]).toEqual(path);
  });
  it('plays every frame with stepMs 0', async () => {
    const seen: string[][] = [];
    await runPlayback(playbackFrames(path), 0, (f) => seen.push(f), new AbortController().signal);
    expect(seen).toHaveLength(3);
  });
  it('stops when aborted', async () => {
    const ac = new AbortController();
    const seen: string[][] = [];
    await runPlayback(playbackFrames(path), 0, (f) => { seen.push(f); ac.abort(); }, ac.signal);
    expect(seen).toHaveLength(1);
  });
});
