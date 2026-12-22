// All numbers in tỷ đồng unless named otherwise. The starting plan is sample data.
export const PLAN = {
  rev: 208.5, profit: 10.55, breakEven: 166.7, rev2026: 181, profit2026: 8.4,
  threshold: 10, tight: 15,
  // Month-by-month shape of the revenue ramp; sums to the yearly target once scaled.
  monthly: [12.284, 13.28, 15.272, 15.936, 16.6, 17.43, 16.932, 17.762, 18.592, 19.92, 21.248, 23.24],
  cash: [18.5, 9.2, 5.4, 11.0, 16.8, 22.3, 19.5, 14.2, 8.7, 12.4, 20.6, 31.2],
  caps: [18.5, 9.2, 21.0, 8.6, 4.5, 2.0],
  capUse: [0.93, 0.91, 0.96, 0.91, 0.91, 0.7],
  // Index 0 is "Nay" (today), then T1..T12. Read from the chart's curves.
  paths: {
    good: [2.0, 4.1, 5.8, 7.4, 8.9, 10.3, 11.7, 13.1, 14.5, 15.8, 17.1, 18.4, 19.6],
    base: [2.0, 2.05, 2.2, 2.7, 3.6, 5.1, 7.4, 9.7, 11.2, 12.1, 12.6, 12.75, 12.8],
    bad: [2.0, 2.1, 2.25, 2.4, 2.6, 2.8, 3.0, 3.25, 3.5, 3.75, 4.05, 4.3, 4.6],
  },
  pathCash: { good: 46, base: 34, bad: 19 },
  kpi: { sellerA: 110, customers: 12000, digital: 7500 },
  ops: {
    sales: [1.8, 2.0, 2.2, 2.5, 2.7, 3.0, 3.3, 3.6, 3.8, 4.1, 4.3, 4.6],
    leads: [320, 380, 440, 510, 580, 650, 720, 800, 870, 950, 1040, 1150],
    people: [3, 4, 3, 5, 4, 6, 5, 4, 6, 5, 7, 6],
  },
  debt: 72.1, equity: 78.3, assets2026: 140.26, equity2026: 70.54, debt2026: 69.72,
};

// Profit earned per extra tỷ of revenue: 10,55 over the 41,8 between break-even and target.
export const RATE = PLAN.profit / (PLAN.rev - PLAN.breakEven);
export const LIMITS = { rev: [50, 500], cap: [0, 60] };

const sum = (a) => a.reduce((x, y) => x + y, 0);
const clamp = (x, [lo, hi]) => Math.min(hi, Math.max(lo, x));
const CAPS0 = sum(PLAN.caps);
const YEAR0 = sum(PLAN.monthly);
const MON = PLAN.monthly.map((_, i) => i);

// rw: hand-edited revenue cells (line -> 12 months) or null; cx: hand edits to cost cells, added on top of the formula.
// feed: numbers handed over by other modules, each with a preview and an undo.
//   prj { rev, cost } project profit and loss · prjCash { in, out } project cash · sup { pay, cost } supplier payments and the cost of those goods already in the P&L
export const start = () => ({ rev: PLAN.rev, caps: [...PLAN.caps], rw: null, cx: {}, feed: {} });
export const FEEDS = { prj: ['rev', 'cost'], prjCash: ['in', 'out'], sup: ['pay', 'cost'] };

