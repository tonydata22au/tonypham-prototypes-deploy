'use client';
import { TRY_SCENARIOS } from '@/content/scenarios';
import { PLAYBOOKS } from '@/content/playbooks';
import type { Mode } from '@/lib/state/atlas-store';

export function Hero({ onTry, mode = 'question', onPickPlaybook }: { onTry: (text: string) => void; mode?: Mode; onPickPlaybook?: (id: string) => void }) {
  if (mode === 'business') {
    return (
      <section className="atlas-hero" aria-labelledby="hero-title">
        <h1 id="hero-title">What are you trying to decide?</h1>
        <ul className="atlas-cards">
          {PLAYBOOKS.map((p) => (
            <li key={p.id}>
              <button type="button" data-testid="problem-card" data-playbook-card={p.id} className="atlas-card" onClick={() => onPickPlaybook?.(p.id)}>
                <strong>{p.title}</strong>
                <span>{p.decision}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  return (
    <section className="atlas-hero" aria-labelledby="hero-title">
      <h1 id="hero-title">What do you want to find out?</h1>
      <p>Answer a few plain questions and land on a way to analyse your data. Or describe it in your own words.</p>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {TRY_SCENARIOS.map((s) => (
          <li key={s.id}><button type="button" data-testid="try-chip" data-scenario={s.id} className="atlas-chip" onClick={() => onTry(s.text)}>Try: {s.label}</button></li>
        ))}
      </ul>
    </section>
  );
}
