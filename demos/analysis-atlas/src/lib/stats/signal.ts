/** |FFT| of a real signal by radix-2 Cooley–Tukey. Zero-pads to the next power of two. Bin k is at k/N cycles per sample. */
export function fftAmplitude(x: number[]): number[] {
  let n = 1;
  while (n < x.length) n *= 2;
  const re = Array.from({ length: n }, (_, i) => x[i] ?? 0), im = new Array(n).fill(0);
  for (let i = 1, j = 0; i < n; i++) { // bit-reversal order
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; }
  }
  for (let len = 2; len <= n; len *= 2) {
    const ang = (-2 * Math.PI) / len;
    for (let s = 0; s < n; s += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k), wi = Math.sin(ang * k), a = s + k, b = a + len / 2;
        const tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
      }
    }
  }
  return re.map((r, i) => Math.hypot(r, im[i]));
}
