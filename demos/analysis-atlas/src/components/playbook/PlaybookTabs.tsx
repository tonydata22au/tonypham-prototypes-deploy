'use client';
// The three data-aware tabs of the playbook panel. The file is read and held in this tab's memory only:
// no fetch, no storage. Only its profile (counts, never rows) goes to the store.
import { useEffect, useMemo, useState } from 'react';
import { PACKS, loadDetails } from '@/content';
import { loadSample } from '@/content/samples';
import { COLUMN_LABEL, type MethodDetail, type MethodStub, type Playbook, type Tier } from '@/content/types';
import { CsvError, parseCsv, readFileForCheck } from '@/lib/precheck/csv';
import { profileFile, proposeOutcome, type FileProfile } from '@/lib/precheck/profile';
import { detectAnswers, verdictFor, type FlagLevel } from '@/lib/precheck/verdict';
import type { Answers } from '@/lib/playbook/recipe';

const BORDER = { borderColor: 'var(--border, #cbd5e1)' };
const MUTED = { color: 'var(--muted, #475569)' };
const STUBS = PACKS.flatMap((p) => p.methods);
const stubOf = (id: string): MethodStub | undefined => STUBS.find((m) => m.id === id);
const nameOf = (id: string) => stubOf(id)?.name ?? id;

