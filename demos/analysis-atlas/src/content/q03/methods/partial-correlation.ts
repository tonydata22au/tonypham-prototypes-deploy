import { pearson } from '../../../lib/stats/correlation';
import { partialCorr } from '../../../lib/stats/rb3';
import type { MethodDetail } from '../../types';
import { tableChart } from '../../q02/sim';
import { tex } from '../sim';

const fin = (v: number) => (Number.isFinite(v) ? v : 0);

const detail: MethodDetail = {
  id: 'partial-correlation',
  analogy: 'Ice cream sales and sunburn rise side by side every summer. Neither causes the other: the sun drives both. A partial correlation asks the question with the sun held still. Among days with the same sunshine, do ice cream sales and sunburn still move in step? If the link vanishes, the sun was doing the work.',
  formula: {
    latex: '\\sym{rp}{r_{xy \\cdot z}} = \\dfrac{\\sym{rxy}{r_{xy}} - \\sym{rxz}{r_{xz}}\\,\\sym{ryz}{r_{yz}}}{\\sqrt{\\left(1 - r_{xz}^{2}\\right)\\left(1 - r_{yz}^{2}\\right)}}',
    symbols: {
      rp: 'The correlation of X and Y after the shared driver Z is taken out',
      rxy: 'The plain correlation of X and Y',
      rxz: 'The plain correlation of X and the shared driver Z',
      ryz: 'The plain correlation of Y and the shared driver Z',
    },
    substituted: (o) => `r_{xy \\cdot z} = \\dfrac{${tex(o.values.rxy)} - (${tex(o.values.rxz)})(${tex(o.values.ryz)})}{\\sqrt{(1 - ${tex(o.values.rxz ** 2)})(1 - ${tex(o.values.ryz ** 2)})}} = ${tex(o.values.partial)}`,
  },
  howToUse: {
    inputs: ['Two number columns you want to compare, X and Y', 'A third number column for the shared driver Z, such as month, season or store size', 'At least 20 rows with all three values filled in'],
    steps: [
      'Compute three plain correlations: X with Y, X with Z, and Y with Z.',
      'Put them in the formula. The top line removes the part of the X–Y link that runs through Z.',
      'Compare the result with the plain X–Y correlation. A big drop means Z was driving much of the link.',
      'If it still holds up, report both numbers. Add a range with the Fisher interval to show how firm it is.',
    ],
  },
  keyMetrics: [
    { name: 'Plain correlation of X and Y', range: '−1 to +1', meaning: 'The link you see if you ignore everything else. It can look strong because a third factor moves both columns.' },
    { name: 'Partial correlation', range: '−1 to +1', meaning: 'The link that is left once the shared driver is taken out. Near zero means the driver explains the link.' },
    { name: 'Drop from plain to partial', range: '−1 to +1; below 0 means taking the driver out made the link stronger', meaning: 'How much of the first link, in size, ran through the driver. A large drop is the sign that the plain number misled you.' },
  ],
  benefits: [
    'Tests the "is this just seasonality?" worry directly with a number.',
    'Needs only three plain correlations, so you can check it by hand from a report.',
    'Works for any shared driver you can measure as a number, such as price, traffic or temperature.',
    'Stops you from crediting a campaign for a lift that the calendar caused.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rough guide, the partial correlation is 0.3 or more in size', metric: 'partial', op: 'abs-gte', value: 0.3, means: 'a real link remains after the driver is taken out. Report it with its range and test it further' },
      { when: 'as a rough guide, the partial correlation is smaller than 0.3 in size', metric: 'partial', op: 'abs-lt', value: 0.3, means: 'little is left once the driver is taken out. The plain link was mostly the shared driver at work' },
    ],
    answerTheQuestion: 'If the partial correlation is close to zero while the plain one is not, the two metrics move in step mainly because something else moves both. If it stays high, the link survives that driver.',
    nextAction: 'Name the driver you took out in your report. You have only handled the drivers you measured. Hidden ones, and links that run in a loop, are still open.',
  },
  watchOutFor: [
    'It removes only the driver you give it. A second hidden driver can still fake a link.',
    'It assumes straight-line links. If sales and season follow a curve, a straight-line adjustment leaves some of it behind.',
    'Do not control for something that sits between X and Y, such as a step that X causes and that then causes Y. That wipes out a real effect.',
    'With few rows the result is shaky. A partial correlation of 0.2 from 20 rows may be pure luck.',
  ],
  fitsWhen: [
    'Two metrics rise and fall together and you suspect a third factor, such as season or store size, moves both.',
    'You want a quick check before you build a full regression.',
    'You can measure the suspected driver as a number for every row.',
  ],
  assumptions: [
    { text: 'As a rough guide, you have at least 20 rows with X, Y and Z all filled in.', check: 'min-rows' },
    { text: 'The links among the three columns are roughly straight lines, with no extreme far-out values.', check: 'no-extreme-outliers' },
    { text: 'The shared driver Z is a number column you have measured for every row.' },
  ],
  alternatives: [
    { id: 'pearson', pickWhen: 'When there is no shared driver to remove and you only want the plain link between two columns.' },
    { id: 'ols-regression', pickWhen: 'When you have several drivers to hold fixed at once, or want the size of the effect in your own units.' },
    { id: 'spearman', pickWhen: 'When the links are steady but curved and you want a rank-based score.' },
  ],
  cues: { tool: 'Python: take the residuals of X on Z and of Y on Z, then correlate them (see the snippet). The pingouin package has partial_corr, but it is not needed. Excel: use CORREL three times and put them in the formula.' },
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
n = 104                                    # two years of weeks
season = rng.normal(size=n)                # the shared driver
ads = 1.5 * season + rng.normal(size=n)    # ad spend rises in busy season
sales = 1.5 * season + rng.normal(size=n)  # sales rise in busy season; ads add nothing

