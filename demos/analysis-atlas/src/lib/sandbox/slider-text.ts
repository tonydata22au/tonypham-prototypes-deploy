import type { SandboxSpec, SliderSpec } from '@/content/types';

/** A slider's plain-language text: the technique's own override first, then the shared slider's. */
export const sliderText = (spec: SandboxSpec, s: SliderSpec): { meaning?: string; fromData?: string } => {
  const h = spec.sliderHelp?.[s.key];
  return { meaning: h?.meaning ?? s.meaning, fromData: h?.fromData ?? s.fromData };
};
