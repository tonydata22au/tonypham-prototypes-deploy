import type { QuestionPack, QuestionId } from '@/content/types';

const ids = ['q01','q02','q03','q04','q05','q06','q07','q08','q09','q10','q11','q12'] as QuestionId[];
export const packs: QuestionPack[] = ids.map((id) => ({
  id, title: id, question: `Question ${id}`, icon: 'x',
  nodes: [
    { id, kind: 'question', label: `Question ${id}`, children: [`${id}-a`, `${id}-b`] },
    { id: `${id}-a`, kind: 'answer', label: 'A', children: [`m:${id}-m`] },
    { id: `${id}-b`, kind: 'answer', label: 'B', probe: 'bell', children: [] },
  ],
  methods: [{ id: `${id}-m`, name: `Method ${id}`, aliases: [], question: id, summary: '', triggers: [], source: id === 'q06' ? 'research' : 'brief' }],
}));
