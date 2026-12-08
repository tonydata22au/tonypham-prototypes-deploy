/* The Lending Desk. Reads window.LENDING (SQL results for 21 cutoffs), window.CONTENT (all words), window.SHOTS
   (the story steps) and window.STATEMENTS (the checked formulas) from data.js. The slider only looks up rows the SQL
   already produced. The few sums below are marked "display only". */
(() => {
  "use strict";
  const L = window.LENDING, C = window.CONTENT;
  if (!L || !C || !window.SHOTS || !window.STATEMENTS) {
    document.body.insertAdjacentHTML("afterbegin", "<p>web/data.js is missing or old. Run build.py to make it.</p>");
    return;
  }
  document.documentElement.classList.remove("no-js"); // the stage is drawn by script, so it shows only with script on
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const DESKTOP = "(min-width: 960px) and (min-height: 640px)";
  const MOB = L.late_mob;
  const STATE = { current: "on time", "1-30": "1 to 30 days late", "31-60": "31 to 60 days late", "61-90": "61 to 90 days late", "90+": "90+ days late" };
  const ROLL_ROWS = [["current", "On time"], ["1-30", "1–30 late"], ["31-60", "31–60 late"], ["61-90", "61–90 late"]];
  const NO_LOANS = "No loans at this cutoff.";
  const CASE_COHORT = L.case_cohort, BIG = 1000; // the detective's start month (build.py); a "big" band has 1,000 or more loans (as S-BANDS-2)
  const slider = $("#cutoff");
  let cut = L.default_cutoff;
  let caseOpen = false, savedCut = null; // the desk's detective case locks the slider at 300 and gives it back on close
  const panel = { metric: null, extra: {}, tab: "kid" };

  // ---------- formatting: every number goes through these, so no NaN or undefined reaches the page ----------
  const fin = (v) => typeof v === "number" && Number.isFinite(v);
  const pct = (v, d = 1) => (fin(v) ? (v * 100).toFixed(d) + "%" : "no data");
  const num = (v) => (fin(v) ? Math.round(v).toLocaleString("en-US") : "no data");
  const money = (m) => {
    if (!fin(m)) return "no data";
    const a = Math.abs(m);
    return (m < 0 ? "−" : "") + (a < 100 ? a.toFixed(1) : Math.round(a).toLocaleString("en-US")) + "M VND";
  };
  const pts = (v) => (fin(v) ? (v >= 0 ? "+" : "−") + Math.abs(v * 100).toFixed(1) + " points" : "no data");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const band = (s) => String(s).replace("-", "–");
  const sum = (rows, k) => rows.reduce((a, r) => a + (fin(r[k]) ? r[k] : 0), 0); // display only
  const rowsAt = (m, c = cut) => L.metrics[m][String(c)] || [];
  const allRow = (m) => rowsAt(m).find((r) => r.product === "all");
  const attrX = (o) => esc(JSON.stringify(o));

  const bestCutoff = () => {
    let best = null;
    for (const c of L.cutoffs) {
      const t = rowsAt("cutoff_tradeoff", c)[0];
      if (t && t.book_loans && (!best || t.money_kept_m > best.money_kept_m)) best = t;
    }
    return best;
  };

  // ---------- story captions: the same formats and placeholder rules as build.py (fmt, resolve, render) ----------
  // Python rounds an exact tie to even, toFixed rounds it up; match Python so the live text equals the built text.
  const roundEven = (v) => { const r = Math.round(v); return Math.abs(v % 1) === 0.5 && r % 2 ? r - 1 : r; };
  const fixed = (v, d) => {
    const exact = Math.abs(v).toFixed(60), i = exact.indexOf(".") + d + 1; // all digits of a tie (|v| >= 0.005) fit in 60
    if (exact[i] !== "5" || /[1-9]/.test(exact.slice(i + 1))) return v.toFixed(d);
    const down = exact.slice(0, i);
    return (v < 0 ? "-" : "") + (+down[down.length - 1] % 2 ? Math.abs(v).toFixed(d) : down);
  };
  function formatValue(v, format) {
    switch (format) {
      case "pct": return fixed(v * 100, 1) + "%";
      case "pct2": return fixed(v * 100, 2) + "%";
      case "pp2": return fixed(v * 100, 2) + " points";
      case "vnd_m": return fixed(v, 1) + "M VND";
      case "count": return roundEven(v).toLocaleString("en-US");
      case "score": return String(roundEven(v));
    }
    throw new Error("unknown caption format " + format);
  }
  function valueAt(spec, cutoff) { // the number a placeholder names
    const [path, format] = spec.split("|");
    if (path === "@cutoff") return cutoff;
    const v = path.split("{cutoff}").join(cutoff).split(".").reduce((node, seg) => node?.[seg], L);
    return format === "vnd_m" && path.endsWith("_vnd") ? v / 1e6 : v;
  }
  function placeholder(spec, cutoff) {
    const v = valueAt(spec, cutoff);
    return fin(v) ? formatValue(v, spec.split("|")[1]) : "no data";
  }
  const fill = (step, text, cutoff) => text.replace(/\{([a-z_0-9]+)\}/g, (_, name) => placeholder(step.placeholders[name], cutoff));
  // A step with a fixed cutoff always reads at it; a live step reads at the slider's cutoff.
  function renderCaption(step, cutoff) {
    const c = step.cutoff === "live" ? cutoff : step.cutoff;
    return { headline: fill(step, step.headline, c), caption: fill(step, step.caption, c) };
  }
  const renderCase = () => { // the detective case, as build.py wrote it into the page (checked in page_story)
    const cs = window.SHOTS.case, c = window.SHOTS.steps.find((st) => st.id === cs.step).cutoff;
    return cs.stages.map((st) => ({ id: st.id, title: fill(cs, st.title, c), text: fill(cs, st.text, c) }));
  };
  Object.assign(window, { formatValue, renderCaption, renderCase });

  $$(".chart-h").forEach((b) => { b.textContent = C[b.dataset.open].finding; }); // a chart's title states its finding
  $("#desk-h").textContent = window.SHOTS.explore.headline;
  $("#all-metrics").textContent = window.SHOTS.explore.all_metrics_label;

  // ---------- the three key numbers, each against cutoff 300 (almost everyone approved); stage and desk share them ----------
  const KN = window.SHOTS.steps.find((s) => s.key_numbers), LOW = L.cutoffs[0];
  const KPI = { approval: ["approval", "approval"], bad: ["bad_rate", "score_bands"], money: ["money_kept", "cutoff_tradeoff"] }; // [id, panel]
  function kpis(c) {
    return KN.key_numbers.map((n) => {
      const spec = KN.placeholders[n.value], base = KN.placeholders[n.compare], v = valueAt(spec, c), d = v - valueAt(base, c);
      const word = d > 0 ? "↑ higher" : d < 0 ? "↓ lower" : "= same";
      const k = { label: n.label, name: n.value, id: KPI[n.value][0], open: KPI[n.value][1], text: placeholder(spec, c), word, than: d ? "than" : "as", baseText: placeholder(base, c),
        cmp: `${word} ${d ? "than" : "as"} ${placeholder(base, c)} at cutoff ${LOW}` };
      const b = n.value === "money" && bestCutoff(), gap = b && b.money_kept_m - v;
      if (b) k.best = gap > 1e-9 ? `${formatValue(gap, "vnd_m")} below the best, cutoff ${b.cutoff}` : `the best of the ${L.cutoffs.length} cutoffs`;
      return k;
    });
  }
  const btGap = (c) => { // the largest backtest gap among big bands (display only)
    const g = rowsAt("backtest", c).filter((b) => b.loans_predicted >= BIG && b.loans_actual >= BIG).map((b) => Math.abs(b.gap));
    return g.length ? Math.max(...g) : null;
  };
  function moreTiles() { // the other eleven metrics, behind the "All 14 metrics" toggle
    const f = rowsAt("funnel")[0], u = allRow("utilization"), lo = allRow("loss"), k = rowsAt("ks")[0], gap = btGap(cut);
    const p = rowsAt("par").find((r) => r.mob === MOB), m = rowsAt("mob").find((r) => r.mob === MOB);
    const d = rowsAt("dpd_buckets").filter((r) => r.mob === MOB), v = rowsAt("vintage").find((r) => r.cohort === CASE_COHORT && r.mob === MOB);
    const cure = rowsAt("roll_rate").find((r) => r.from_state === "1-30");
    const promo = rowsAt("mix_shift").find((r) => r.view === "channel" && r.cohort === CASE_COHORT && r.segment === "promo_ads");
    return [
      { metric: "dpd_buckets", label: `Late at month ${MOB} of the loan`, value: sum(d, "loans") ? pct(sum(d.filter((r) => r.bucket >= 2), "share_of_loans")) : "no loans" },
      { metric: "vintage", label: `Start month ${CASE_COHORT}, late at month ${MOB} of the loan`, value: v && v.book_loans ? pct(v.late_30_rate) : "no loans" },
      { metric: "roll_rate", label: "Catch up from 1 to 30 days late", value: cure && cure.loans ? pct(cure.cure_rate) : "no loans" },
      { metric: "backtest", label: "Largest backtest gap, bands of 1,000+ loans", value: gap === null ? "no band that big" : formatValue(gap, "pp2") },
      { metric: "mix_shift", label: `promo_ads share of start month ${CASE_COHORT}`, value: promo ? pct(promo.share_of_cohort) : "none" },
      { metric: "funnel", label: "Loans made", value: f ? num(f.accepted) : "none" },
      { metric: "utilization", label: "Limit used", value: u && u.book_loans ? pct(u.utilization) : "no loans" },
      { metric: "par", label: `PAR 30, month ${MOB} of the loan`, value: p && p.outstanding_vnd ? pct(p.par30) : "nothing owed" },
      { metric: "mob", label: `Still owing, month ${MOB} of the loan`, value: m && m.book_loans ? num(m.active_loans) : "no loans" },
      { metric: "loss", label: "Loss rate", value: lo && lo.book_loans ? pct(lo.loss_rate) : "no loans" },
      { metric: "ks", label: "KS score power", value: k && k.book_loans && fin(k.ks) ? k.ks.toFixed(2) : "no loans" },
    ];
  }
  function renderTiles() {
    $("#kpis").innerHTML = kpis(cut).map((k) => `<button class="tile kpi" type="button" data-metric="${k.id}" data-open="${k.open}"${k.best ? ' data-kind="money"' : ""}>
      <span class="t-label">${esc(k.label)}</span><span class="t-value kpi-value">${esc(k.text)}</span><span class="kpi-cmp">${esc(k.cmp)}</span>${k.best ? `<span class="kpi-best">${esc(k.best)}</span>` : ""}</button>`).join("");
    $("#more-metrics").innerHTML = moreTiles().map((t) => `<button class="tile mini" type="button" data-metric="${t.metric}">
      <span class="t-label">${esc(t.label)}</span><span class="t-value">${esc(t.value)}</span></button>`).join("");
  }

  // ---------- SVG helpers (hand-written, sized to the box they sit in) ----------
  const STEPS = [0.005, 0.01, 0.02, 0.025, 0.05, 0.1, 0.2, 0.25, 0.5, 1];
  const scale = (v) => {
    const step = STEPS.find((s) => v <= s * 4) || 0.25;
    return { step, max: Math.max(step, Math.ceil(v / step - 1e-9) * step) };
  };
  const pctTick = (sc) => (v) => (v * 100).toFixed(Number.isInteger(+(sc.step * 100).toFixed(6)) ? 0 : 1) + "%"; // 2.5% steps need a decimal
  function yAxis(m, w, h, sc) {
    const fmt = pctTick(sc), n = Math.round(sc.max / sc.step);
    const every = Math.max(1, Math.ceil(16 / ((h - m.t - m.b) / n))); // labels at least 16px apart on short plots
    let s = "";
    for (let i = 0; i <= n; i += every) {
      const v = i * sc.step, y = (h - m.b - (v / sc.max) * (h - m.t - m.b)).toFixed(1);
      s += `<line class="grid" x1="${m.l}" x2="${w - m.r}" y1="${y}" y2="${y}"/><text class="tick" x="${m.l - 4}" y="${+y + 3}" text-anchor="end">${fmt(v)}</text>`;
    }
    return s;
  }
  function draw(box, fn) {
    if (!box) return;
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return; // hidden: drawn again when shown
    const inner = fn(w, h);
    box.innerHTML = inner ? `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="group" aria-label="Chart. Use the arrow keys to move between points and Enter to open the numbers.">${inner}</svg>` : `<p class="empty">${NO_LOANS}</p>`;
    if (inner) wire(box);
  }
  // Keyboard: one tab stop per chart (roving tabindex); arrows move, Enter or Space opens like a click.
  function rove(box, els, vertical) {
    if (!els.length) return;
    els.forEach((e, i) => e.setAttribute("tabindex", i ? "-1" : "0"));
    box.onkeydown = (ev) => {
      const cur = els.indexOf(document.activeElement);
      if (cur < 0) return;
      let to = cur;
      if (ev.key === "ArrowRight") to = Math.min(els.length - 1, cur + 1);
      else if (ev.key === "ArrowLeft") to = Math.max(0, cur - 1);
      else if (ev.key === "Home") to = 0;
      else if (ev.key === "End") to = els.length - 1;
      else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        const dir = ev.key === "ArrowDown" ? 1 : -1;
        if (typeof vertical === "number") to = Math.min(els.length - 1, Math.max(0, cur + dir * vertical));
        else { // grid: nearest element in the next row, closest column
          const r = els[cur].getBoundingClientRect(), rows = els.filter((e) => (e.getBoundingClientRect().top - r.top) * dir > 4);
          if (rows.length) {
            const near = Math.min(...rows.map((e) => Math.abs(e.getBoundingClientRect().top - r.top)));
            const row = rows.filter((e) => Math.abs(e.getBoundingClientRect().top - r.top) - near < 4);
            to = els.indexOf(row.reduce((a, b) => (Math.abs(a.getBoundingClientRect().left - r.left) <= Math.abs(b.getBoundingClientRect().left - r.left) ? a : b)));
          }
        }
      } else if ((ev.key === "Enter" || ev.key === " ") && els[cur].tagName !== "BUTTON") {
        ev.preventDefault();
        els[cur].dispatchEvent(new MouseEvent("click", { bubbles: true }));
        return;
      } else return;
      ev.preventDefault();
      els[cur].setAttribute("tabindex", "-1");
      els[to].setAttribute("tabindex", "0");
      els[to].focus();
    };
  }
  function wire(box) { // label every point from the live data, then make the chart one tab stop
    const pts = $$(".pt", box);
    pts.forEach((g) => {
      const open = g.dataset.open, x = JSON.parse(g.dataset.x || "{}");
      g.setAttribute("role", "button");
      g.setAttribute("aria-label", `${C[open].title}. ${clicked(open, x)}`);
    });
    let run = 0; // points on the first curve, so Up and Down jump to the same month on the next cohort
    const first = pts[0] && JSON.parse(pts[0].dataset.x || "{}").cohort;
    if (first !== undefined && box.closest("#ch-vintage")) while (run < pts.length && JSON.parse(pts[run].dataset.x).cohort === first) run++;
    rove(box, pts, run || 1);
  }
  // Grouped bars. groups: [{label, values: [...], data, hi}], cls: one class per series, open: metric to open.
  function bars(w, h, groups, cls, open) {
    if (!groups.length) return "";
    const sc = scale(Math.max(...groups.flatMap((g) => g.values)));
    const m = { l: 40, r: 6, t: 8, b: 20 }, gw = (w - m.l - m.r) / groups.length, n = cls.length;
    const bw = Math.min(20, (gw * 0.72) / n), ph = h - m.t - m.b;
    let s = yAxis(m, w, h, sc);
    groups.forEach((g, i) => {
      const gx = m.l + i * gw, label = gw < 64 ? String(g.label).split("-")[0] : band(g.label);
      s += `<g class="pt" data-open="${open}" data-x="${attrX(g.data)}"><rect x="${gx.toFixed(1)}" y="${m.t}" width="${gw.toFixed(1)}" height="${ph}" fill="transparent"/>`;
      g.values.forEach((v, j) => {
        const bh = (Math.max(0, v) / sc.max) * ph, x = gx + gw / 2 - (n * bw) / 2 + j * bw;
        s += `<rect class="bar ${g.hi ? "s-hi" : cls[j]}" x="${x.toFixed(1)}" y="${(h - m.b - bh).toFixed(1)}" width="${Math.max(1, bw - 1.5).toFixed(1)}" height="${bh.toFixed(1)}" rx="1.5"/>`;
      });
      s += `<text class="tick" x="${(gx + gw / 2).toFixed(1)}" y="${h - 5}" text-anchor="middle">${esc(label)}</text></g>`;
    });
    return s;
  }

  // ---------- the four charts ----------
  const VSCALE = scale(Math.max(...L.cutoffs.flatMap((c) => rowsAt("vintage", c).map((r) => r.late_30_rate)))); // one axis for all cutoffs, so the slider visibly moves the curves
  function drawVintage(w, h) {
    const rows = rowsAt("vintage");
    if (!rows.length) return "";
    const m = { l: 40, r: 8, t: 6, b: 20 }, sc = VSCALE;
    const X = (mob) => m.l + ((mob - 1) / 11) * (w - m.l - m.r);
    const Y = (v) => h - m.b - (Math.min(v, sc.max) / sc.max) * (h - m.t - m.b);
    let s = yAxis(m, w, h, sc);
    for (const mob of [1, 3, 6, 9, 12]) s += `<text class="tick" x="${X(mob).toFixed(1)}" y="${h - 4}" text-anchor="middle">${mob === 1 ? "month 1" : mob}</text>`;
    const cohorts = [...new Set(rows.map((r) => r.cohort))].sort((a, b) => (a === CASE_COHORT) - (b === CASE_COHORT) || a - b);
    for (const c of cohorts) {
      const line = rows.filter((r) => r.cohort === c).sort((a, b) => a.mob - b.mob), hi = c === CASE_COHORT ? " hi" : "";
      s += `<path class="ln${hi}" d="${line.map((r, i) => `${i ? "L" : "M"}${X(r.mob).toFixed(1)} ${Y(r.late_30_rate).toFixed(1)}`).join("")}"/>`;
      for (const r of line) {
        const x = X(r.mob).toFixed(1), y = Y(r.late_30_rate).toFixed(1);
        s += `<g class="pt" data-open="vintage" data-x="${attrX({ cohort: c, mob: r.mob })}"><circle cx="${x}" cy="${y}" r="7" fill="transparent"/><circle class="dot${hi}" cx="${x}" cy="${y}" r="${hi ? 2.8 : 1.6}"/></g>`;
      }
      const last = line.at(-1); // the one annotation: name the amber line
      if (hi && last) s += `<text class="annot" x="${(X(last.mob) - 4).toFixed(1)}" y="${(Y(last.late_30_rate) - 8).toFixed(1)}" text-anchor="end">start month ${c}</text>`;
    }
    return s;
  }
  function drawTradeoff(w, h) {
    const all = L.cutoffs.map((c) => rowsAt("cutoff_tradeoff", c)[0]).filter(Boolean);
    if (!all.length) return "";
    const lo0 = L.cutoffs[0], hi0 = L.cutoffs[L.cutoffs.length - 1];
    const m = { l: 96, r: 10, t: 4, b: 18 }, X = (c) => m.l + ((c - lo0) / (hi0 - lo0)) * (w - m.l - m.r);
    const rh = (h - m.t - m.b) / 3, cur = all.find((t) => t.cutoff === cut), best = bestCutoff();
    const lines = [
      { key: "approval_rate", label: "Approval", fmt: pct, cls: "s-acc" },
      { key: "bad_rate", label: "Bad rate", fmt: pct, cls: "s-warn" },
      { key: "money_kept_m", label: "Money kept", fmt: money, cls: "s-good" },
    ];
    let s = "";
    lines.forEach((ln, i) => {
      const vals = all.map((t) => t[ln.key]), lo = Math.min(0, ...vals), hi = Math.max(...vals);
      const top = m.t + i * rh + 6, bot = m.t + (i + 1) * rh - 6;
      const Y = (v) => bot - ((v - lo) / (hi - lo || 1)) * (bot - top);
      s += `<line class="grid" x1="${m.l}" x2="${w - m.r}" y1="${bot.toFixed(1)}" y2="${bot.toFixed(1)}"/>`;
      if (lo < 0) s += `<line class="zero" x1="${m.l}" x2="${w - m.r}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}"/>`;
      s += `<text class="lbl" x="2" y="${(top + 10).toFixed(1)}">${ln.label}</text>`;
      s += `<text class="val ${ln.cls}" x="2" y="${(top + 27).toFixed(1)}">${esc(cur && cur.book_loans ? ln.fmt(cur[ln.key]) : "no loans")}</text>`;
      s += `<path class="ln ${ln.cls}" d="${all.map((t, j) => `${j ? "L" : "M"}${X(t.cutoff).toFixed(1)} ${Y(t[ln.key]).toFixed(1)}`).join("")}"/>`;
      for (const t of all) {
        const x = X(t.cutoff).toFixed(1), y = Y(t[ln.key]).toFixed(1);
        s += `<g class="pt" data-open="cutoff_tradeoff" data-x="${attrX({ cutoff: t.cutoff, kind: "point" })}"><circle cx="${x}" cy="${y}" r="7" fill="transparent"/><circle class="dot ${ln.cls}" cx="${x}" cy="${y}" r="${t.cutoff === cut ? 4 : 1.8}"/></g>`;
      }
      if (ln.key === "money_kept_m" && best) s += `<text class="best annot" x="${X(best.cutoff).toFixed(1)}" y="${(Y(best.money_kept_m) - 7).toFixed(1)}" text-anchor="middle">best</text>`;
    });
    s += `<line class="mark" x1="${X(cut).toFixed(1)}" x2="${X(cut).toFixed(1)}" y1="${m.t}" y2="${h - m.b}"/>`;
    for (let c = lo0; c <= hi0; c += 100) s += `<text class="tick" x="${X(c).toFixed(1)}" y="${h - 4}" text-anchor="middle">${c}</text>`;
    return s;
  }
  function drawBacktest(w, h) {
    const g = rowsAt("backtest").map((b) => ({ label: b.score_band, values: [b.predicted_bad_rate, b.actual_bad_rate], data: { band: b.score_band } }));
    return bars(w, h, g, ["s-pred", "s-act"], "backtest");
  }
  function renderRoll() {
    const rows = rowsAt("roll_rate");
    const cell = (st, r, kind) => {
      if (!r || !r.loans) return '<div class="rg-cell none">no loans</div>';
      if (kind === "cure" && st === "current") return '<div class="rg-cell none">already on time</div>';
      const rate = kind === "roll" ? r.roll_rate : r.cure_rate, n = kind === "roll" ? r.rolled : r.cured;
      return `<button class="rg-cell ${kind}" type="button" style="--a:${fin(rate) ? rate.toFixed(3) : 0}" data-open="roll_rate" data-x="${attrX({ from: st, kind })}"><b><i class="sym" aria-hidden="true">${kind === "roll" ? "▲" : "●"}</i> ${pct(rate)}</b><small>${num(n)} of ${num(r.loans)}</small></button>`;
    };
    const rollBox = $("#ch-roll .plot");
    rollBox.innerHTML = '<span></span><span class="rg-h">▲ Slip one step later</span><span class="rg-h">● Back on time</span>'
      + ROLL_ROWS.map(([st, label]) => {
        const r = rows.find((x) => x.from_state === st);
        return `<span class="rg-row">${label}</span>${cell(st, r, "roll")}${cell(st, r, "cure")}`;
      }).join("");
    $$(".rg-cell:not(.none)", rollBox).forEach((b) => {
      const x = JSON.parse(b.dataset.x), label = ROLL_ROWS.find((r) => r[0] === x.from)[1];
      b.setAttribute("aria-label", `${label}, ${x.kind === "roll" ? "slip one step later" : "back on time"}. ${clicked("roll_rate", x)}`);
    });
    rove(rollBox, $$(".rg-cell:not(.none)", rollBox), "grid");
  }
  function renderCharts() {
    if ($("#charts").hidden) return;
    draw($("#ch-vintage .plot"), drawVintage);
    draw($("#ch-backtest .plot"), drawBacktest);
    draw($("#ch-tradeoff .plot"), drawTradeoff);
    renderRoll();
  }

  // ---------- the detective case (confirm, when, split, rule out, verdict): build.py writes its words into the story and
  // the desk from shots.json "case"; the desk adds one figure to the confirm stage ----------
  $('#detective .case-step[data-rca="confirm"]').insertAdjacentHTML("beforeend", `<div class="det-fig"></div><p class="det-note">Late at month ${MOB} of the loan, by start month; start month ${CASE_COHORT} in amber. Click a bar for its numbers.</p>`);
  function drawCase() { // the desk's one figure: late share by start month, start month 9 in amber
    const v = rowsAt("vintage").filter((r) => r.mob === MOB).sort((a, b) => a.cohort - b.cohort);
    draw($("#detective .det-fig"), (w, h) => bars(w, h, v.map((r) => ({ label: r.cohort, values: [r.late_30_rate], hi: r.cohort === CASE_COHORT, data: { cohort: r.cohort, mob: MOB } })), ["s-base"], "vintage"));
  }
  function renderDetective() {
    $("#detective").hidden = !caseOpen;
    $("#charts").hidden = caseOpen;
    $("#detective-start").setAttribute("aria-expanded", String(caseOpen));
    $("#detective-start").textContent = caseOpen ? "Case file open (slider locked at 300)" : "Detective: why did month 9 jump? (slider moves to 300)";
    if (!caseOpen) return;
    $("#det-intro").textContent = `${C.detective.intro} The case runs at cutoff ${L.split_cutoff}, where almost everyone is approved.`;
    drawCase();
  }

  // ---------- explain panel ----------
  function clicked(metric, x) {
    const at = `At cutoff ${cut}: `;
    switch (metric) {
      case "funnel": {
        const f = rowsAt("funnel")[0];
        return f ? at + `${num(f.visited)} visits, ${num(f.applied)} applied (${pct(f.apply_rate)}), ${num(f.approved)} approved (${pct(f.approval_rate)}), ${num(f.accepted)} took the offer (${pct(f.accept_rate)}).` : NO_LOANS;
      }
      case "approval": {
        const r = rowsAt("approval"), a = r.find((p) => p.product === "all");
        const one = (k) => { const q = r.find((z) => z.product === k); return q && q.applicants ? pct(q.approval_rate) : "none"; };
        return a && a.applicants ? at + `${pct(a.approval_rate)} approved (${num(a.approved)} of ${num(a.applicants)}). Pay later ${one("pay_later")}, cash loan ${one("cash_loan")}.` : NO_LOANS;
      }
      case "utilization": {
        const u = allRow("utilization");
        return u && u.book_loans ? at + `book loans used ${pct(u.utilization)} of their limits: ${money(u.total_used_vnd / 1e6)} of ${money(u.total_limit_vnd / 1e6)}.` : NO_LOANS;
      }
      case "dpd_buckets": {
        const d = rowsAt("dpd_buckets").filter((r) => r.mob === MOB);
        if (!sum(d, "loans")) return NO_LOANS;
        const s = (st) => { const r = d.find((z) => z.state === st); return pct(r ? r.share_of_loans : 0); };
        return at + `at month ${MOB} of the loan, ${s("31-60")} of loans are 31 to 60 days late, ${s("61-90")} are 61 to 90 and ${s("90+")} are 90+. Together, ${pct(sum(d.filter((r) => r.bucket >= 2), "share_of_loans"))} of loans are late 31+.`;
      }
      case "par": {
        const p = rowsAt("par").find((r) => r.mob === MOB);
        return p && p.outstanding_vnd ? at + `at month ${MOB} of the loan, ${money(p.outstanding_vnd / 1e6)} is owed. PAR 30 is ${pct(p.par30)}, PAR 60 is ${pct(p.par60)} and PAR 90 is ${pct(p.par90)}.` : NO_LOANS;
      }
      case "mob": {
        const r = rowsAt("mob").find((z) => z.mob === MOB);
        if (!r || !r.book_loans) return NO_LOANS;
        return at + `at month ${MOB} of the loan, ${num(r.active_loans)} of ${num(r.book_loans)} loans still owe money` + (r.active_loans ? `, ${money(r.avg_balance_vnd / 1e6)} each on average.` : ".");
      }
      case "vintage": {
        const c = x.cohort || CASE_COHORT, mob = x.mob || MOB, r = rowsAt("vintage").find((z) => z.cohort === c && z.mob === mob);
        return r && r.book_loans ? at + `loans from start month ${c}, at month ${mob} of the loan: ${num(r.late_30_loans)} of ${num(r.book_loans)} are late 31+ (${pct(r.late_30_rate)}) and ${num(r.bad_loans)} are bad (${pct(r.bad_rate)}).` : `No loans from start month ${c} at this cutoff.`;
      }
      case "roll_rate": {
        const rows = rowsAt("roll_rate");
        if (x.from) {
          const r = rows.find((z) => z.from_state === x.from);
          if (!r || !r.loans) return NO_LOANS;
          return at + (x.kind === "cure"
            ? `of ${num(r.loans)} month-to-month moves from loans ${STATE[x.from]}, ${num(r.cured)} (${pct(r.cure_rate)}) ended back on time.`
            : `of ${num(r.loans)} month-to-month moves from loans ${STATE[x.from]}, ${num(r.rolled)} (${pct(r.roll_rate)}) ended ${STATE[r.rolls_to]}.`);
        }
        return at + "share that slips one step later next month: " + rows.map((r) => `${STATE[r.from_state]} ${r.loans ? pct(r.roll_rate) : "no loans"}`).join(", ") + ".";
      }
      case "loss": {
        const l = allRow("loss");
        return l && l.book_loans ? at + `${num(l.charged_off_loans)} of ${num(l.book_loans)} loans were charged off owing ${money(l.charged_off_balance_vnd / 1e6)}. At a ${pct(L.assumptions.loss_on_charge_off, 0)} loss that is ${money(l.loss_vnd / 1e6)}, or ${pct(l.loss_rate)} of the money lent.` : NO_LOANS;
      }
      case "score_bands": {
        const r = rowsAt("score_bands"), bad = sum(r, "bad_loans"), loans = sum(r, "book_loans"); // display only: the bands hold the whole book (S-BANDS-1)
        return loans ? at + `${num(bad)} of ${num(loans)} book loans went bad (${formatValue(bad / loans, "pct")}). By score band: ` + r.map((b) => `${band(b.score_band)} ${pct(b.bad_rate)}`).join(", ") + "." : NO_LOANS;
      }
      case "ks": {
        const k = rowsAt("ks")[0];
        return k && k.book_loans && fin(k.ks) ? at + `KS is ${k.ks.toFixed(2)} on ${num(k.book_loans)} loans from start months 7 to 12. The biggest gap is at score ${num(k.ks_score)}.` : NO_LOANS;
      }
      case "backtest": {
        const r = rowsAt("backtest");
        if (!r.length) return NO_LOANS;
        const side = (rate, n) => (n ? `${pct(rate)} (${num(n)} loans)` : "no loans");
        if (x.band) {
          const b = r.find((z) => z.score_band === x.band);
          return b ? at + `band ${band(b.score_band)}: predicted ${side(b.predicted_bad_rate, b.loans_predicted)}, actual ${side(b.actual_bad_rate, b.loans_actual)}. Gap ${pts(b.gap)}.` : NO_LOANS;
        }
        return at + "predicted then actual bad rate: " + r.map((b) => `${band(b.score_band)} ${pct(b.predicted_bad_rate)} then ${pct(b.actual_bad_rate)}`).join("; ") + ".";
      }
      case "cutoff_tradeoff": {
        const c = x.cutoff || cut, t = rowsAt("cutoff_tradeoff", c)[0], pre = `At cutoff ${c}: `;
        if (!t || !t.book_loans) return pre + "no loans.";
        if (x.kind === "point") return pre + `approval ${pct(t.approval_rate)}, bad rate ${pct(t.bad_rate)}, money kept ${money(t.money_kept_m)}.`;
        return pre + `revenue ${money(t.revenue_m)} minus funding ${money(t.funding_cost_m)}, running ${money(t.running_cost_m)} and loss ${money(t.loss_m)} leaves about ${money(t.money_kept_m)} (each part rounded).`;
      }
      case "mix_shift": {
        const ms = rowsAt("mix_shift");
        const c = x.cohort || CASE_COHORT, seg = x.segment || "promo_ads";
        const r = ms.find((z) => z.view === "channel" && z.cohort === c && z.segment === seg);
        return r ? at + `${seg} in start month ${c}: ${num(r.book_loans)} loans, ${pct(r.share_of_cohort)} of that month. Their bad rate: ${pct(r.bad_rate)}.` : at + `no ${seg} loans in start month ${c}.`;
      }
    }
    return "";
  }
  const LABEL = { what: "What it is", why: "Why it matters", definition: "Exact definition" };
  const NEXT = { kid: ["real", "Next: the real version"], real: ["sql", "Next: the SQL that made it"], sql: ["rows", "Next: the rows behind it"] };
  const assumptions = () => `<section class="assume" id="assumptions" tabindex="-1"><h3>Assumptions</h3><ul>${C.assumptions.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></section>`;
  function fillSql(text) { // the same :name parameters build.py binds, with the same pattern (skips :: casts, and no lookbehind so older Safari works)
    const params = { ...L.assumptions, cutoff: cut };
    return text.replace(/(^|[^:]):([a-z_]+)\b/g, (m, pre, k) => (k in params ? pre + String(params[k]) : m)); // [^:] keeps "::int" casts
  }
  function panelBody(metric, tab) {
    const c = C[metric];
    if (tab === "kid") return `<p class="kid">${esc(c.kid)}</p>`;
    if (tab === "real") { // the hedge label once, beside who and when; the formulas word for word from statements.json
      const row = (k) => `<dt>${LABEL[k]}</dt><dd>${esc(c[k])}</dd>`;
      const formulas = window.STATEMENTS.statements.filter((st) => st.metric === metric).map((st) => `<dd><code class="formula">${esc(st.formula)}</code></dd>`).join("");
      return `<dl class="real">${row("what")}${row("why")}<dt>Who uses it, and when <span class="hedge">${esc(c.hedge_label)}</span></dt><dd>${esc(c.who)}</dd><dd>${esc(c.when)}</dd>`
        + `${row("definition")}<dt>Formula, checked by a test</dt>${formulas}</dl>` + (metric === "cutoff_tradeoff" || metric === "loss" ? assumptions() : "");
    }
    if (tab === "sql") {
      const sql = esc(fillSql(L.sql[metric])).replace(/(--.*)$/gm, '<span class="c">$1</span>');
      const usesMoney = Object.keys(L.assumptions).some((k) => L.sql[metric].includes(":" + k));
      return `<p class="note illus">Illustrative: made-up data.</p><p class="note">This is the SQL that ran, with the slider's cutoff, ${cut}, filled in${usesMoney ? ", and the values from the Assumptions card" : ""}.</p><pre class="sql"><code>${sql}</code></pre>`;
    }
    const rows = L.sample_rows[metric] || [];
    if (!rows.length) return `<p class="note illus">Illustrative: made-up data.</p><p class="note">This SQL returned no rows at the default cutoff ${L.default_cutoff}.</p>`;
    const cols = Object.keys(rows[0]);
    const cell = (v) => (typeof v === "number" ? (Number.isInteger(v) ? v.toLocaleString("en-US") : String(+v.toFixed(4))) : v == null ? "" : esc(v));
    return `<p class="note illus">Illustrative: made-up data.</p><p class="note">The first ${rows.length} rows this SQL returned at the default cutoff ${L.default_cutoff}. They stay fixed when the slider moves.</p>`
      + `<div class="rows-wrap"><table class="rows"><thead><tr>${cols.map((k) => `<th>${esc(k)}</th>`).join("")}</tr></thead><tbody>`
      + rows.map((r) => `<tr>${cols.map((k) => `<td>${cell(r[k])}</td>`).join("")}</tr>`).join("") + "</tbody></table></div>";
  }
  function welcome() {
    return '<p class="kid">Move the cutoff and watch the desk change. Every tile, point and cell opens here.</p>'
      + `<h3>Words to know</h3><dl class="gloss">${Object.entries(C.glossary).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`;
  }
  function renderPanel() {
    const { metric, extra, tab } = panel;
    $$("#panel [role=tab]").forEach((t) => { const on = t.dataset.tab === tab; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; });
    $("#panel-body").setAttribute("aria-labelledby", "tab-" + tab);
    if (!metric) {
      $("#panel-title").textContent = "Click anything to learn it";
      $("#panel-finding").textContent = "";
      $("#panel-clicked").textContent = "";
      $("#panel-body").innerHTML = welcome();
      return;
    }
    $("#panel-title").textContent = C[metric].title;
    $("#panel-finding").textContent = C[metric].finding;
    $("#panel-clicked").textContent = clicked(metric, extra);
    const next = NEXT[tab] ? `<button class="go" type="button" data-go="${NEXT[tab][0]}">${NEXT[tab][1]}</button>` : "";
    const kept = $("#panel-body").contains(document.activeElement) && document.activeElement.id; // a re-render keeps the reader's place
    $("#panel-body").innerHTML = panelBody(metric, tab) + next;
    if (kept) $("#" + kept)?.focus({ preventScroll: true });
  }
  function openPanel(metric, extra = {}, scroll = true) {
    if (!L.metrics[metric]) return; // only the 14 metrics have panel words; LENDING.sql also lists the story templates
    Object.assign(panel, { metric, extra, tab: extra.tab || "kid" });
    renderPanel();
    $("#panel-body").scrollTop = 0;
    const desktop = matchMedia(DESKTOP).matches, smooth = matchMedia("(prefers-reduced-motion: no-preference)").matches ? "smooth" : "auto";
    const target = extra.focus ? $("#" + extra.focus) : scroll && !desktop ? $("#panel") : null;
    if (target) target.scrollIntoView({ block: desktop ? "nearest" : "start", behavior: smooth });
  }
  window.openPanel = openPanel; // the one entry point every tile, point and cell uses

  // ---------- wiring ----------
  const clickedEl = $("#panel-clicked");
  function setCut(v, quiet = true) {
    if (quiet) clickedEl.setAttribute("aria-live", "off"); // slider moves must not be re-read
    cut = v;
    slider.value = String(v);
    $("#cutoff-out").textContent = String(v);
    renderTiles();
    renderCharts();
    renderDetective();
    renderPanel();
    const live = renderCaption(window.SHOTS.steps[liveFrom], v); // the live step's caption reads at the slider
    $(".step-h", steps[liveFrom]).textContent = live.headline;
    $(".step-cap", steps[liveFrom]).textContent = live.caption;
    drawLines();
    if (stageStep?.dataset.cutoff === "live") { setCutoffForStage(v); labelStage(); } // the stage follows the slider only on the live step
    if (quiet) requestAnimationFrame(() => clickedEl.setAttribute("aria-live", "polite"));
  }
  slider.addEventListener("input", () => setCut(+slider.value));
  document.addEventListener("click", (e) => {
    const el = e.target.closest("button, .pt, [data-open]");
    if (!el) return;
    if (el.id === "detective-start") {
      if (!caseOpen) savedCut = cut; // the case locks the slider at 300 and gives it back on close
      caseOpen = true;
      setCut(L.split_cutoff);
      updateLive();
      $("#det-steps h3").focus();
      openPanel("vintage", { cohort: CASE_COHORT, mob: MOB }, false);
    } else if (el.id === "detective-close") {
      caseOpen = false;
      updateLive();
      if (savedCut !== null) setCut(savedCut);
      savedCut = null;
      renderDetective();
      renderCharts();
      $("#detective-start").focus();
    } else if (el.id === "all-metrics") {
      const open = el.getAttribute("aria-expanded") !== "true";
      el.setAttribute("aria-expanded", String(open));
      $("#more-metrics").hidden = !open;
    } else if (el.classList.contains("assume-btn")) {
      openPanel("cutoff_tradeoff", { kind: "money", tab: "real", focus: "assumptions" });
    } else if (el.dataset.tab) {
      panel.tab = el.dataset.tab;
      renderPanel();
      $("#panel-body").scrollTop = 0;
    } else if (el.dataset.go) {
      panel.tab = el.dataset.go;
      renderPanel();
      $("#panel-body").scrollTop = 0;
      $(`#panel [data-tab="${el.dataset.go}"]`).focus();
    } else if (el.dataset.metric || el.dataset.open) {
      const x = el.dataset.x ? JSON.parse(el.dataset.x) : {};
      if (el.dataset.kind) x.kind = el.dataset.kind;
      openPanel(el.dataset.open || el.dataset.metric, x); // a key number names itself in data-metric and its panel in data-open
    }
  });
  $(".tabs").addEventListener("keydown", (e) => {
    const tabs = $$("#panel [role=tab]"), i = tabs.indexOf(document.activeElement);
    const to = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
    if (i < 0 || to === undefined) return;
    e.preventDefault();
    panel.tab = tabs[to].dataset.tab;
    renderPanel();
    tabs[to].focus();
    $("#panel-body").scrollTop = 0;
  });
  let raf = 0;
  addEventListener("resize", () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => { renderCharts(); drawLines(); if (caseOpen) drawCase(); });
  });

  // ---------- story: the step observer, the stage, the skip link and when the slider is live ----------
  const steps = $$("#story .step"), desk = $("#desk"), stage = $("#stage");
  const liveFrom = steps.findIndex((s) => s.dataset.cutoff === "live"); // the first step that uses the slider
  const caseStep = steps.find((s) => s.dataset.camera === "case"); // s9 locks the slider at its cutoff, as the desk's case does
  const beats = $$("#story .step, #story .case-step"); // every card the reader steps through
  let live = false, atDesk = false, skipping = false, stageStep = null, storyLock = false, lockSaved = null;

  // ---------- s8 card: each key number across every cutoff, titled, with axis words and the best cutoff for money kept.
  // It sits in the card, not on the stage: a phone stage has no room for these words at 12px beside the whole book ----------
  const tlBox = steps[liveFrom].appendChild(Object.assign(document.createElement("div"), { className: "tl-fig" }));
  tlBox.setAttribute("role", "img");
  function drawLines() {
    const w = tlBox.clientWidth, h = 104, HI = L.cutoffs.at(-1), cw = (w - 24) / 3, b = bestCutoff(), j = L.cutoffs.indexOf(cut);
    if (!w) return;
    tlBox.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${KN.key_numbers.map((n, i) => {
      const spec = KN.placeholders[n.value], vals = L.cutoffs.map((c) => valueAt(spec, c)), lo = Math.min(0, ...vals), hi = Math.max(...vals);
      const x0 = i * (cw + 12), X = (k) => (x0 + (k / (vals.length - 1)) * cw).toFixed(1), Y = (v) => (66 - ((v - lo) / (hi - lo || 1)) * 34).toFixed(1), cls = ["s-acc", "s-warn", "s-good"][i];
      return `<text class="tl-title" x="${x0}" y="12">${esc(n.label)}</text>` + (lo < 0 ? `<line class="zero" x1="${x0}" x2="${x0 + cw}" y1="${Y(0)}" y2="${Y(0)}"/><text class="tl-axis tl-zero" x="${x0}" y="${+Y(0) - 3}">0 VND</text>` : "")
        + `<path class="ln ${cls}" d="${vals.map((v, k) => `${k ? "L" : "M"}${X(k)} ${Y(v)}`).join("")}"/>` + (j >= 0 ? `<circle class="dot tl-dot ${cls}" cx="${X(j)}" cy="${Y(vals[j])}" r="4"/>` : "")
        + `<text class="tl-axis" x="${x0}" y="82">${LOW}</text><text class="tl-axis" x="${x0 + cw}" y="82" text-anchor="end">${HI}</text>`
        + (n.value === "money" && b ? `<text class="best annot tl-best" x="${X(L.cutoffs.indexOf(b.cutoff))}" y="26" text-anchor="middle">best ${b.cutoff}</text>` : "");
    }).join("")}<text class="tl-axis tl-axis-note" x="0" y="100">left: cutoff ${LOW}, right: cutoff ${HI}</text></svg>`;
    tlBox.setAttribute("aria-label", `${KN.key_numbers.map((n) => n.label).join(", ")} at every cutoff from ${LOW} to ${HI}. The dot marks cutoff ${cut}${b ? `; money kept is highest at cutoff ${b.cutoff}` : ""}.`);
  }

  // ---------- stage world: one SVG world, framed by one camera {x, y, k} ----------
  // Act 1 (close) sits on the left at zoom 4, act 2 (medium) in the middle at zoom 2, act 3 (wide) on the right at
  // zoom 1. Each frame fills the 400 x 300 viewBox at its own zoom, and its text is sized for that zoom (style.css, --k).
  // A preset {x, y, k} is the #camera transform translate(x,y) scale(k), in viewBox units.
  const VW = 400, VH = 300;
  // World rects [x, y, w, h]. The gaps keep a neighbour frame out of a tall stage's spare band. The three wide shots
  // frame the book differently: all of it (s7), all of it pulled back a little while each key number shows its line
  // across every cutoff (s8; 0.98 keeps text at 12px on a phone), and the start month 9 row with the case card (s9).
  const FRAMES = {
    loan: [0, 117.5, 100, 75], loan_score: [0, 212.5, 100, 75], loan_months: [0, 307.5, 100, 75],
    vintage: [130, -25, 200, 150], bands: [130, 165, 200, 150], roll: [130, 355, 200, 150], book: [370, 95, 400, 300],
  };
  const r3 = (v) => Math.round(v * 1000) / 1000, f2 = (v) => +v.toFixed(2);
  const fit = ([x, y, w, h]) => { const k = Math.min(VW / w, VH / h); return { x: r3(VW / 2 - k * (x + w / 2)), y: r3(VH / 2 - k * (y + h / 2)), k: r3(k) }; };
  const CAMERA_PRESETS = Object.fromEntries(Object.entries(FRAMES).map(([n, f]) => [n, fit(f)]));
  const PULL = 1 / 0.98, CASE_RECT = [0, 72, 318.67, 239]; // s8's pull-back; the case shot's rect, book-local
  CAMERA_PRESETS.tradeoff = fit([FRAMES.book[0] + 200 - 200 * PULL, FRAMES.book[1] + 150 - 150 * PULL, 400 * PULL, 300 * PULL]);
  CAMERA_PRESETS.case = fit([FRAMES.book[0] + CASE_RECT[0], FRAMES.book[1] + CASE_RECT[1], CASE_RECT[2], CASE_RECT[3]]);

  const KIND = { current: "on", "1-30": "l1", "31-60": "l2", "61-90": "l2", "90+": "bad" };
  const SEV = ["current", "1-30", "31-60", "61-90", "90+"];
  // Marks: the shape says the state as well as the colour (circle on time, diamond 1-30, triangle late, square bad).
  const poly = (pts) => "M" + pts.map(([a, b]) => `${f2(a)} ${f2(b)}`).join("L") + "Z";
  function mark(kind, x, y, r) {
    if (kind === "l1") return poly([[x, y - 1.3 * r], [x + 1.3 * r, y], [x, y + 1.3 * r], [x - 1.3 * r, y]]);
    if (kind === "l2") return poly([[x, y - 1.4 * r], [x + 1.3 * r, y + 0.85 * r], [x - 1.3 * r, y + 0.85 * r]]);
    if (kind === "bad") return poly([[x - 0.9 * r, y - 0.9 * r], [x + 0.9 * r, y - 0.9 * r], [x + 0.9 * r, y + 0.9 * r], [x - 0.9 * r, y + 0.9 * r]]);
    return `M${f2(x - r)} ${f2(y)}a${r} ${r} 0 1 0 ${f2(2 * r)} 0a${r} ${r} 0 1 0 ${f2(-2 * r)} 0Z`;
  }
  const T = (cls, x, y, s, id = "") => `<text class="${cls}" x="${f2(x)}" y="${f2(y)}"${id && ` id="${id}"`}>${esc(s)}</text>`;
  const frame = (n, body) => {
    const [x, y, w, h] = FRAMES[n], k = CAMERA_PRESETS[n].k;
    return `<g transform="translate(${x},${y})" style="--k:${k}"><rect class="frame" width="${w}" height="${h}" rx="${f2(10 / k)}"/>${body}</g>`;
  };
  const p1 = (v) => (fin(v) ? formatValue(v, "pct") : "no data");
  // Two fixed phrases keep "month" from meaning two things: "start month N" is when a loan began (its cohort), and
  // "month N of the loan" is how far into its life it is.
  const SC = L.story_cutoff, byMob = (role) => L.story.filter((r) => r.role === role).sort((a, b) => a.mob - b.mob);
  const S1 = byMob("late_then_cured"), S2 = byMob("went_bad"), LOAN = S1[0]; // LOAN: the story loan's row
  const scoreX = (s) => 34 + ((Math.min(950, Math.max(150, s)) - 150) / 800) * 360, ROW0 = 91, RH = 12.5; // the dot field

  function closeFrames() { // act 1: the loan card, its score against the cutoff, its twelve months
    const sx = (v) => 10 + ((Math.min(900, Math.max(300, v)) - 300) / 600) * 80, cx = sx(SC), mx = sx(LOAN.score);
    const mm = (m) => 6 + (m - 1) * 7.3;
    const WORD = { on: "paid", l1: "behind", l2: "late", bad: "bad" }; // a word under each month, on big stages (t2)
    const strip = (rows, y) => rows.map((r) => {
      const k = KIND[r.state] || "on";
      return `<rect class="cell ${k}" x="${f2(mm(r.mob))}" y="${y}" width="6.6" height="9" rx="1"/><path class="dot ${k}" d="${mark(k, mm(r.mob) + 3.3, y + 4.5, 1.9)}"/>${T("t2 mid mlabel", mm(r.mob) + 3.3, y + 13, WORD[k])}`;
    }).join("");
    const late = S1.filter((r) => KIND[r.state] === "l2").map((r) => r.mob), key = (k, x, y) => `<path class="dot ${k}" d="${mark(k, x + 1.6, y - 1.2, 1.3)}"/>`;
    return frame("loan", `<g data-story-loan><rect class="card-in" x="8" y="8" width="84" height="59" rx="3"/>
      ${T("t1 b", 14, 20, LOAN.product === "pay_later" ? "Pay later loan" : "Cash loan")}${T("t0", 14, 35, formatValue(LOAN.amount_vnd / 1e6, "vnd_m"))}
      ${T("t1", 14, 47, `score ${LOAN.score}`)}${T("t1", 14, 57, `start month ${LOAN.cohort}`)}${T("t2 muted", 14, 63.5, `applicant ${LOAN.applicant_id}`)}
      <circle class="ring" cx="80" cy="20" r="5"/><path class="dot on" d="${mark("on", 80, 20, 2.2)}"/></g>`)
    + frame("loan_score", `<rect class="zone-off" x="10" y="36" width="${f2(cx - 10)}" height="7" rx="1"/><rect class="zone-on" x="${f2(cx)}" y="36" width="${f2(90 - cx)}" height="7" rx="1"/>
      <line class="cutline" x1="${f2(cx)}" x2="${f2(cx)}" y1="28" y2="51"/>${T("t1 mid b", cx, 25, `cutoff ${SC}`)}
      ${T("t2 muted", 10, 50, "300")}${T("t2 muted end", 90, 50, "900")}${T("t2 muted mid", (10 + cx) / 2, 33, "turned away")}
      <g data-story-loan><circle class="ring" cx="${f2(mx)}" cy="39.5" r="4.4"/><path class="dot on" d="${mark("on", mx, 39.5, 2.2)}"/>${T("t1 mid b", mx, 58, `score ${LOAN.score}`)}</g>
      ${T(mx < 60 ? "t1 b pr" : "t1 end b pr", mx < 60 ? mx + 12 : mx - 12, 58, LOAN.score >= SC ? "approved" : "turned away")}`)
    + frame("loan_months", `<g class="s3-key">${key("on", 6, 7)}${T("t1 muted", 10.5, 7, "on time")}${key("l1", 34, 7)}${T("t1 muted", 38.5, 7, "a few days behind (1 to 30)")}
      ${key("l2", 6, 13)}${T("t1 muted", 10.5, 13, "late (31 or more days)")}${key("bad", 6, 19)}${T("t1 muted", 10.5, 19, "bad: 90 or more days, probably lost")}</g>
      <g data-story-loan>${T("t1 b", 6, 26, "our loan")}${strip(S1, 28)}</g>
      ${late.length ? T("t1 mid b am", (mm(Math.min(...late)) + mm(Math.max(...late)) + 6.6) / 2, 26, "late") : ""}
      ${T("t1 muted", 6, 46, "month 1 of the loan →")}${S1.at(-1)?.state === "current" ? T("t1 end b pr", 94, 46, "caught up") : ""}
      ${S2.length ? T("t1", 6, 54, "a second loan with a similar score") + T("t1 end b rd", 94, 54, "went bad") + strip(S2, 56) : ""}`);
  }

  function mediumFrames() { // act 2: its start month, its score band, the roll and cure grid with its path
    const V = rowsAt("vintage", SC), vs = scale(Math.max(1e-9, ...V.map((r) => r.bad_rate)));
    const VX = (m) => 24 + ((m - 1) / 11) * 150, VY = (v) => 134 - (v / vs.max) * 108;
    const line = (c) => V.filter((r) => r.cohort === c).sort((a, b) => a.mob - b.mob).map((r, i) => `${i ? "L" : "M"}${f2(VX(r.mob))} ${f2(VY(r.bad_rate))}`).join("");
    const end = V.filter((r) => r.cohort === LOAN.cohort).sort((a, b) => b.mob - a.mob)[0];
    const vintage = frame("vintage", `${T("t2 muted", 24, 14, "bad rate by month of the loan, one line per start month")}
      ${T("t1 muted end", 20, 136, "0%")}${T("t1 muted end", 20, 30, pctTick(vs)(vs.max))}
      ${T("t1 muted mid", VX(1), 146, "1")}${T("t1 muted mid", (VX(1) + VX(12)) / 2, 146, "month of the loan →")}${T("t1 muted mid", VX(12), 146, "12")}
      ${[...new Set(V.map((r) => r.cohort))].filter((c) => c !== LOAN.cohort).map((c) => `<path class="vl" d="${line(c)}"/>`).join("")}
      <g data-story-loan><path class="vl me" d="${line(LOAN.cohort)}"/>${end ? `<circle class="end-dot" cx="${f2(VX(end.mob))}" cy="${f2(VY(end.bad_rate))}" r="2.4"/>`
        + T("t1 end b halo", 192, VY(end.bad_rate) - 14, `start month ${LOAN.cohort}`) + T("t1 end b am halo", 192, VY(end.bad_rate) - 5, `${p1(end.bad_rate)} bad`) : ""}</g>`);

    const B = rowsAt("backtest", SC), bandAt = B.findIndex((b) => parseInt(b.score_band, 10) === Math.floor(LOAN.score / 100) * 100), bandRow = B[bandAt];
    const bs = scale(Math.max(1e-9, ...B.flatMap((b) => [b.predicted_bad_rate, b.actual_bad_rate])));
    const gw = 170 / Math.max(1, B.length), BX = (i) => 16 + i * gw, BY = (v) => 120 - (Math.max(0, v) / bs.max) * 92;
    // a zero bar is a real 0% (loans, none bad), told apart from a band with no loans
    const bar = (cls, x, v, n) => (v > 0 ? `<rect class="${cls}" x="${f2(x)}" y="${f2(BY(v))}" width="11" height="${f2(120 - BY(v))}"/>` : T("t1 muted mid", x + 5.5, 117, n ? "0%" : "no loans"));
    const lx = bandAt < B.length - 2 ? BX(bandAt) + gw + 6 : BX(bandAt) - 70; // the callout sits beside its band
    const bands = frame("bands", `${T("t2 muted", 16, 14, "bad rate by score band: predicted from start months 1 to 6, actual in start months 7 to 12")}
      ${B.map((b, i) => bar("pred", BX(i) + gw / 2 - 12, b.predicted_bad_rate, b.loans_predicted) + bar("act", BX(i) + gw / 2 + 1, b.actual_bad_rate, b.loans_actual)
        + (i === bandAt ? "" : T("t2 muted mid", BX(i) + gw / 2, 136, band(b.score_band)))).join("")}
      ${bandRow ? `<g data-story-loan><rect class="band-hi" x="${f2(BX(bandAt) + 1)}" y="18" width="${f2(gw - 2)}" height="123" rx="3"/>${T("t1 mid b am", BX(bandAt) + gw / 2, 136, band(bandRow.score_band))}</g>
        <rect class="pred" x="${f2(lx)}" y="28" width="6" height="6"/>${T("t1", lx + 8, 34, `predicted ${p1(bandRow.predicted_bad_rate)}`)}
        <rect class="act" x="${f2(lx)}" y="40" width="6" height="6"/>${T("t1", lx + 8, 46, `actual ${p1(bandRow.actual_bad_rate)}`)}` : ""}`);

    const R = rowsAt("roll_rate", SC), CX = [58, 128], CW = 62, RY = (i) => 28 + i * 29.5, row = (st) => ROLL_ROWS.findIndex((r) => r[0] === st);
    let grid = T("t1 mid b", CX[0] + CW / 2, 20, "slips later") + T("t1 mid b", CX[1] + CW / 2, 20, "back on time");
    ROLL_ROWS.forEach(([st], i) => {
      const r = R.find((x) => x.from_state === st), y = RY(i);
      grid += T("t1 b", 6, y + 17, st === "current" ? "on time" : band(st));
      [r?.roll_rate, st === "current" ? null : r?.cure_rate].forEach((v, j) => {
        const kind = j ? "on" : "l2";
        grid += fin(v) ? `<rect class="rc ${j ? "cure" : "roll"}" style="--a:${v.toFixed(3)}" x="${CX[j]}" y="${y}" width="${CW}" height="26" rx="2"/><path class="dot ${kind}" d="${mark(kind, CX[j] + 9, y + 13, 2.6)}"/>${T("t1 mid", CX[j] + 33, y + 17, p1(v))}`
          : `<rect class="rc none" x="${CX[j]}" y="${y}" width="${CW}" height="26" rx="2"/>`;
      });
    });
    // its path: from the 1-30 month that started its worst spell, one node per move until it is back on time
    const worst = S1.reduce((b, r, i) => (SEV.indexOf(r.state) > SEV.indexOf(S1[b].state) ? i : b), 0), nodes = [];
    let i = worst;
    while (i > 0 && S1[i - 1].state !== "current") i--;
    for (; i < S1.length - 1 && S1[i].state !== "current" && row(S1[i].state) >= 0; i++) {
      const to = S1[i + 1].state, j = to === "current" ? 1 : SEV.indexOf(to) > SEV.indexOf(S1[i].state) ? 0 : -1;
      if (j >= 0) nodes.push({ x: CX[j] + CW - 8, y: RY(row(S1[i].state)) + 13 });
    }
    const path = nodes.length ? `<g data-story-loan><path class="story-path" d="${nodes.map((n, q) => `${q ? "L" : "M"}${f2(n.x)} ${f2(n.y)}`).join("")}"/>
      ${nodes.map((n) => `<circle class="node" cx="${f2(n.x)}" cy="${f2(n.y)}" r="2.6"/>`).join("")}${T("t1 end b am halo", nodes[0].x + 4, nodes[0].y - 6, "our loan")}</g>` : "";
    return vintage + bands + frame("roll", grid + path);
  }

  const KX = [30, 143, 256]; // key number columns
  function caseView() { // s9: the late rate before and after, and the split of the rise, beside the case's start month row
    const s = L.split[0], bw = (v) => (v / Math.max(s.late_after, s.late_before)) * 100, x0 = 0, y0 = 207, p = (v) => formatValue(v, "pp2");
    // each case card lights one part (sync sets .lit): confirm the bars, when the row, split the parts, rule out the band
    // rates, verdict who applied. A class swap, so nothing animates.
    const hl = (id, y, h, x = x0 + 2, w = 293) => `<rect class="cv-hl" data-for="${id}" x="${x}" y="${f2(y)}" width="${w}" height="${f2(h)}" rx="3"/>`;
    const cohorts = rowsAt("vintage", L.split_cutoff).map((r) => r.cohort);
    const bar = (y, cls, label, v) => T("t1", x0 + 6, y, label) + `<rect class="${cls}" x="${x0 + 128}" y="${f2(y - 8)}" width="${f2(bw(v))}" height="9" rx="1.5"/>`
      + T("t1 b", x0 + 132 + bw(v), y, formatValue(v, "pct2"));
    return `<g id="case-view" style="--k:${CAMERA_PRESETS.case.k}" hidden><rect class="frame" x="${x0}" y="${y0}" width="297" height="104" rx="7"/>`
      + hl("confirm", y0 + 17, 29) + hl("split", y0 + 45, 58) + hl("rule_out", y0 + 73, 14) + hl("verdict", y0 + 59, 14)
      + hl("when", ROW0 + (CASE_COHORT - 1) * RH - 1, RH + 2, 26, 372)
      + T("t1 b", x0 + 6, y0 + 13, `late by month ${MOB} of the loan, at cutoff ${L.split_cutoff}`)
      + bar(y0 + 27, "cv-before", `start months ${Math.min(...cohorts)} to ${CASE_COHORT - 1}`, s.late_before) + bar(y0 + 41, "cv-after", `start month ${CASE_COHORT}`, s.late_after)
      + T("t1", x0 + 6, y0 + 55, `rise ${p(s.total_change)}, of which`) + T("t1 b am", x0 + 6, y0 + 69, `who applied ${p(s.mix_effect)}`)
      + T("t1", x0 + 6, y0 + 83, `each band's own rate ${p(s.rate_effect)}`) + T("t1", x0 + 6, y0 + 97, `overlap, both at once ${p(s.interaction)}`)
      + T("t1 end b am halo", 296, ROW0 + (CASE_COHORT - 1) * RH - 3, `start month ${CASE_COHORT}`, "row-label") + "</g>";
  }

  function wideFrame() { // act 3: the whole book as 400 dots on score (across) and start month (down)
    const D = 4.2, OFFS = [0, -D, D, -D / 2, D / 2], placed = [];
    for (let c = 1; c <= 12; c++) { // each dot sits on its score and steps up or down until it touches no other dot
      const cy = ROW0 + (c - 1) * RH + RH / 2, rowPts = [];
      for (const d of L.sample.filter((s) => s.cohort === c).sort((a, b) => a.score - b.score || a.applicant_id - b.applicant_id)) {
        const x = scoreX(d.score), near = rowPts.filter((p) => Math.abs(p.x - x) < D);
        const off = OFFS.find((o) => near.every((p) => Math.hypot(p.x - x, p.y - cy - o) >= D)) ?? 0;
        rowPts.push({ d, x, y: cy + off });
      }
      placed.push(...rowPts);
    }
    const storyPt = placed.find((p) => p.d.applicant_id === LOAN.applicant_id) || { x: scoreX(LOAN.score), y: ROW0 + (LOAN.cohort - 0.5) * RH };
    // the ripple: a dot's delay grows with its distance from the story loan (Motion.stagger, 3 ms per world unit)
    const stg = window.Motion?.stagger ? window.Motion.stagger(0.003) : (n) => n * 0.003;
    placed.forEach((p) => { p.dly = Math.round(stg(Math.round(Math.hypot(p.x - storyPt.x, p.y - storyPt.y)), 1000) * 1000); });
    rippleMs = Math.max(0, ...placed.map((p) => p.dly)) + 300;
    const dots = placed.sort((a, b) => (a === storyPt) - (b === storyPt)).map((p) => { // the story loan's dot is drawn last, on top
      const k = KIND[p.d.state_at_late_mob] || "on";
      return `<path class="dot ${k}${p.d.cohort === CASE_COHORT ? " focus" : ""}" data-score="${p.d.score}"${p === storyPt ? ` data-story="${LOAN.applicant_id}"` : ""} style="--dly:${p.dly}" d="${mark(k, p.x, p.y, p === storyPt ? 3.2 : 2.1)}"/>`;
    }).join("");
    const bottom = ROW0 + 12 * RH;
    // late is 31 or more days and includes bad (90 or more); a dot shows the worse one
    const LG = [["on", "on time"], ["l1", "1–30 days"], ["l2", "late 31+"], ["bad", "bad 90+, also late"]], LX = [8, 80, 172, 252];
    // the key numbers: value, label, "lower than" or "higher than" with the value at cutoff 300, and what cutoff 300 is
    return frame("book", kpis(SC).map((k, i) => `<g class="kn" data-metric="${k.id}">${T("t0", KX[i], 17, "", k.name === "money" ? "key-number" : "")}${T("t1 muted", KX[i], 31, k.label)}${T("t1 kn-cmp", KX[i], 45, "")}${T("t1 b kn-base", KX[i], 59, "")}</g>`).join("")
      + `<g class="kn">${T("t1 muted", 8, 73, `at cutoff ${LOW}, where almost everyone is approved`)}</g>`
      // axes: start month down the left (rows 1 and 12 numbered on every stage), score along the bottom
      + T("t1 muted", 2, ROW0 - 5, "start month ↓") + Array.from({ length: 12 }, (_, c) => T(c === 0 || c === 11 || c === CASE_COHORT - 1 ? "t1 muted end" : "t2 muted end", 29, ROW0 + c * RH + RH / 2 + 2.5, String(c + 1))).join("")
      + T("t1 muted", 2, bottom + 12, "score →") + [300, 500, 700, 900].map((s) => T("t1 muted mid", scoreX(s), bottom + 12, String(s))).join("")
      + `<rect id="row-hi" class="row-hi" x="30" y="${f2(ROW0 + (CASE_COHORT - 1) * RH - 0.5)}" width="368" height="${RH + 1}" rx="3" hidden/>
      <rect id="f-off" class="zone-off" x="32" y="${ROW0 - 2}" width="0" height="${12 * RH + 4}"/><g id="dots">${dots}</g>
      <line id="f-cut" class="cutline" y1="${ROW0 - 3}" y2="${bottom + 2}"/>${T("t1 b", 0, ROW0 - 5, "", "f-cut-label")}
      <g data-story-loan><circle class="ring" cx="${f2(storyPt.x)}" cy="${f2(storyPt.y)}" r="6.5"/>${T("t1 mid b halo", storyPt.x, storyPt.y - 10, "our loan", "story-label")}</g>`
      + `<g id="legend">${LG.map(([k, s], i) => `<path class="dot ${k}" d="${mark(k, LX[i] + 5, bottom + 23, 3.2)}"/>${T("t1", LX[i] + 13, bottom + 28, s)}`).join("")}`
      + T("t1 muted", 8, bottom + 42, `state at month ${MOB} of the loan`)
      // a hollow dot still shows an outcome: only made-up data has one; a real lender never sees it (reject inference)
      + `<path class="dot on" data-approved="false" d="${mark("on", 12, bottom + 51, 3.2)}"/>` + T("t1 muted", 20, bottom + 56, "turned away: a real lender usually cannot see this outcome") + "</g>"
      + caseView()); // last, so the case card sits on top of the rows and legend it covers
  }

  let rippleMs = 0, stageCut = null;
  const camera = $("#camera"), world = $("#world");
  world.insertAdjacentHTML("afterbegin", `<defs><pattern id="hatch" width="2" height="2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="hatch-bg" width="2" height="2"/><rect class="hatch-ln" width="0.9" height="2"/></pattern></defs>`);
  camera.innerHTML = closeFrames() + mediumFrames() + wideFrame();
  const dotEls = $$("#dots .dot"), knEls = $$("#camera .kn[data-metric]"), knAll = $$("#camera .kn");

  // A dot is approved (filled) when its score is at or above the cutoff, and hollow when it would be turned away.
  function setCutoffForStage(c) {
    if (c === stageCut) return;
    stageCut = c;
    let storyOk = true;
    for (const d of dotEls) {
      const ok = +d.dataset.score >= c;
      d.setAttribute("data-approved", ok);
      if (d.dataset.story) storyOk = ok;
    }
    const x = f2(scoreX(c)), lab = $("#f-cut-label");
    $("#f-cut").setAttribute("x1", x);
    $("#f-cut").setAttribute("x2", x);
    $("#f-off").setAttribute("width", f2(x - 32));
    lab.textContent = `cutoff ${c}`;
    lab.setAttribute("x", x > 300 ? x - 3 : x + 3);
    lab.setAttribute("text-anchor", x > 300 ? "end" : "start");
    $("#story-label").textContent = storyOk ? "our loan" : "turned away at this cutoff";
    kpis(c).forEach((k, i) => {
      knEls[i].querySelector(".t0").textContent = k.text;
      knEls[i].querySelector(".kn-cmp").textContent = `${k.word} ${k.than}`;
      knEls[i].querySelector(".kn-base").textContent = k.baseText;
    });
  }
  function labelStage() { // the stage's label names the shot and its cutoff; the drawing itself is hidden from screen readers
    const shotOf = window.SHOTS.steps.find((x) => x.id === stageStep.dataset.step);
    stage.setAttribute("aria-label", `${$(".step-meta span", stageStep).textContent}: ${shotOf ? shotOf.element : stageStep.dataset.camera}, at cutoff ${stageCut}`);
  }

  // ---------- camera: springs for near shots, a zoom-out-then-in path for far ones, nothing under reduced motion ----------
  const REDUCE = matchMedia("(prefers-reduced-motion: reduce)");
  const M = window.Motion?.animate ? window.Motion : null, MO = window.mojs?.Burst ? window.mojs : null; // either file may be blocked
  const cam = { x: 0, y: 0, k: 1 }, effects = new Set();
  let shot = null, jsTweens = 0, burstFx = null;
  // The motion cap counts running Web Animations plus these JS tweens (motion's camera moves, the mojs ring and burst).
  window.stageTweens = () => jsTweens;
  function track(stop, js) { // returns end(): true the first time, false once the effect was stopped or ended
    const h = { stop, js };
    effects.add(h);
    if (js) jsTweens++;
    return () => { const was = effects.delete(h); if (was && js) jsTweens--; return was; };
  }
  function stopAll() {
    for (const h of [...effects]) { effects.delete(h); if (h.js) jsTweens--; h.stop(); }
  }
  const paint = () => camera.setAttribute("transform", `translate(${r3(cam.x)},${r3(cam.y)}) scale(${r3(cam.k)})`);
  const put = (p) => { Object.assign(cam, { x: p.x, y: p.y, k: p.k }); paint(); };
  const view = (p) => [(VW / 2 - p.x) / p.k, (VH / 2 - p.y) / p.k, VW / p.k]; // [centre x, centre y, width] in world units
  const unview = ([cx, cy, w]) => ({ x: VW / 2 - (VW / w) * cx, y: VH / 2 - (VW / w) * cy, k: VW / w });
  // d3's interpolateZoom (van Wijk and Nuij, smooth and efficient zooming and panning, rho = sqrt 2): out, across, in.
  function zoomPath([x0, y0, w0], [x1, y1, w1]) {
    const R = Math.SQRT2, dx = x1 - x0, dy = y1 - y0, d2 = dx * dx + dy * dy;
    if (d2 < 1e-12) { const S = Math.log(w1 / w0) / R; return { S, at: (t) => [x0 + t * dx, y0 + t * dy, w0 * Math.exp(R * t * S)] }; }
    const d1 = Math.sqrt(d2), b = (w, sign) => (w1 * w1 - w0 * w0 + sign * 4 * d2) / (4 * w * d1), ln = (v) => Math.log(Math.sqrt(v * v + 1) - v);
    const r0 = ln(b(w0, 1)), r1 = ln(b(w1, -1)), S = (r1 - r0) / R;
    return { S, at: (t) => {
      const u = (w0 / (2 * d1)) * (Math.cosh(r0) * Math.tanh(R * t * S + r0) - Math.sinh(r0));
      return [x0 + u * dx, y0 + u * dy, (w0 * Math.cosh(r0)) / Math.cosh(R * t * S + r0)];
    } };
  }
  function setShot(name, { instant = false } = {}) {
    const to = CAMERA_PRESETS[name];
    if (!to || (name === shot && !instant)) return;
    shot = name;
    stopAll(); // a new shot interrupts any move, ripple or burst, so a fast scroll ends on the last step's preset
    $("#dots").classList.toggle("case", name === "case");
    $("#row-hi").toggleAttribute("hidden", name !== "case");
    $("#case-view").toggleAttribute("hidden", name !== "case"); // s9 shows its own numbers in place of the s7 ones
    $("#legend").toggleAttribute("hidden", name === "case"); // the case card covers it
    knAll.forEach((g) => g.toggleAttribute("hidden", name === "case"));
    if (instant || REDUCE.matches || (to.x === cam.x && to.y === cam.y && to.k === cam.k)) { put(to); if (!instant) landed(name); return; }
    if (!M) { // motion blocked: jump, and fade the world in with the browser's own animation API
      put(to);
      const a = world.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 350, easing: "ease-out" }), end = track(() => a.cancel(), false);
      a.onfinish = () => { if (end()) landed(name); };
      return;
    }
    const from = { ...cam }, v0 = view(from), v1 = view(to), kmin = Math.min(from.k, to.k);
    const far = Math.max(from.k, to.k) / kmin >= 2 || Math.hypot(v1[0] - v0[0], v1[1] - v0[1]) * kmin > VW; // zoom of 2 or more, or a pan wider than the stage
    let anim = null;
    const end = track(() => anim?.stop(), true), done = () => { if (end()) { put(to); landed(name); } };
    if (far) {
      const z = zoomPath(v0, v1);
      anim = M.animate(0, 1, { duration: Math.min(1.6, Math.max(0.7, z.S)), ease: "easeInOut", onUpdate: (t) => { Object.assign(cam, unview(z.at(t))); paint(); }, onComplete: done });
    } else {
      const o = { ...cam }; // a fresh plain {x, y, k} object each move
      anim = M.animate(o, { x: to.x, y: to.y, k: to.k }, { type: "spring", stiffness: 160, damping: 24, onUpdate: () => { Object.assign(cam, o); paint(); }, onComplete: done });
    }
  }
  // The book opens: a ripple runs out from the story loan (one animation on #dots), then one ring and burst on the key number.
  function landed(name) {
    if (name !== "book" || REDUCE.matches) return;
    const a = $("#dots").animate([{ "--ripple": 0 }, { "--ripple": rippleMs }], { duration: rippleMs }), end = track(() => a.cancel(), false);
    a.onfinish = () => { if (end()) burst(); };
  }
  function burst() {
    const key = $("#key-number");
    if (!MO || !key || REDUCE.matches) return;
    const r = key.getBoundingClientRect(), s = stage.getBoundingClientRect(), at = { left: r.left - s.left + r.width / 2, top: r.top - s.top + r.height / 2 };
    if (!burstFx) {
      const ends = [], AMBER = getComputedStyle(document.documentElement).getPropertyValue("--amber").trim(); // the token, not a copy
      burstFx = { ends, items: [
        new MO.Shape({ parent: stage, ...at, shape: "circle", fill: "none", stroke: AMBER, radius: { 14: 64 }, strokeWidth: { 5: 0 }, opacity: { 1: 0 }, duration: 650, easing: "cubic.out", onComplete: () => ends[0]?.() }),
        new MO.Burst({ parent: stage, ...at, radius: { 18: 72 }, count: 10, onComplete: () => ends[1]?.(),
          children: { shape: "line", stroke: AMBER, strokeWidth: { 3: 0 }, radius: 6, scale: { 1: 0.4 }, duration: 600, easing: "cubic.out" } }),
      ] };
      burstFx.items.forEach((f) => f.el.setAttribute("aria-hidden", "true"));
    }
    burstFx.items.forEach((f, i) => { burstFx.ends[i] = track(() => f.stop(), true); f.tune(at).replay(); });
  }
  Object.assign(window, { CAMERA_PRESETS, setShot, setCutoffForStage });
  setCutoffForStage(SC);
  setShot(steps[0].dataset.camera, { instant: true });
  function updateLive() { // hidden and disabled before the first live step; live from it through the desk
    $("#cutoff-control").hidden = !live;
    slider.disabled = !live || caseOpen || storyLock; // either case keeps its lock at 300
    $("#lock-note").hidden = !storyLock && !(caseOpen && !atDesk); // in the desk, the open case shows its own note
    $("#lock-how").textContent = storyLock ? "Leave it to play again." : "Close it in the desk to play again.";
  }
  function lockStory(on) { // entering s9 moves the slider to 300 and locks it; leaving gives the reader's cutoff back
    if (on === storyLock) return;
    storyLock = on;
    if (on) { lockSaved = cut; setCut(+caseStep.dataset.cutoff); }
    else { if (!caseOpen && lockSaved !== null) setCut(lockSaved); lockSaved = null; }
  }
  // State comes from where things are, not from the last crossing seen, so a jump (Home, End, a flick) lands right.
  // The active step is the last one whose top has passed the middle of the screen; none above the first step.
  function sync() {
    const mid = innerHeight / 2, reached = steps.filter((s) => s.getBoundingClientRect().top <= mid).pop();
    if (reached) document.body.dataset.activeStep = reached.dataset.step;
    else delete document.body.dataset.activeStep;
    steps.forEach((s) => (s === reached ? s.setAttribute("aria-current", "step") : s.removeAttribute("aria-current")));
    const beat = beats.filter((b) => b.getBoundingClientRect().top <= mid).pop(); // cards already read fade on phones
    beats.forEach((b, i) => b.toggleAttribute("data-past", i < beats.indexOf(beat)));
    const rca = (reached === caseStep && beat?.dataset.rca) || ""; // the case card being read lights its part of the s9 view
    world.dataset.rca = rca;
    $$("#world .cv-hl").forEach((r) => r.classList.toggle("lit", r.dataset.for === rca));
    stageStep = reached || steps[0]; // above the first step the stage shows the first shot
    stage.dataset.camera = stageStep.dataset.camera;
    setCutoffForStage(stageStep.dataset.cutoff === "live" ? cut : +stageStep.dataset.cutoff);
    labelStage();
    setShot(stageStep.dataset.camera);
    atDesk = skipping || desk.getBoundingClientRect().top <= mid;
    live = atDesk || steps.indexOf(reached) >= liveFrom;
    // the case holds the slider only while the desk is out of sight: once any of the desk shows, its controls are in
    // reach and keep their own cutoff (a click there must never find it reset to 300)
    // (a desk still hidden behind the pinned slider card is not in sight either)
    const ctl = $("#cutoff-control"), edge = ctl.hidden ? innerHeight : ctl.getBoundingClientRect().top;
    lockStory(!atDesk && reached === caseStep && desk.getBoundingClientRect().top > edge);
    updateLive();
  }
  // The observer fires as a step or the desk crosses the middle line; the scroll-end check catches jumps it misses.
  const io = new IntersectionObserver(() => sync(), { rootMargin: "-50% 0px -50% 0px" });
  beats.forEach((s) => io.observe(s));
  io.observe(desk);
  let scrollEnd = 0;
  addEventListener("scroll", () => { clearTimeout(scrollEnd); scrollEnd = setTimeout(() => { skipping = false; sync(); }, 120); }, { passive: true });
  $$(".assume-tag").forEach((a) => a.addEventListener("click", (e) => { // money kept's made-up costs: the desk's Assumptions card
    e.preventDefault();
    skipping = true; // the way down counts as reaching the desk, as with the skip link
    sync();
    openPanel("cutoff_tradeoff", { kind: "money", tab: "real", focus: "assumptions" });
    $("#assumptions").focus({ preventScroll: true }); // keyboard users land on the card, as the skip link lands on the desk
  }));
  $("#skip-to-desk").addEventListener("click", () => { // the link still scrolls to #desk on its own
    skipping = true; // counts as reaching the desk for the whole scroll there
    sync();
    desk.focus({ preventScroll: true });
  });

  updateLive(); // also clears a disabled state Firefox can keep across a reload
  setCut(cut);
})();