def resid(v, z):                           # what is left of v after removing z
    slope, icept = np.polyfit(z, v, 1)
    return v - (icept + slope * z)

rxy = np.corrcoef(ads, sales)[0, 1]
rxz = np.corrcoef(ads, season)[0, 1]
ryz = np.corrcoef(sales, season)[0, 1]
by_formula = (rxy - rxz * ryz) / np.sqrt((1 - rxz**2) * (1 - ryz**2))
by_residuals = np.corrcoef(resid(ads, season), resid(sales, season))[0, 1]

print(f"Raw correlation of ads and sales: {rxy:.3f}")
print(f"Partial, by formula:   {by_formula:.3f}")
print(f"Partial, by residuals: {by_residuals:.3f}")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Weekly ad spend and sales correlate at 0.48 across 104 weeks. Do the ads work, or do both just peak in busy season?',
      whatTheyDid: 'They took out a season score. The partial correlation fell to about −0.16, so once the calendar was held still the ads showed no link to sales. They moved the budget to a proper test.',
    },
    {
      kind: 'typical',
      question: 'Stores with more staff have higher sales. Is it the staff, or is it that big stores have both?',
      whatTheyDid: 'They took out store floor area. The partial correlation of staff and sales stayed clearly above zero, so the link survived store size, and they kept staff in the next model.',
    },
  ],
  repos: [
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.partial_corr' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.regression.linear_model.OLS (residuals of X and Y on Z)' },
  ],
  sandbox: {
    prep: ['Put X, Y and the driver Z in three columns, one row per week or per customer.', 'Remove rows where any of the three is blank.', 'Compute the three plain correlations, for example with =CORREL in Excel.'],
    kind: 'partial-correlation', mode: 'real', headline: 'partial',
    params: [
      { key: 'drive', label: 'How strongly the shared driver moves both', min: 0, max: 2, step: 0.1, default: 1.5, meaning: 'How hard something like season pushes both X and Y at the same time.', fromData: 'The correlation of the driver column with X and with Y. The higher both are, the higher this slider.' },
      { key: 'direct', label: 'Real direct link from X to Y', min: 0, max: 1, step: 0.05, default: 0, meaning: 'How much Y moves when X moves with the driver held still. Zero means X does nothing to Y.', fromData: 'You cannot read it off the file. It is what the partial correlation estimates.' },
      { key: 'noise', label: 'Random scatter in each metric', min: 0.5, max: 3, step: 0.1, default: 1, meaning: 'How much each metric wanders on its own for reasons not in your file.', fromData: 'Look at how widely X and Y scatter among rows that have a similar driver value.' },
      { key: 'n', label: 'Rows in your file', min: 20, max: 300, step: 5, default: 104, meaning: 'How many weeks or customers have all three values.', fromData: 'The number of rows where X, Y and Z are all filled in.' },
    ],
    labels: { partial: 'Partial correlation (driver taken out)', rxy: 'Plain correlation of X and Y', rxz: 'X with the driver', ryz: 'Y with the driver', drop: 'Drop from plain to partial', n: 'Rows' },
    compute: (p, rng) => {
      const n = Math.round(p.n), x: number[] = [], y: number[] = [], z: number[] = [];
      for (let i = 0; i < n; i++) { // fixed draw order per row, so one slider does not reshuffle the rest
        const s = rng.normal(), e1 = rng.normal(), e2 = rng.normal();
        const xi = p.drive * s + p.noise * e1;
        z.push(s); x.push(xi); y.push(p.drive * s + p.direct * xi + p.noise * e2);
      }
      const rxy = fin(pearson(x, y).r), rxz = fin(pearson(x, z).r), ryz = fin(pearson(y, z).r);
      const partial = fin(partialCorr(rxy, rxz, ryz));
      return {
        values: { partial, rxy, rxz, ryz, drop: Math.abs(rxy) - Math.abs(partial), n },
        chart: tableChart(['Correlation', 'Value'], [
          ['X with Y, driver ignored', tex(rxy)], ['X with the driver', tex(rxz)], ['Y with the driver', tex(ryz)], ['X with Y, driver taken out', tex(partial)],
        ]),
      };
    },
  },
};
export default detail;
