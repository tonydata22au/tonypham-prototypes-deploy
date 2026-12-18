import type { MethodTags } from '../types';

export const tags: Record<string, MethodTags> = {
  centrality: { objective: 'Find the members whose loss would change a network most, by links, bridging or well-placed friends.', outcome: ['number'], inputs: ['network'], shape: 'network', minRows: 20, tier: 'baseline', checks: ['no-duplicates'] },
  pagerank: { objective: 'Rank items by how many important items point to them, such as pages, papers or accounts.', outcome: ['number'], inputs: ['network'], shape: 'network', minRows: 20, tier: 'classical', checks: ['no-duplicates'] },
  'community-detection': { objective: 'Split a network into groups that link far more inside than outside, to segment members.', outcome: ['category'], inputs: ['network'], shape: 'network', minRows: 30, tier: 'classical', checks: ['no-duplicates'] },
  'link-prediction': { objective: 'Score unlinked pairs by how likely they are to connect, to suggest friends, products or partners.', outcome: ['yes-no'], inputs: ['network'], shape: 'network', minRows: 50, tier: 'classical', checks: ['no-duplicates'] },
  dijkstra: { objective: 'Find the cheapest route between two points on a network of roads, links or steps.', outcome: ['number'], inputs: ['network', 'number'], shape: 'network', minRows: 5, tier: 'classical', checks: [] },
  'max-flow-min-cut': { objective: 'Find the most a network can carry and the weakest links that cap it.', outcome: ['number'], inputs: ['network', 'number'], shape: 'network', minRows: 5, tier: 'classical', checks: [] },
  gnn: { objective: 'Predict a label for each member from its own traits and from the traits of its linked members.', outcome: ['category', 'yes-no'], inputs: ['network', 'number', 'category'], shape: 'network', minRows: 500, tier: 'advanced', checks: [] },
  node2vec: { objective: 'Turn each network member into a short list of numbers so similar members can be found or modelled.', outcome: ['number'], inputs: ['network'], shape: 'network', minRows: 100, tier: 'advanced', checks: [] },
  'morans-i': { objective: 'Test whether nearby places have similar values, to decide if a map pattern is real or random.', outcome: ['number'], inputs: ['number', 'location'], shape: 'map', minRows: 30, tier: 'classical', checks: ['roughly-normal', 'interval-scale'] },
  'getis-ord': { objective: 'Find where high or low values cluster on a map, beyond what chance explains.', outcome: ['number'], inputs: ['number', 'location'], shape: 'map', minRows: 30, tier: 'classical', checks: ['interval-scale', 'few-missing'] },
  gwr: { objective: 'Show where on a map an input matters more or less for an outcome.', outcome: ['number'], inputs: ['number', 'location'], shape: 'map', minRows: 100, tier: 'classical', checks: ['interval-scale'] },
  mgwr: { objective: 'Show where inputs matter on a map, letting each input have its own reach.', outcome: ['number'], inputs: ['number', 'location'], shape: 'map', minRows: 300, tier: 'advanced', checks: ['interval-scale'] },
  fft: { objective: 'Find which repeating cycles a signal holds and how strong each one is.', outcome: ['number'], inputs: ['number', 'date'], shape: 'series', minRows: 32, tier: 'classical', checks: ['few-missing'] },
  wavelets: { objective: 'Find when a rhythm appears and fades in a signal, not only whether it exists.', outcome: ['number'], inputs: ['number', 'date'], shape: 'series', minRows: 64, tier: 'classical', checks: ['few-missing'] },
  dtw: { objective: 'Measure how alike two curves are, even when one is stretched or shifted in time.', outcome: ['number'], inputs: ['number', 'date'], shape: 'series', minRows: 20, tier: 'classical', checks: ['few-missing'] },
  rocket: { objective: 'Sort time series into types, such as which activity a recording shows, fast and accurately.', outcome: ['category'], inputs: ['number', 'date'], shape: 'series', minRows: 100, tier: 'advanced', checks: [] },
};