// ---- Profit & loss: one table that every money screen reads ----
export const TAX = 0.2;
const CM = RATE / (1 - TAX); // kept from each extra đồng of revenue, before tax
// id, name, group, sample size in a mid-size month (triệu), moves with revenue?, label
export const LINES = [
  ['r1', 'Điện máy - Bán lẻ', 'rev', 4200, 1, 'Nhóm Điện máy'], ['r2', 'Gia dụng - Bán lẻ', 'rev', 2600, 1, 'Nhóm Gia dụng'], ['r3', 'Bán buôn / Đại lý', 'rev', 3800, 1, 'Bán buôn / Đại lý'],
  ['r4', 'Thương mại điện tử', 'rev', 3100, 1, 'Kênh Online'], ['r5', 'Xuất khẩu', 'rev', 1500, 1, 'Xuất khẩu'], ['r6', 'Dịch vụ & bảo hành', 'rev', 1400, 1, 'Nhóm Phụ kiện & Dịch vụ'],
  ['c1', 'Giá vốn hàng hóa', 'cogs', 7400, 1, 'Chung (Global)'], ['c2', 'Nhân công kho vận', 'cogs', 1400, 1, 'Chi nhánh Hà Nội'], ['c3', 'Vận chuyển đầu vào', 'cogs', 620, 1, 'Chi nhánh TP.HCM'],
  ['c4', 'Khấu hao kho & thiết bị', 'cogs', 700, 0, 'Chi nhánh Đà Nẵng'], ['c5', 'Hao hụt & bảo hành', 'cogs', 260, 1, 'Nhóm Phụ kiện & Dịch vụ'],
  ['o1', 'Marketing & Quảng cáo', 'opex', 900, 1, 'Kênh Online'], ['o2', 'Lương khối bán hàng', 'opex', 1000, 0, 'Chi nhánh Hà Nội'], ['o3', 'Lương khối quản lý', 'opex', 700, 0, 'Chung (Global)'],
  ['o4', 'Thuê mặt bằng & cửa hàng', 'opex', 720, 0, 'Chi nhánh TP.HCM'], ['o5', 'Điện, nước, viễn thông', 'opex', 260, 0, 'Chi nhánh Cần Thơ'], ['o6', 'Khấu hao TSCĐ', 'opex', 340, 0, 'Chi nhánh Đà Nẵng'],
  ['o7', 'Chi phí CNTT & phần mềm', 'opex', 220, 0, 'Chung (Global)'], ['o8', 'Chi phí vận chuyển giao hàng', 'opex', 480, 1, 'Kênh Online'], ['o9', 'Chi phí quản lý khác', 'opex', 300, 0, 'Chi nhánh Cần Thơ'],
  ['i1', 'Lãi tiền gửi', 'fi', 140, 0, 'Chung (Global)'], ['f1', 'Lãi vay ngân hàng', 'fc', 360, 0, 'Chung (Global)'], ['f2', 'Phí & lãi thuê tài chính', 'fc', 90, 0, 'Chung (Global)'],
].map(([id, name, group, size, vary, label]) => ({ id, name, group, size, vary: !!vary, label }));
/** Lines filled by the project module. They cannot be typed over and show only when they hold numbers. */
export const FEED_LINES = [{ id: 'x1', name: 'Doanh thu dự án (kết chuyển)', group: 'rev', vary: false, label: 'Chung (Global)', feed: true }, { id: 'x2', name: 'Chi phí dự án (kết chuyển)', group: 'cogs', vary: false, label: 'Chung (Global)', feed: true }];
export const linesOf = (rows) => [...LINES, ...FEED_LINES.filter((l) => rows[l.id]?.some(Boolean))];
export const GROUPS = { rev: 'Doanh thu', cogs: 'Giá vốn hàng bán', opex: 'Chi phí hoạt động', fi: 'Thu nhập tài chính', fc: 'Chi phí tài chính' };
export const TOTALS = { rev: 'Tổng doanh thu', cogs: 'Tổng giá vốn', gross: 'Lợi nhuận gộp', opex: 'Tổng chi phí hoạt động', ebit: 'LN hoạt động (EBIT)', fi: 'Thu nhập tài chính', fc: 'Chi phí tài chính', ebt: 'LN trước thuế (EBT)', tax: 'Thuế TNDN', net: 'Lợi nhuận ròng' };
const isCost = (l) => l.group !== 'rev' && l.group !== 'fi';
const CAP_LINE = ['o1', 'o8', 'o2', 'o3', 'o4', 'o9']; // the P&L line each cost cap moves
const SHAPE = PLAN.monthly.map((m) => m / YEAR0);

// Yearly size of each line in the starting plan. Costs are sized so profit is 10,55 and break-even 166,7.
const BASE = (() => {
  const total = (f) => sum(LINES.filter(f).map((l) => l.size));
  const income = 140 * 12.56 / 1000;
  const size = { rev: PLAN.rev, vary: (1 - CM) * PLAN.rev };
  size.fixed = PLAN.rev - PLAN.profit / (1 - TAX) - size.vary + income;
  const all = { rev: total((l) => l.group === 'rev'), vary: total((l) => isCost(l) && l.vary), fixed: total((l) => isCost(l) && !l.vary) };
  return Object.fromEntries(LINES.map((l) => { const k = l.group === 'rev' ? 'rev' : l.vary ? 'vary' : 'fixed'; return [l.id, l.group === 'fi' ? income : (l.size / all[k]) * size[k]]; }));
})();

