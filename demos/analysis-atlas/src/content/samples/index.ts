// Sample data (made up). Each file is a module, so it ships inside the bundle and needs no network request.
const LOADERS: Record<string, () => Promise<{ default: string }>> = {
  'survey-sample.csv': () => import('./survey-sample'),
  'churn-sample.csv': () => import('./churn-sample'),
  'sales-drop-sample.csv': () => import('./sales-drop-sample'),
  'pricing-sample.csv': () => import('./pricing-sample'),
  'ab-test-sample.csv': () => import('./ab-test-sample'),
  'demand-sample.csv': () => import('./demand-sample'),
  'segments-sample.csv': () => import('./segments-sample'),
  'campaigns-sample.csv': () => import('./campaigns-sample'),
};
export const SAMPLE_FILES: string[] = Object.keys(LOADERS);
export const loadSample = (file: string): Promise<string> =>
  Object.hasOwn(LOADERS, file) ? LOADERS[file]().then((m) => m.default) : Promise.reject(new Error(`unknown sample file: ${file}`));
