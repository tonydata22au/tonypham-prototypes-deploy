import json from './playbooks.json';
import type { Playbook } from './types';

export const PLAYBOOKS = json as unknown as Playbook[];
export const findPlaybook = (id: string): Playbook | undefined => PLAYBOOKS.find((p) => p.id === id);