/** Group totals and profit lines per month, from line rows (line -> 12 numbers; empty counts as 0). */
export function totals(rows) {
  const t = {};
  for (const g of Object.keys(GROUPS)) t[g] = MON.map((i) => sum([...LINES, ...FEED_LINES].filter((l) => l.group === g).map((l) => rows[l.id]?.[i] ?? 0)));
  const calc = (f) => MON.map(f);
  t.gross = calc((i) => t.rev[i] - t.cogs[i]); t.ebit = calc((i) => t.gross[i] - t.opex[i]);
  t.ebt = calc((i) => t.ebit[i] + t.fi[i] - t.fc[i]); t.tax = calc((i) => t.ebt[i] * TAX); // a loss gives a tax credit, which keeps profit in step with revenue
  t.net = calc((i) => t.ebt[i] - t.tax[i]);
  return t;
}

function planRows({ rev, caps, rw, cx }) {
  const drawn = rw && sum(Object.values(rw).flat());
  const rows = {};
  for (const l of LINES) if (l.group === 'rev') rows[l.id] = MON.map((i) => (drawn ? (rw[l.id][i] / drawn) * rev : BASE[l.id] * (rev / PLAN.rev) * SHAPE[i]));
  const share = MON.map((i) => sum(LINES.filter((l) => l.group === 'rev').map((l) => rows[l.id][i])) / rev);
  const year = Object.fromEntries(LINES.filter((l) => l.group !== 'rev').map((l) => [l.id, BASE[l.id] * (l.vary ? rev / PLAN.rev : 1)]));
  // A lower cap cuts its own line first, then the other operating costs, then cost of goods, so no line goes below zero.
  const cut = (ids, x) => { const all = sum(ids.map((id) => year[id])), k = all ? Math.min(1, x / all) : 0; for (const id of ids) year[id] *= 1 - k; return x - all * k; };
  const ids = (g) => LINES.filter((l) => l.group === g).map((l) => l.id);
  caps.forEach((c, i) => { const d = c - PLAN.caps[i]; if (d > 0) year[CAP_LINE[i]] += d; });
  caps.forEach((c, i) => { const d = PLAN.caps[i] - c; if (d > 0) cut(ids('cogs'), cut(ids('opex'), cut([CAP_LINE[i]], d))); });
  for (const l of LINES) if (l.group !== 'rev') rows[l.id] = MON.map((i) => year[l.id] * (l.vary ? share[i] : SHAPE[i]) + (cx[l.id]?.[i] ?? 0)).map((v) => (v < 0 ? 0 : v)); // an edited cell stays an amount, so it could pass zero when revenue falls
  return rows;
}

/** Actuals: which months are complete, and their totals. */
export function actuals(rows) {
  const full = (list) => MON.map((i) => list.every((l) => rows[l.id][i] !== null));
  return { rows, t: totals(rows), has: full(LINES), hasRev: full(LINES.filter((l) => l.group === 'rev')) };
}
/** Sample actuals for the first `n` months: each cell is 92% to 108% of the starting plan. */
export function sampleActuals(n = 9) {
  const seen = {}, rows = planRows(start());
  return Object.fromEntries(LINES.map((l) => { const j = (seen[l.group] = (seen[l.group] ?? 0) + 1); return [l.id, MON.map((i) => (i < n ? Math.round(rows[l.id][i] * (92 + ((7 * j + 5 * i) % 17)) * 10) / 1000 : null))]; }));
}
export const emptyActuals = () => Object.fromEntries(LINES.map((l) => [l.id, Array(12).fill(null)]));

