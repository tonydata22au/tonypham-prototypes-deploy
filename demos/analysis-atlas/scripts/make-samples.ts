// Writes the eight made-up sample datasets as TS modules (spec 5.3). One seeded generator, so a rerun gives the same text.
import { writeFileSync } from 'node:fs';
import { createRng } from '../src/lib/rng';

const rng = createRng(42);
const pick = <T,>(items: T[], weights?: number[]): T => {
  const w = weights ?? items.map(() => 1), total = w.reduce((a, b) => a + b, 0);
  let r = rng.next() * total;
  for (let i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; }
  return items[items.length - 1];
};
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const lognormal = (mu: number, sd: number) => Math.exp(rng.normal(mu, sd));
const poisson = (lambda: number) => { const L = Math.exp(-lambda); let k = 0, p = 1; do { k++; p *= rng.next(); } while (p > L); return k - 1; };
const money = (x: number) => x.toFixed(2);
const csv = (header: string[], rows: (string | number)[][]) => [header.join(','), ...rows.map((r) => r.join(','))].join('\n') + '\n';
/** Repeats some rows to plant duplicates. */
const withDuplicates = (rows: (string | number)[][], n: number) => [...rows, ...rows.slice(0, n)];

const datasets: Record<string, string> = {};

{ // survey: a small city group, a skewed spend column and a few repeated rows
  const cities = ['Northgate', 'Riverton', 'Lakeside', 'Hillview'], rows: (string | number)[][] = [];
  for (let i = 1; i <= 200; i++) {
    const city = pick(cities, [90, 70, 30, 10]), sat = clamp(Math.round(rng.normal(city === 'Lakeside' ? 3.4 : 3.9, 1)), 1, 5);
    rows.push([i, city, pick(['18-34', '35-54', '55+']), sat, money(lognormal(3.6, 0.9)), sat >= 4 || rng.next() < 0.15 ? 'yes' : 'no']);
  }
  datasets['survey-sample'] = csv(['respondent_id', 'city', 'age_group', 'satisfaction', 'monthly_spend', 'would_recommend'], withDuplicates(rows, 6));
}
{ // churn: rare churn, a skewed ticket count, repeated rows
  const rows: (string | number)[][] = [];
  for (let i = 1; i <= 200; i++) {
    const plan = pick(['Basic', 'Plus', 'Premium'], [60, 30, 10]), tenure = 1 + Math.floor(lognormal(2.6, 0.7));
    const tickets = poisson(lognormal(-0.3, 1));
    rows.push([1000 + i, plan, tenure, money(plan === 'Basic' ? lognormal(3.2, 0.3) : plan === 'Plus' ? lognormal(3.8, 0.3) : lognormal(4.4, 0.3)), tickets,
      rng.next() < 0.008 + 0.002 * Math.min(tickets, 6) ? 'yes' : 'no']);
  }
  datasets['churn-sample'] = csv(['customer_id', 'plan', 'tenure_months', 'monthly_spend', 'support_tickets', 'churned'], withDuplicates(rows, 8));
}
{ // sales drop: 4 regions x 50 weeks, a returns column that is mostly zero
  const rows: (string | number)[][] = [];
  for (const region of ['North', 'South', 'East', 'West']) for (let w = 1; w <= 50; w++) {
    const base = region === 'North' ? 120 : region === 'South' ? 100 : region === 'East' ? 90 : 70;
    const drop = w > 36 && region !== 'West' ? 0.7 : 1, units = Math.max(0, Math.round(rng.normal(base * drop * (1 + 0.2 * Math.sin(w / 8)), 10)));
    rows.push([`2026-W${String(w).padStart(2, '0')}`, region, units, money(units * (24 + rng.normal(0, 1))), rng.next() < 0.7 ? 0 : 1 + poisson(2)]);
  }
  datasets['sales-drop-sample'] = csv(['week', 'region', 'units_sold', 'revenue', 'returns'], rows);
}
{ // pricing: a skewed revenue column and a tiny enterprise group
  const rows: (string | number)[][] = [];
  for (let i = 1; i <= 200; i++) {
    const seg = pick(['Starter', 'Business', 'Enterprise'], [120, 65, 15]);
    const price = seg === 'Starter' ? pick([9, 12, 15]) : seg === 'Business' ? pick([29, 39, 49]) : pick([99, 149]);
    const units = 1 + Math.floor(lognormal(seg === 'Starter' ? 0.8 : 0.3, 0.9));
    rows.push([5000 + i, seg, price, units, money(price * units)]);
  }
  datasets['pricing-sample'] = csv(['order_id', 'segment', 'price', 'units', 'revenue'], rows);
}
{ // a/b test: most users spend nothing, and spend is skewed
  const rows: (string | number)[][] = [];
  for (let i = 1; i <= 200; i++) {
    const variant = i % 2 ? 'control' : 'treatment', buys = rng.next() < (variant === 'control' ? 0.2 : 0.27);
    rows.push([9000 + i, variant, buys ? 1 : 0, buys ? money(lognormal(3.4, 0.8)) : '0.00']);
  }
  datasets['ab-test-sample'] = csv(['user_id', 'variant', 'converted', 'revenue'], rows);
}
{ // demand: 4 products x 50 weeks; two products sell rarely, so zeros are common (about 4 weeks in 10)
  const rows: (string | number)[][] = [];
  for (const product of ['Mug', 'Poster', 'Lamp', 'Spare part']) for (let w = 1; w <= 50; w++) {
    const rare = product === 'Spare part' || product === 'Poster', season = 1 + 0.4 * Math.sin((2 * Math.PI * w) / 52);
    rows.push([`2026-W${String(w).padStart(2, '0')}`, product, rare ? (rng.next() < (product === 'Poster' ? 0.7 : 0.8) ? 0 : 1 + poisson(1.5)) : poisson((product === 'Mug' ? 30 : product === 'Poster' ? 14 : 6) * season)]);
  }
  datasets['demand-sample'] = csv(['week', 'product', 'units_sold'], rows);
}
{ // segments: skewed spend and a small phone-order group
  const rows: (string | number)[][] = [];
  for (let i = 1; i <= 200; i++) {
    const channel = pick(['Web', 'Store', 'Phone'], [110, 78, 12]), orders = 1 + poisson(lognormal(1, 0.6));
    rows.push([2000 + i, 1 + Math.floor(lognormal(3.5, 1)), orders, money(orders * lognormal(3.4, 0.7)), channel, rng.next() < 0.4 ? 'yes' : 'no']);
  }
  datasets['segments-sample'] = csv(['customer_id', 'days_since_last_order', 'orders', 'total_spend', 'channel', 'loyalty_member'], rows);
}
{ // campaigns: 4 channels x 50 weeks, low weekly sign-ups (many zeros), repeated rows
  const rows: (string | number)[][] = [];
  for (const [channel, mean] of [['Search', 3], ['Social', 1.4], ['Email', 2], ['Radio', 0.6]] as [string, number][]) for (let w = 1; w <= 50; w++) {
    const spend = Math.round(lognormal(6.2, 0.5)), signups = poisson(mean * 0.6 * (spend / 500));
    rows.push([`2026-W${String(w).padStart(2, '0')}`, channel, spend, signups, money(signups * (30 + rng.normal(0, 4)))]);
  }
  datasets['campaigns-sample'] = csv(['week', 'channel', 'spend', 'signups', 'revenue'], withDuplicates(rows, 4));
}

for (const [name, text] of Object.entries(datasets)) {
  writeFileSync(new URL(`../src/content/samples/${name}.ts`, import.meta.url), `// Sample data (made up). Generated by scripts/make-samples.ts, do not edit.\nexport default ${JSON.stringify(text)};\n`);
  console.log(`${name}: ${text.trim().split('\n').length - 1} rows`);
}
