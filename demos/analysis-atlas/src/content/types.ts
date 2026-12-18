export type QuestionId = 'q01'|'q02'|'q03'|'q04'|'q05'|'q06'|'q07'|'q08'|'q09'|'q10'|'q11'|'q12';
export type ProbeKind = 'bell'|'lopsided'|'extremes'|'no-extremes'|'straight'|'curved'|'two-groups'|'many-groups'
  |'paired'|'separate'|'trend'|'seasonal'|'flat'|'many-zeros'|'clumped'|'scattered'|'before-after-control'|'before-after-only';
export interface TreeNode { id: string; kind: 'question'|'decision'|'answer'; label: string; detail?: string;
  probe?: ProbeKind; children: string[] }            // child = node id, or `m:<methodId>` for a method leaf
export type ColumnType = 'number'|'count'|'yes-no'|'category'|'ordered-scale'|'date'|'time-to-event'|'text'|'network'|'location';
export type DataShape = 'one-column'|'two-groups'|'many-groups'|'paired'|'table'|'series'|'journeys'|'documents'|'network'|'map';
// Plain words for the slugs above; the UI shows these, never the slug.
export const COLUMN_LABEL: Record<ColumnType, string> = { number: 'a number', count: 'a count', 'yes-no': 'a yes/no answer', category: 'a category',
  'ordered-scale': 'a 1-to-5 style scale', date: 'a date', 'time-to-event': 'time until an event', text: 'free text', network: 'links between things', location: 'a place' };
export const SHAPE_LABEL: Record<DataShape, string> = { 'one-column': 'one column', 'two-groups': 'two groups', 'many-groups': 'three or more groups',
  paired: 'paired measurements', table: 'a table of columns', series: 'a series over time', journeys: 'step-by-step journeys', documents: 'documents',
  network: 'a network', map: 'places on a map' };
export type Tier = 'baseline'|'classical'|'advanced';
export type CheckId = 'roughly-normal'|'no-extreme-outliers'|'min-rows'|'min-rows-per-group'|'interval-scale'|'few-missing'|'not-many-zeros'|'no-duplicates';
export interface MethodTags { objective: string; outcome: ColumnType[]; inputs: ColumnType[]; shape: DataShape; minRows: number; tier: Tier; checks: CheckId[] }
export interface Assumption { text: string; check?: CheckId }
export interface FixedConstant { key: string; value: string; kind: 'math'|'convention'; promise: string; whatItIs: string;
  appliesWhen: string[]; example: string; takeaway: string; sourceUrl: string }
export interface Alternative { id: string; pickWhen: string }
// New fields are optional so the 240 files can migrate in batches; check:content makes them required.
export interface MethodStub { id: string; name: string; aliases: string[]; question: QuestionId; summary: string;
  triggers: string[]; source: 'brief'|'research'; tags?: MethodTags }
export interface QuestionPack { id: QuestionId; title: string; question: string; icon: string /* lucide name */;
  nodes: TreeNode[]; methods: MethodStub[] }           // nodes[0] is the question node, id === pack id
export type Params = Record<string, number>;
export type ChartData =
  | { type: 'scatter'; points: [number, number][]; fit?: [number, number][] }
  | { type: 'groups'; groups: { label: string; values: number[] }[] }
  | { type: 'line'; series: { label: string; points: [number, number][] }[]; marker?: number }
  | { type: 'bars'; bars: { label: string; value: number }[] }
  | { type: 'steps'; series: { label: string; points: [number, number][] }[] }
  | { type: 'table'; header: string[]; rows: string[][] }
  | { type: 'graph'; nodes: { id: string; x: number; y: number; size: number }[]; edges: [string, string][] };
export interface Outputs { values: Record<string, number>; chart?: ChartData }
export interface SliderSpec { key: string; label: string; min: number; max: number; step: number; default: number;
  meaning?: string; fromData?: string }
export interface SandboxSpec { kind: string; mode: 'real'|'illustrative'; params: SliderSpec[]; headline: string /* key in values */;
  labels: Record<string, string>; compute: (p: Params, rng: Rng) => Outputs;
  prep?: string[]; sliderHelp?: Record<string, { meaning?: string; fromData?: string }> }
export interface VerdictRule { when: string; metric: string; op: 'lt'|'lte'|'gt'|'gte'|'between'|'abs-gte'|'abs-lt';
  value: number | [number, number]; means: string }
export type RealWorldExample =
  | { kind: 'case'; org: string; question: string; whatTheyDid: string; outcome?: string; sourceTitle: string; sourceUrl: string; year: number }
  | { kind: 'typical'; question: string; whatTheyDid: string };
export interface RepoRef { fullName: string; role: 'implements'|'business-example'; module?: string; note?: string }
export interface KeyPaper { title: string; authors: string; year: number; url: string }
export interface MethodDetail { id: string; analogy: string;
  formula: { latex: string; symbols: Record<string, string>; substituted?: (o: Outputs, p: Params) => string };
  howToUse: { inputs: string[]; steps: string[] }; keyMetrics: { name: string; range: string; meaning: string }[];
  benefits: string[]; interpretingResults: { rules: VerdictRule[]; answerTheQuestion: string; nextAction: string };
  watchOutFor: string[]; python: { snippet: string; packages: string[] };
  realWorldExamples: RealWorldExample[]; repos: RepoRef[]; keyPaper?: KeyPaper; sandbox: SandboxSpec;
  fitsWhen?: string[]; assumptions?: Assumption[]; fixedConstants?: FixedConstant[]; alternatives?: Alternative[];
  cues?: { sql?: string; tool?: string } }
export interface Rng { next(): number; normal(mean?: number, sd?: number): number; gamma(shape: number): number; beta(a: number, b: number): number }

// Playbooks (Run B, spec 5.2). `step` entries are plain actions with no page and no canvas leaf.
export type StageId = 'prep' | 'core' | 'validate';
export type StageEntry = { method: string; why: string } | { step: string; why: string };
export interface CheckOption { id: string; label: string; swap?: Record<string, string>; remove?: string[];
  add?: Partial<Record<StageId, StageEntry[]>>; warn?: Partial<Record<StageId, string>>;
  when?: { types?: ColumnType[]; below?: number; atLeast?: number } }   // used by detectAnswers
export interface PlaybookCheck { id: string; prompt: string; detectFrom?: 'outcome-type' | 'group-size' | 'zero-share'; options: CheckOption[] }
export interface TradeoffCandidate { tier: Tier; methods?: string[]; heuristic?: string;
  scores: { power: number; explain: number; effort: number; upkeep: number }; moveUpWhen?: string }
export interface Playbook { id: string; title: string; decision: string; aliases: string[]; triggers: string[];
  checks: PlaybookCheck[]; stages: Record<StageId, StageEntry[]>; tradeoffs: { candidates: TradeoffCandidate[] };
  sampleDataset: { file: string; outcome: string; group?: string } }