/** Set whole plan lines (id -> 12 numbers in tỷ). Returns the changed part of the plan, or null when revenue would leave its range. */
export function editMany(plan, lists) {
  const now = planRows(plan), next = {}, isRev = (id) => LINES.find((l) => l.id === id).group === 'rev';
  if (Object.keys(lists).some(isRev)) {
    next.rw = Object.fromEntries(LINES.filter((l) => l.group === 'rev').map((l) => [l.id, [...(lists[l.id] ?? now[l.id])]]));
    next.rev = sum(Object.values(next.rw).flat());
    if (next.rev < LIMITS.rev[0] || next.rev > LIMITS.rev[1]) return null;
  }
  const costs = Object.keys(lists).filter((id) => !isRev(id));
  if (costs.length) { // measured from the line without hand edits, so a cell that had stopped at zero still becomes exactly the new amount
    const cx = { ...plan.cx }; for (const id of costs) delete cx[id];
    const base = planRows({ ...plan, ...next, cx });
    next.cx = { ...plan.cx, ...Object.fromEntries(costs.map((id) => [id, lists[id].map((v, i) => (v === now[id][i] && !next.rw ? plan.cx[id]?.[i] ?? 0 : v - base[id][i]))])) };
  }
  return next;
}
/** Set one plan cell (tỷ). */
export const editCell = (plan, id, month, value) => editMany(plan, { [id]: planRows(plan)[id].map((v, i) => (i === month ? value : v)) });
/** Typed money in đồng ("3.108.000.000 đ") or short ("350 tr", "3,5 tỷ") -> tỷ, or null. Small bare numbers are refused: they are nearly always a forgotten unit. */
export function parseMoney(text) {
  const [, body, unit] = String(text).trim().toLowerCase().match(/^(.*?)\s*(tỷ|ty|triệu|trieu|tr|đ|₫|vnd)?$/), x = parseNum(body);
  if (x === null) return null;
  if (/^t[ỷy]$/.test(unit ?? '')) return x;
  if (/^tr/.test(unit ?? '')) return x / 1000;
  return x !== 0 && Math.abs(x) < 1e5 ? null : x / 1e9;
}

/** Yearly cost added by cap changes and hand edits, before tax. */
const addedCost = ({ caps, cx = {} }) => sum(caps) - CAPS0 + sum(LINES.map((l) => sum(cx[l.id] ?? []) * (l.group === 'fi' ? -1 : 1)));

// ---- Cash movements (tỷ). Investing and financing are sample data; operating cash is what is left. ----
export const CASH = { open: 21, invest: [0, 0, -1.5, 0, 0.4, -7, 0, 0, 0, -1.25, 0, 0.6], finance: [0, 0, 2.5, -0.3, -0.3, -0.3, -0.3, -0.3, 1.2, -0.3, -0.3, -0.3] };
/** Split month-end balances into the three activities, money in and money out. Months without a balance are null. */
export function flows(balance, revenue) {
  const f = { net: [], operate: [], in: [], out: [] };
  MON.forEach((i) => {
    const prev = i ? balance[i - 1] : CASH.open;
    if (balance[i] === null || prev === null) return ['net', 'operate', 'in', 'out'].forEach((k) => f[k].push(null));
    const net = balance[i] - prev, side = Math.max(0, CASH.invest[i]) + Math.max(0, CASH.finance[i]);
    f.net.push(net); f.operate.push(net - CASH.invest[i] - CASH.finance[i]); f.in.push(revenue[i] + side); f.out.push(revenue[i] + side - net);
  });
  return f;
}

/** Revenue at which the plan earns `profit`. A straight line, except where edited cost cells stop at zero. */
function revAt(profit, plan) {
  const line = PLAN.rev + (profit - PLAN.profit + (1 - TAX) * addedCost(plan)) / RATE;
  const below = -sum(LINES.filter(isCost).flatMap((l) => plan.cx?.[l.id] ?? []).filter((v) => v < 0)); // the most that stopping at zero can add
  if (!below) return line;
  const at = (rev) => sum(totals(planRows({ ...plan, rev })).net);
  let lo = Math.max(line, 1e-6), hi = lo + ((1 - TAX) * below) / RATE;
  if (at(lo) >= profit - 1e-9) return line;
  for (let n = 0; n < 50; n++) { const mid = (lo + hi) / 2; if (at(mid) < profit) lo = mid; else hi = mid; }
  return hi;
}
const NONE = Array(12).fill(0);
const fed = ({ feed = {} }) => { const rev = feed.prj?.rev ?? NONE, cost = feed.prj?.cost ?? NONE, net = MON.map((i) => (rev[i] - cost[i]) * (1 - TAX)); return { rev, cost, net, year: sum(rev), profit: sum(net) }; };
/** Revenue handed over by projects, on top of the target. */
export const feedRev = (plan) => fed(plan).year;
/** Revenue needed to reach a profit target, kept inside the allowed range. */
export const revForProfit = (profit, plan) => clamp(revAt(profit - fed(plan).profit, plan), LIMITS.rev);
/** Replace a whole revenue line with twelve numbers. Returns the changed part of the plan, or null when revenue would leave its range. */
export function setLine(plan, id, list) {
  const rows = planRows(plan), rw = Object.fromEntries(LINES.filter((l) => l.group === 'rev').map((l) => [l.id, l.id === id ? [...list] : rows[l.id]])), rev = sum(Object.values(rw).flat());
  return rev < LIMITS.rev[0] || rev > LIMITS.rev[1] ? null : { rev, rw };
}
const NET0 = totals(planRows(start())).net;