/** Loads the long text (assumptions) for some techniques. Results arrive per question pack. */
function useDetails(ids: string[]): Record<string, MethodDetail> {
  const [found, setFound] = useState<Record<string, MethodDetail>>({});
  const key = ids.join('|');
  useEffect(() => {
    let live = true;
    const questions = [...new Set(ids.map((id) => stubOf(id)?.question).filter((q): q is NonNullable<typeof q> => !!q))];
    Promise.all(questions.map((q) => loadDetails(q))).then((packs) => { if (live) setFound(Object.assign({}, ...packs)); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return found;
}

// ---------- What you have ----------
export function HaveTab({ methods, onOpenMethod, onBrowse }: { methods: string[]; onOpenMethod: (id: string) => void; onBrowse?: () => void }) {
  const details = useDetails(methods);
  return (
    <>
      <ul className="m-0 list-none p-0">
        {methods.map((id) => {
          const t = stubOf(id)?.tags, a = details[id]?.assumptions?.slice(0, 3);
          return (
            <li key={id} className="mb-3 border-b pb-2 text-sm" style={BORDER}>
              <button type="button" data-method={id} onClick={() => onOpenMethod(id)} className="atlas-link min-h-11 p-0 text-left text-base font-semibold underline md:min-h-0">{nameOf(id)}</button>
              {t && <p className="m-0 mt-1">Answer column: {t.outcome.length ? t.outcome.map((c) => COLUMN_LABEL[c]).join(', ') : 'none needed'}. Input columns: {t.inputs.map((c) => COLUMN_LABEL[c]).join(', ')}. At least {t.minRows} rows.</p>}
              {!!a?.length && <><p className="m-0 mt-1 font-semibold">Key assumptions</p><ul className="m-0 list-disc pl-5">{a.map((x) => <li key={x.text}>{x.text}</li>)}</ul></>}
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={onBrowse} className="atlas-link min-h-11 text-sm underline md:min-h-0">Browse all techniques</button>
    </>
  );
}

// ---------- Check data ----------
export interface LoadedData { csv: { header: string[]; rows: string[][] }; label: string; outcome: string; group?: string; truncated: boolean }
const LEVEL_WORD: Record<FlagLevel, string> = { ok: 'Passed', 'at-risk': 'At risk', 'no-fit': 'Does not fit', unknown: 'Could not tell' };
const VERDICT_WORD = { fits: 'Fits', 'at-risk': 'At risk', 'no-fit': 'Does not fit' } as const;

interface CheckProps {
  playbook: Playbook; methods: string[]; profile: FileProfile | null; datasetLabel: string | null;
  answers: Answers; detected: string[]; data: LoadedData | null; onData: (d: LoadedData | null) => void;
  onProfile: (p: FileProfile | null, label: string | null, detected: Answers) => void;
}

export function CheckTab({ playbook, methods, profile, datasetLabel, answers, detected, data, onData, onProfile }: CheckProps) {
  const [error, setError] = useState<string | null>(null);
  const details = useDetails(methods);

  const apply = (d: LoadedData) => {
    if (d.group === d.outcome) d = { ...d, group: undefined }; // the outcome cannot also be the group
    const p = profileFile(d.csv, d.outcome, d.group);
    // Detection fills unanswered checks and refreshes its own earlier picks. It never replaces a hand-set answer.
    const found = Object.fromEntries(Object.entries(detectAnswers(playbook, p)).filter(([id]) => !(id in answers) || detected.includes(id)));
    setError(null); onData(d); onProfile(p, d.label, found);
  };
  const fromText = (text: string, label: string, pick?: { outcome: string; group?: string }) => {
    const { header, rows, truncated } = parseCsv(text);
    if (!header.length || !rows.length) throw new CsvError('This file has a header but no rows, or is empty. Add some rows and try again.');
    const outcome = pick?.outcome && header.includes(pick.outcome) ? pick.outcome : (proposeOutcome(header, rows) ?? header[0]);
    apply({ csv: { header, rows }, label, outcome, group: pick?.group && header.includes(pick.group) ? pick.group : undefined, truncated });
  };
  // A failed load drops the earlier file too, so its results are never shown under the new file's error.
  const fail = (e: unknown) => { onData(null); onProfile(null, null, {}); setError(e instanceof CsvError ? e.message : 'This file could not be checked. Try another CSV file.'); };

  const useSample = async () => {
    setError(null);
    try { fromText(await loadSample(playbook.sampleDataset.file), 'Sample data (made up)', playbook.sampleDataset); } catch (e) { fail(e); }
  };
  const useFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    setError(null);
    try { fromText(await readFileForCheck(file), `Your file: ${file.name}`); } catch (err) { fail(err); }
  };

  const rows = useMemo(() => (profile ? methods.map((id) => {
    const tags = stubOf(id)?.tags;
    return { id, verdict: tags ? verdictFor(tags, profile) : null, questions: (details[id]?.assumptions ?? []).filter((a) => !a.check).map((a) => a.text) };
  }) : []), [methods, profile, details]);

  return (
    <>
      <p className="m-0 mb-3 text-sm">Rules of thumb. Your file stays in this browser tab.</p>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={useSample} className="atlas-btn min-h-11 px-3">Sample data (made up)</button>
        <label className="text-sm">Choose a CSV file <input type="file" accept=".csv,text/csv" onChange={useFile} aria-label="Choose a CSV file" className="block max-w-full text-sm" /></label>
      </div>
      {error && <p role="alert" className="m-0 mb-3 rounded border-l-4 px-2 py-1 text-sm font-semibold" style={{ borderColor: 'var(--accent)', background: 'var(--accent-soft)' }}>{error}</p>}
      {data && (
        <div className="mb-3 grid gap-2 text-sm">
          <label className="grid gap-1">Answer column
            <select value={data.outcome} onChange={(e) => apply({ ...data, outcome: e.target.value })} className="min-h-11 rounded border px-2" style={BORDER}>
              {data.csv.header.map((h) => <option key={h} value={h}>{h}</option>)}
            </select>
          </label>
          <label className="grid gap-1">Group column (optional)
            <select value={data.group ?? ''} onChange={(e) => apply({ ...data, group: e.target.value || undefined })} className="min-h-11 rounded border px-2" style={BORDER}>
              <option value="">No group column</option>
              {data.csv.header.filter((h) => h !== data.outcome).map((h) => <option key={h} value={h}>{h}</option>)}
            </select>
          </label>
        </div>
      )}
      {profile && (
        <>
          <section aria-labelledby="pb-glance" className="mb-3">
            <h3 id="pb-glance" className="m-0 mb-1 text-base">Your data at a glance</h3>
            <ul className="m-0 list-disc pl-5 text-sm">
              <li>{datasetLabel}</li>
              <li>{profile.rows} rows{data?.truncated ? ' (only the first 50,000 were read)' : ''}</li>
              <li>Answer column “{profile.outcomeName}”: looks like {COLUMN_LABEL[profile.outcome.type]}; {profile.outcome.filled} filled in, {profile.outcome.distinct} different values</li>
              {profile.groupName && profile.groupSizes && <li>Groups in “{profile.groupName}”: {Object.entries(profile.groupSizes).slice(0, 8).map(([g, n]) => `${g} (${n})`).join(', ')}{Object.keys(profile.groupSizes).length > 8 ? ` and ${Object.keys(profile.groupSizes).length - 8} more` : ''}</li>}
              <li>{profile.duplicates} repeated rows</li>
            </ul>
          </section>
          <h3 className="m-0 mb-1 text-base">Does each technique fit?</h3>
          <ul className="m-0 list-none p-0">
            {rows.map(({ id, verdict, questions }) => (
              <li key={id} className="mb-3 border-b pb-2 text-sm" style={BORDER}>
                <strong>{nameOf(id)}</strong>{' '}
                {verdict ? <span data-verdict={verdict.verdict} className="rounded border px-2 py-0.5 text-xs font-semibold" style={BORDER}>{VERDICT_WORD[verdict.verdict]}</span> : <span style={MUTED}>No data rules for this technique</span>}
                {verdict && <ul className="m-0 mt-1 list-none p-0">{verdict.flags.map((f) => (
                  <li key={f.check} className="mb-1"><strong>{LEVEL_WORD[f.level]}</strong>: {f.rule}</li>
                ))}</ul>}
                {!!questions.length && <><p className="m-0 mt-1 font-semibold">For you to confirm</p><ul className="m-0 list-disc pl-5">{questions.map((q) => <li key={q}>{q}</li>)}</ul></>}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

// ---------- Trade-offs ----------
const TIER: Record<Tier, string> = { baseline: 'Baseline', classical: 'Classic', advanced: 'Advanced' };
const SCORES = [['power', 'Strength'], ['explain', 'Easy to explain'], ['effort', 'Low effort'], ['upkeep', 'Easy to keep up']] as const;
const RULED_OUT = 'Ruled out by your answers';

export function TradeoffsTab({ playbook, answers }: { playbook: Playbook; answers: Answers }) {
  // Anything an answer removed, or swapped for another technique, must not be recommended.
  const gone = new Set(playbook.checks.flatMap((c) => {
    const o = c.options.find((x) => x.id === answers[c.id]);
    return o ? [...(o.remove ?? []), ...Object.keys(o.swap ?? {})] : [];
  }));
  // An option is ruled out only when every technique it names is gone. A partly removed option stays, with the removed names marked.
  const cands = playbook.tradeoffs.candidates.map((c) => ({ ...c, out: !!c.methods?.length && c.methods.every((m) => gone.has(m)),
    label: c.methods?.map((m) => (gone.has(m) ? `${nameOf(m)} (removed)` : nameOf(m))).join(', ') ?? c.heuristic ?? '' }));
  return (
    <>
      <p className="m-0 mb-1 text-sm font-semibold">Scores are the author's judgement, not measurements.</p>
      <p className="m-0 mb-2 text-xs" style={MUTED}>Each score runs from 1 to 5. Higher is better, so “Low effort: 5” means little work.</p>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <caption className="sr-only">Trade-offs: options from simple to advanced, scored 1 to 5</caption>
          <thead><tr>{['Level', 'Option', ...SCORES.map(([, l]) => l)].map((h) => <th key={h} scope="col" className="border-b p-1 align-bottom" style={BORDER}>{h}</th>)}</tr></thead>
          <tbody>
            {cands.map((c) => (
              <tr key={c.tier} style={c.out ? MUTED : undefined}>
                <th scope="row" className="border-b p-1 align-top" style={BORDER}>{TIER[c.tier]}</th>
                <td className="border-b p-1 align-top" style={BORDER}>{c.label}</td>
                {c.out
                  ? <td colSpan={4} className="border-b p-1 align-top font-semibold" style={BORDER}>{RULED_OUT}</td>
                  : SCORES.map(([k]) => <td key={k} className="border-b p-1 align-top" style={BORDER}>{c.scores[k]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 className="m-0 mb-1 mt-4 text-base">Roll it out in steps</h3>
      <ol className="m-0 list-decimal pl-5 text-sm">
        {cands.map((c) => (
          <li key={c.tier} className="mb-2">
            <strong>{TIER[c.tier]}</strong>: {c.label}
            {c.out ? <span className="block font-semibold">{RULED_OUT}</span> : c.moveUpWhen && <span className="block">Move up when: {c.moveUpWhen}</span>}
          </li>
        ))}
      </ol>
    </>
  );
}
