import type { MethodDetail } from '../../types';
import { liftRules, panelRun } from '../sim';

const detail: MethodDetail = {
  id: 'panel-effects',
  analogy: 'Imagine comparing exam results with hours of study across many classrooms. Some classrooms are simply stronger from the start. If you ignore that, you may credit study time for what is really a strong classroom. Fixed effects give each classroom its own starting line, then measure what study time adds on top.',
  formula: {
    latex: '\\sym{y}{y_{it}} = \\sym{a}{\\alpha_i} + \\sym{b}{\\beta}\\, \\sym{x}{x_{it}} + \\varepsilon_{it}',
    symbols: {
      y: 'The outcome for group i at time t',
      a: 'The own baseline of group i (fixed effects set it free for every group; random effects treat it as a draw from a crowd)',
      b: 'The effect of x that you want, shared by all groups',
      x: 'The thing you think moves the outcome, for group i at time t',
    },
  },
  howToUse: {
    inputs: ['Many groups (people, stores, countries), each measured at several times', 'An outcome column and one or more explaining columns', 'A column that says which group each row belongs to'],
    steps: [
      'Arrange the data as one row per group and time.',
      'Fit the fixed-effects version and the random-effects version.',
      'Compare them with a Hausman test: if they differ, trust fixed effects.',
      'Report the shared effect with standard errors grouped by entity.',
    ],
  },
  keyMetrics: [
    { name: 'Shared effect (β)', range: 'any number', meaning: 'How much the outcome moves when x rises by one unit, once each group\'s own baseline is set aside.' },
    { name: 'Within R-squared', range: '0 to 1', meaning: 'How much of the change inside each group the model explains.' },
    { name: 'Hausman p-value', range: '0 to 1', meaning: 'A small value says the two versions disagree, so use fixed effects.' },
  ],
  benefits: [
    'Removes anything steady about each group, even things you never measured.',
    'Uses repeated measures to give a cleaner effect than one shared line.',
    'Works for people, stores, firms, regions and countries alike.',
  ],
  interpretingResults: {
    rules: liftRules(
      'giving each group its own baseline cuts the error in the effect clearly: one shared line was misled by group differences',
      'one line per group does worse here: there are too few repeats per group or no real group differences',
      'both versions land close to the same effect: group differences are not distorting it',
      'cut'),
    answerTheQuestion: 'It gives the effect of x on the outcome after setting aside what is steady about each group.',
    nextAction: 'Fit both versions and run the Hausman test. If the two disagree, report the fixed-effects number.',
  },
  fitsWhen: [
    'You need to remove anything steady about each group, even things you never measured.',
    'Repeated measures should give a cleaner effect than one shared line.',
    'Your groups are people, stores, firms, regions or countries.',
  ],
  assumptions: [
    { text: 'Keep at least 5 measurements for each group; groups with few repeats give noisy answers.', check: 'min-rows-per-group' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'Each group and period appears once, with no duplicate rows.', check: 'no-duplicates' },
    { text: 'Anything that never changes inside a group, such as its region, cannot be measured.' },
  ],
  alternatives: [
    { id: 'mixed-effects', pickWhen: 'When groups differ in slope too, or group sizes are very uneven.' },
  ],
  cues: { sql: 'SELECT *, sales - AVG(sales) OVER (PARTITION BY store_id) AS sales_within FROM store_month;' },
  watchOutFor: [
    'Fixed effects cannot measure anything that never changes inside a group, such as a store\'s region.',
    'It does not remove changes over time that hit every group, so add time effects if needed.',
    'Groups with few repeats give noisy answers.',
    'Its standard errors need grouping by entity, or the test looks too sure.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
from linearmodels import PanelOLS

rng = np.random.default_rng(42)
groups, periods = 30, 8
firm = np.repeat(np.arange(groups), periods)
year = np.tile(np.arange(periods), groups)
baseline = rng.normal(0, 3, groups)[firm]           # each firm's own starting level
x = 0.8 * baseline + rng.normal(size=groups * periods)
y = 1.5 * x + baseline + rng.normal(size=groups * periods)
data = pd.DataFrame({"y": y, "x": x}, index=pd.MultiIndex.from_arrays([firm, year], names=["firm", "year"]))

mod = PanelOLS(data["y"], data[["x"]], entity_effects=True)
res = mod.fit(cov_type="clustered", cluster_entity=True)
print("effect of x with fixed effects:", round(float(res.params["x"]), 2), "(true value is 1.5)")
`,
    packages: ['numpy', 'pandas', 'linearmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Lachowska, Mas, Saggio and Woodbury (NBER working paper)', year: 2020,
      question: 'Do some firms pay all their workers more, and does that firm pay premium stay stable over time?',
      whatTheyDid: 'The authors applied the two-way fixed effects (AKM) model, with worker and firm effects, to administrative wage records from Washington State. They also extended it to let firm effects change over time.',
      outcome: 'The abstract reports that firm effects for hourly wages are highly persistent, with an autocorrelation of 0.74 between 2002 and 2014.',
      sourceTitle: 'Do Firm Effects Drift? Evidence from Washington Administrative Data (NBER)',
      sourceUrl: 'https://www.nber.org/papers/w26653',
    },
    {
      kind: 'typical',
      question: 'Did stores that added self-checkout sell more per week?',
      whatTheyDid: 'An analyst follows 200 stores for 52 weeks and fits a fixed-effects model with one baseline per store. The shared effect is the sales change linked to self-checkout once each store\'s own level is set aside.',
    },
  ],
  repos: [
    { fullName: 'bashtage/linearmodels', role: 'implements', module: 'linearmodels.PanelOLS' },
  ],
  sandbox: {
    prep: ['Keep one row per group and period, and drop duplicates.', 'Check that every group has several measurements.', 'Name the column that identifies each group.'],
    kind: 'panel-effects', mode: 'real', headline: 'cut',
    params: [
      { key: 'groups', label: 'Number of groups', min: 5, max: 40, step: 5, default: 20,
        meaning: 'How many people, stores or places are in your data.', fromData: 'Count the distinct values in your group ID column.' },
      { key: 'periods', label: 'Measurements per group', min: 4, max: 20, step: 2, default: 8,
        meaning: 'How many times each group is measured.', fromData: 'Count the rows for each group ID, after removing duplicates.' },
      { key: 'effect', label: 'True effect of x', min: -2, max: 3, step: 0.5, default: 1.5,
        meaning: 'How much y changes in truth when x rises by one unit.', fromData: 'Take the slope of your y column against your x column, after removing group averages.' },
      { key: 'tie', label: 'How strongly a group\'s baseline moves with x', min: 0, max: 2, step: 0.25, default: 1,
        meaning: 'How strongly a group baseline moves with its own x.', fromData: 'Average your x column and your y column for each group ID, then check whether groups high in x are also high in y.' },
      { key: 'noise', label: 'How much results bounce at random', min: 0.5, max: 5, step: 0.5, default: 1,
        meaning: 'How much results wobble that groups and x do not explain.', fromData: 'In your y column, take the typical gap between each row and the average of its group ID.' },
    ],
    labels: { cut: 'Error in the effect cut by one line per group (%)', pooled: 'Effect from one shared line', fixed: 'Effect with one line per group', truth: 'True effect' },
    compute: panelRun,
  },
};
export default detail;