/** Vietnamese or plain number text -> number, or null when it is not a number. */
export function parseNum(text) {
  let s = String(text).trim().replace(/\s/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // 12.000 is twelve thousand
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}

const cashStatus = (x) => (x < PLAN.threshold ? 'need' : x < PLAN.tight ? 'tight' : 'ok');

export function compute(plan) {
  const { caps, rw = null, cx = {}, feed = {} } = plan, add = fed(plan), rev = plan.rev + add.year;
  const rows = { ...planRows({ rev: plan.rev, caps, rw, cx }), x1: add.rev, x2: add.cost }, t = totals(rows), capTotal = sum(caps);
  const drift = sum(t.net) - PLAN.profit, profit = PLAN.profit + (Math.abs(drift) < 1e-9 ? 0 : drift); // no rounding dust on the starting plan
  const extra = profit - PLAN.profit;
  const k = rev / PLAN.rev;
  const monthly = t.rev;
  let run = 0;
  const cum = monthly.map((m) => (run += m));
  const build = (list) => { let sofar = 0; return list.map((v) => (sofar += v)); };
  const gained = build(t.net.map((v, i) => v - NET0[i])); // profit change earned by the end of each month
  // Project profit counts as cash only until the project's own cash is handed over, so nothing is counted twice.
  const timing = build(MON.map((i) => (feed.prjCash ? feed.prjCash.in[i] - feed.prjCash.out[i] - add.net[i] : 0) + (feed.sup ? feed.sup.cost[i] - feed.sup.pay[i] : 0)));
  const cash = PLAN.cash.map((b, i) => b + gained[i] + timing[i]);
  const breakEven = Math.max(0, revAt(-add.profit, { rev: plan.rev, caps, rw, cx }) + add.year);
  const paths = {}, pathCash = {};
  for (const p of ['good', 'base', 'bad']) {
    paths[p] = PLAN.paths[p].map((v, i) => v + (i ? gained[i - 1] : 0));
    pathCash[p] = PLAN.pathCash[p] + extra;
  }
  const equity = PLAN.equity + extra;
  const customers = Math.round(PLAN.kpi.customers * k);
  const digital = Math.round(PLAN.kpi.digital * k);
  const ops = {
    sales: PLAN.ops.sales.map((v) => v * k),
    leads: PLAN.ops.leads.map((v) => Math.round(v * k)),
    people: PLAN.ops.people,
  };
  return {
    rows, t, rev, core: plan.rev, feed, profit, extra, caps, capTotal, monthly, cum, cash, breakEven, paths, pathCash, ops,
    margin: profit / rev,
    revGrowth: rev / PLAN.rev2026 - 1,
    profitGrowth: profit / PLAN.profit2026 - 1,
    margin2026: PLAN.profit2026 / PLAN.rev2026,
    cashStatus: cash.map(cashStatus),
    lowMonth: cash.indexOf(Math.min(...cash)),
    needMonths: cash.flatMap((c, i) => (c < PLAN.threshold ? [i] : [])),
    safety: (rev - breakEven) / rev, contribution: CM,
    kpi: {
      sellerA: PLAN.kpi.sellerA * k, sellerB: rev - PLAN.kpi.sellerA * k,
      customers, digital, content: customers - digital,
    },
    opsTotal: { sales: sum(ops.sales), leads: sum(ops.leads), people: sum(ops.people) },
    debt: PLAN.debt, equity, assets: PLAN.debt + equity,
    ratio: equity > 0 ? PLAN.debt / equity : null,
  };
}

/** The six cost caps, in the order of PLAN.caps. */
export const CAP_NAMES = [['📣', 'Marketing & Bán hàng'], ['🚚', 'Vận chuyển & Giao nhận'], ['👥', 'Nhân công (lương + BH)'], ['🏢', 'Quản lý doanh nghiệp'], ['🏬', 'Thuê mặt bằng & Kho'], ['🧰', 'Khác & Dự phòng']];
