import type { MethodDetail } from '@/content/types';
import { normalize } from './normalize';

/** The plain-language parts of a method's detail that people search by: analogy, how-to inputs and steps, metric names. */
export const deepText = (d: MethodDetail): string =>
  [...new Set(normalize([d.analogy, ...d.howToUse.inputs, ...d.howToUse.steps, ...d.keyMetrics.map((k) => k.name)].join(' ')))].join(' ');
