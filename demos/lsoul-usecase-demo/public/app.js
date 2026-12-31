/* LSOUL data and AI playbook. No network: data.js and i18n.js are plain script files, so the page works from disk. */
(function () {
  "use strict";
  var D = window.DATA, I = window.I18N;
  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var PB = [
    { id: "stock", n: 1 }, { id: "customers", n: 2 }, { id: "online", n: 3 }, { id: "hub", n: 4 }
  ];
  var TABS = ["decision", "why", "stock", "customers", "online", "hub", "numbers"];
  var state = {
    tab: "decision",
    lang: /[?&]lang=vi\b/.test(location.search) ? "vi" : "en",
    launch: 6, reorder: 2,
    cell: "13", resp: 5,
    use: 30, eff: 15,
    q: "A1",
    weights: { proof: 1, readiness: 1, ease: 1, speed: 1 },
    filters: { market: "all", month: "all", category: "all" },
    open: null, step: 2
  };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };

  function t(key, vars) {
    var s = (I[state.lang] && I[state.lang][key]);
    if (s === undefined) s = I.en[key];
    if (s === undefined) return key;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split("{" + k + "}").join(vars[k]); });
    return s;
  }
  function L(o) { return o[state.lang] || o.en; }
  var nf = function (v, d) { return new Intl.NumberFormat(state.lang === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: d == null ? 0 : d }).format(v); };
  function money(v) {
    if (v == null) return "";
    if (Math.abs(v) >= 1e9) return nf(v / 1e9, 1) + " " + t("billion");
    if (Math.abs(v) >= 1e6) return nf(v / 1e6, 1) + " " + t("million");
    return nf(v, 0);
  }
  function fmt(unit, v) {
    if (v == null || !isFinite(v)) return null;
    if (unit === "pct") return nf(v * 100, 1) + "%";
    if (unit === "weeks") return nf(v, 1);
    if (unit === "vnd") return money(v);
    return nf(v, 0);
  }
  var UNITKEY = { pct: "unit_pct", weeks: "unit_weeks", units: "unit_units", vnd: "unit_vnd", vnd_order: "unit_vnd_order", days: "unit_days", customers: "unit_customers" };
  var illus = function () { return ' <span class="illus-label">' + esc(t("illus")) + "</span>"; };

  /* ---------- data helpers ---------- */
  var cache = {};
  function objs(id) {
    if (cache[id]) return cache[id];
    var m = D.metrics[id];
    cache[id] = m.rows.map(function (r) { var o = {}; m.cols.forEach(function (c, i) { o[c] = r[i]; }); return o; });
    return cache[id];
  }
  function ignored(m) {
    var out = [];
    if (m.cols.indexOf("market") < 0) out.push("market");
    if (m.cols.indexOf("month") < 0) out.push("month");
    if (m.cols.indexOf("category") < 0) out.push("category");
    return out;
  }
  function filtered(id) {
    var m = D.metrics[id], f = state.filters, rows = objs(id);
    rows = rows.filter(function (o) {
      if (f.market !== "all" && "market" in o && o.market !== f.market) return false;
      if (f.month !== "all" && "month" in o && o.month !== +f.month) return false;
      if ("category" in o) {
        if (m.cat_all) { if (o.category !== (f.category === "all" ? "ALL" : f.category)) return false; }
        else if (f.category !== "all" && o.category !== f.category) return false;
      }
      return true;
    });
    if (m.snapshot && rows.length) {
      var top = Math.max.apply(null, rows.map(function (o) { return o.month; }));
      rows = rows.filter(function (o) { return o.month === top; });
    }
    return rows;
  }
  function agg(m, rows) {
    if (!rows.length) return null;
    var num = 0, den = 0, mx = -Infinity;
    rows.forEach(function (o) { num += o.num; den += (o.den || 0); if (o.num > mx) mx = o.num; });
    if (m.agg === "ratio") return den > 0 ? num / den : null;
    if (m.agg === "max") return mx;
    return num;
  }
  function tile(id) {
    var m = D.metrics[id], rows = filtered(id);
    if (m.tile_where) rows = rows.filter(function (o) { return Object.keys(m.tile_where).every(function (k) { return o[k] === m.tile_where[k]; }); });
    return { value: agg(m, rows), empty: !rows.length };
  }
  function groupLabel(by, v) {
    if (by === "month") return t("month_n", { n: v });
    if (by === "market") return t("market_" + v);
    if (by === "category") return t("cat_" + v);
    if (by === "cell") return t("rfm_cell", { r: v[0], f: v[1] });
    if (by === "reason") return t("reason_" + v);
    if (by === "advised") return t("adv_" + v);
    if (by === "source") return t("src_" + v);
    return String(v);
  }
  function groups(id) {
    var m = D.metrics[id], rows = filtered(id), by = m.by;
    if (m.chart_not) rows = rows.filter(function (o) { return Object.keys(m.chart_not).every(function (k) { return o[k] !== m.chart_not[k]; }); });
    if (m.mode === "funnel") {
      var v = 0, w = 0, c = 0, o2 = 0;
      rows.forEach(function (o) { v += o.den; w += o.viewed; c += o.carted; o2 += o.num; });
      return rows.length ? [[t("fn_visits"), v], [t("fn_views"), w], [t("fn_carts"), c], [t("fn_orders"), o2]] : [];
    }
    var map = {}, order = [];
    rows.forEach(function (o) { var k = o[by]; if (!(k in map)) { map[k] = []; order.push(k); } map[k].push(o); });
    order.sort(function (a, b) { return (typeof a === "number" && typeof b === "number") ? a - b : String(a) < String(b) ? -1 : 1; });
    var total = rows.reduce(function (s, o) { return s + o.num; }, 0);
    return order.map(function (k) {
      var g = map[k], val = agg(m, g);
      if (m.mode === "share") val = total ? g.reduce(function (s, o) { return s + o.num; }, 0) / total : null;
      return [groupLabel(by, k), val];
    });
  }

  /* ---------- small view builders ---------- */
  function barTable(caption, rows, unit, opts) {
    opts = opts || {};
    var max = Math.max.apply(null, rows.map(function (r) { return r[1] == null ? 0 : r[1]; }).concat([0.000001]));
    var body = rows.map(function (r) {
      var w = r[1] == null ? 0 : Math.max(0, r[1] / max * 100);
      var shown = r[1] == null ? "—" : (opts.format ? opts.format(r[1]) : fmt(unit, r[1]));
      return "<tr><th scope=\"row\">" + esc(r[0]) + "</th><td class=\"track\" aria-hidden=\"true\"><i style=\"width:" + w.toFixed(1) + "%\"></i></td><td class=\"num\">" + esc(shown) + "</td></tr>";
    }).join("");
    var hi = rows.slice().sort(function (a, b) { return (b[1] || 0) - (a[1] || 0); })[0];
    var sum = hi ? hi[0] + ": " + (opts.format ? opts.format(hi[1]) : fmt(unit, hi[1])) : "";
    return "<figure data-chart class=\"chart\" style=\"margin:0\"><table class=\"bars\"><caption>" + esc(caption) + illus() + "</caption><tbody>" + body + "</tbody></table><p class=\"sr\">" + esc(sum) + "</p></figure>";
  }
  function cardHtml(c) {
    var lab = L(c.display_label);
    var head = c.scope === "peer" ? "<h4>" + esc(L(c.subject)) + " · " + esc(L(c.topic)) + "</h4>" : "";
    var why = L(c.editorial_reason);
    return "<div class=\"card\" data-prime=\"" + c.prime + "\">" + head + "<p>" + esc(L(c.wording)) + "</p>" +
      "<span class=\"tag t" + c.display_score + "\">" + esc(lab) + "</span> " +
      "<span class=\"small\">" + esc(t("run_status")) + ": " + esc(t("status_" + c.run_status)) + "</span>" +
      (why ? "<p class=\"small\">" + esc(t("why_label")) + ": " + esc(why) + "</p>" : "") + "</div>";
  }
  function claims(pb, scope) { return D.contract.claims.filter(function (c) { return c.playbook === pb && c.scope === scope; }); }
  function animateIn(el) {
    if (REDUCED || !window.Motion || !el) return;
    try { window.Motion.animate(el, { opacity: [0, 1], transform: ["translateY(8px)", "translateY(0px)"] }, { duration: 0.35 }); } catch (e) { /* motion is decoration only */ }
    $$("tbody .track i", el).forEach(function (i, k) {
      try { window.Motion.animate(i, { transform: ["scaleX(0)", "scaleX(1)"] }, { duration: 0.5, delay: 0.04 * k }); } catch (e) { /* decoration only */ }
    });
  }

  /* ---------- decision and story ---------- */
  function renderDecision() {
    var S = D.story;
    $("#lede").textContent = t("lede", { a: S.a_name, b: S.b_name, u: nf(S.b_units) });
    $("#ask").innerHTML = "<h2>" + esc(t("ask_h")) + "</h2><dl class=\"ask\">" + ["test", "owner", "review", "go", "stop"].map(function (k) {
      return "<dt>" + esc(t("ask_" + k + "_l")) + "</dt><dd>" + esc(t("ask_" + k)) + "</dd>";
    }).join("") + "</dl>";
    $("#faq").innerHTML = [1, 2, 3].map(function (n) {
      return "<details><summary>" + esc(t("qa" + n + "_q")) + "</summary><p>" + esc(t("qa" + n + "_a")) + "</p>" + (n === 1 ? "<div class=\"cards\" id=\"hero-claims\"></div>" : "") + "</details>";
    }).join("");
    $("#hero-claims").innerHTML = claims("hero", "lsoul").map(cardHtml).join("");
  }
  function lineChart(a, b) {
    var W = 520, H = 220, P = 34, max = Math.max.apply(null, a.concat(b).concat([1]));
    var x = function (i, n) { return P + (W - P - 10) * i / (n - 1); }, y = function (v) { return H - 26 - (H - 40) * v / max; };
    var path = function (s) { return s.map(function (v, i) { return (i ? "L" : "M") + x(i, s.length).toFixed(1) + " " + y(v).toFixed(1); }).join(""); };
    var S = D.story;
    var sum = S.a_name + ": " + a[a.length - 1] + " / " + S.b_name + ": " + b[b.length - 1];
    var rows = a.map(function (v, i) { return "<tr><th scope=\"row\">" + (i + 1) + "</th><td class=\"num\">" + v + "</td><td class=\"num\">" + b[i] + "</td></tr>"; }).join("");
    return "<figure data-chart class=\"chart\" style=\"margin:0\"><figcaption><b>" + esc(t("stage_v1")) + "</b>" + illus() + "</figcaption>" +
      "<svg viewBox=\"0 0 " + W + " " + H + "\" width=\"100%\" role=\"img\" aria-label=\"" + esc(t("stage_v1") + ". " + sum) + "\">" +
      "<line x1=\"" + P + "\" y1=\"" + y(0) + "\" x2=\"" + (W - 10) + "\" y2=\"" + y(0) + "\" stroke=\"#bbb\"/>" +
      "<text x=\"4\" y=\"" + (y(max) + 4) + "\" font-size=\"11\" fill=\"#5e5e5e\">" + max + "</text>" +
      "<path d=\"" + path(a) + "\" fill=\"none\" stroke=\"#7a2e4d\" stroke-width=\"2.5\"/>" +
      "<path d=\"" + path(b) + "\" fill=\"none\" stroke=\"#2b2b2b\" stroke-width=\"2.5\" stroke-dasharray=\"6 4\"/>" +
      "<text x=\"" + P + "\" y=\"" + (H - 6) + "\" font-size=\"11\" fill=\"#5e5e5e\">" + esc(t("week")) + " 1</text><text x=\"" + (W - 10) + "\" text-anchor=\"end\" y=\"" + (H - 6) + "\" font-size=\"11\" fill=\"#5e5e5e\">" + esc(t("week")) + " 52</text></svg>" +
      "<p class=\"small\"><span style=\"color:#7a2e4d\">━</span> " + esc(S.a_name) + " &nbsp; <span>╌╌</span> " + esc(S.b_name) + "</p>" +
      "<details><summary>" + esc(t("p_table")) + "</summary><table><thead><tr><th>" + esc(t("week")) + "</th><th class=\"num\">" + esc(S.a_name) + "</th><th class=\"num\">" + esc(S.b_name) + "</th></tr></thead><tbody>" + rows + "</tbody></table></details></figure>";
  }
  function stageView(n) {
    var S = D.story;
    if (n === 0) return lineChart(S.a_series, S.b_series);
    if (n === 1) return barTable(t("stage_v2"), ["size", "colour", "changed mind", "fault"].map(function (r) { return [t("reason_" + r), S.ex_reasons[r]]; }), "units");
    if (n === 2) return barTable(t("stage_v3"), S.marketA, "units");
    return barTable(t("stage_v4"), Object.keys(S.lost_by_market).map(function (k) { return [t("market_" + k), S.lost_by_market[k]]; }), "units", { format: function (v) { return nf(v, 1); } });
  }
  function showStage(n, animate) {
    var st = $("#stage");
    st.innerHTML = "<div class=\"stage-view\">" + stageView(n) + "</div>";
    if (animate) animateIn(st.firstChild);
  }
  function renderStory() {
    var texts = [t("story_s1"), t("story_s2", { p: D.story.ex_size_pct }), t("story_s3"), t("story_s4")];
    $("#steps").innerHTML = texts.map(function (x, i) { return "<button type=\"button\" class=\"step\" data-step=\"" + i + "\">" + esc(t("story_b" + (i + 1))) + "</button>"; }).join("");
    function sync() {
      $$(".step").forEach(function (b, i) { b.setAttribute("aria-pressed", String(i === state.step)); });
      $("#story-text").textContent = texts[state.step];
    }
    $$(".step").forEach(function (b, i) { b.addEventListener("click", function () { state.step = i; sync(); showStage(i, true); }); });
    sync(); showStage(state.step, false);
  }

  /* ---------- playbooks ---------- */
  function proofSummary(pb) {
    var peers = claims(pb, "peer");
    return t("proof_sum", { list: [3, 2, 1, 0].map(function (sc) {
      var n = peers.filter(function (c) { return c.display_score === sc; }).length;
      return n ? t("prf_" + sc, { n: n }) : "";
    }).filter(Boolean).join(", ") });
  }
  function playbookShell(p) {
    var line = function (k) { return "<p><b>" + esc(t(k + "_h")) + ":</b> " + esc(t("p" + p.n + "_" + k)) + "</p>"; };
    var lsoul = claims(p.id, "lsoul").map(cardHtml).join("") || ("<div class=\"card\"><p>" + esc(t("p4_lsoul_none")) + "</p></div>");
    return "<div id=\"pb-" + p.id + "\"><h2 id=\"h-" + p.id + "\">" + esc(t("p" + p.n + "_head")) + "</h2>" +
      "<div class=\"panel-grid\"><div class=\"controls\" id=\"ctl-" + p.id + "\"></div><div id=\"res-" + p.id + "\" aria-live=\"polite\"></div></div>" +
      line("first") + line("need") +
      "<details class=\"proof\"><summary>" + esc(proofSummary(p.id)) + "</summary>" +
      "<h3>" + esc(t("peer_h")) + "</h3><div class=\"cards\">" + claims(p.id, "peer").map(cardHtml).join("") + "</div>" +
      "<h3>" + esc(t("lsoul_h")) + "</h3><div class=\"cards\">" + lsoul + "</div></details></div>";
  }
  function slider(id, label, min, max, step, val, suffix) {
    return "<label for=\"" + id + "\">" + esc(label) + ": <output id=\"" + id + "-o\">" + val + suffix + "</output></label><input type=\"range\" id=\"" + id + "\" min=\"" + min + "\" max=\"" + max + "\" step=\"" + step + "\" value=\"" + val + "\">";
  }
  function wire(id, key, suffix, fn) {
    var el = $("#" + id);
    el.addEventListener("input", function () { state[key] = +el.value; $("#" + id + "-o").textContent = el.value + suffix; fn(); });
  }
  function resetBtn(id) { return "<p><button type=\"button\" id=\"" + id + "\">" + esc(t("reset")) + "</button></p>"; }

  function ctlStock() {
    $("#ctl-stock").innerHTML = slider("launch", t("wi_launch"), 2, 20, 1, state.launch, "") + slider("reorder", t("wi_reorder"), 1, 6, 1, state.reorder, "") +
      "<p class=\"small\">" + esc(t("wi_note")) + "</p>" + resetBtn("reset-stock");
    wire("launch", "launch", "", resStock); wire("reorder", "reorder", "", resStock);
    $("#reset-stock").addEventListener("click", function () { state.launch = 6; state.reorder = 2; ctlStock(); resStock(); });
  }
  function resStock() {
    var g = D.whatif.grid[state.launch + "|" + state.reorder], locs = D.whatif.locations;
    var sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
    var rows = locs.map(function (l, i) { return [l.name, g.lost_days[i]]; });
    $("#res-stock").innerHTML = "<div class=\"result\"><b>" + esc(t("wi_total")) + "</b><br>" + esc(t("wi_lost")) + ": <b id=\"stock-lost\">" + nf(sum(g.lost_days)) + "</b><br>" + esc(t("wi_left")) + ": <b id=\"stock-left\">" + nf(sum(g.leftover)) + "</b></div>" +
      barTable(t("wi_lost"), rows, "units");
  }
  function cellStats(cell) {
    var n = objs("M08").filter(function (o) { return o.cell === cell; }).reduce(function (s, o) { return s + o.num; }, 0);
    var r = objs("M09").filter(function (o) { return o.cell === cell && o.category === "ALL"; });
    var sp = r.reduce(function (s, o) { return s + o.num; }, 0), cu = r.reduce(function (s, o) { return s + o.den; }, 0);
    return { n: n, avg: cu ? sp / cu : 0 };
  }
  function ctlCustomers() {
    var scale = [t("rfm_low"), t("rfm_mid"), t("rfm_high")];
    var html = "<h3 id=\"rfm-h\">" + esc(t("rfm_pick")) + "</h3><div class=\"grid3\" role=\"radiogroup\" aria-labelledby=\"rfm-h\"><span class=\"ax\"></span>";
    [1, 2, 3].forEach(function (f) { html += "<span class=\"ax\">" + esc(t("rfm_freq")) + " " + scale[f - 1] + "</span>"; });
    [3, 2, 1].forEach(function (r) {
      html += "<span class=\"ax\">" + esc(t("rfm_recent")) + " " + scale[r - 1] + "</span>";
      [1, 2, 3].forEach(function (f) {
        var c = "" + r + f, s = cellStats(c);
        html += "<button type=\"button\" role=\"radio\" aria-checked=\"" + (state.cell === c) + "\" class=\"" + (state.cell === c ? "on" : "") + "\" data-cell=\"" + c + "\" aria-label=\"" + esc(t("rfm_cell", { r: r, f: f }) + ", " + nf(s.n) + " " + t("unit_customers")) + "\">" + nf(s.n) + (c === "13" ? "<small>" + esc(t("rfm_default")) + "</small>" : "") + "</button>";
      });
    });
    html += "</div>" + slider("resp", t("rfm_resp"), 0, 20, 1, state.resp, "%") + resetBtn("reset-cust");
    $("#ctl-customers").innerHTML = html;
    wire("resp", "resp", "%", resCust);
    $$("#ctl-customers [data-cell]").forEach(function (b) {
      b.addEventListener("click", function () { state.cell = b.getAttribute("data-cell"); ctlCustomers(); resCust(); var again = $("#ctl-customers [data-cell=\"" + state.cell + "\"]"); if (again) again.focus(); });
    });
    $("#reset-cust").addEventListener("click", function () { state.cell = "13"; state.resp = 5; ctlCustomers(); resCust(); });
  }
  function resCust() {
    var s = cellStats(state.cell), back = s.n * state.resp / 100, val = back * s.avg;
    $("#res-customers").innerHTML = "<div class=\"result\"><p>" + esc(t("rfm_cell", { r: state.cell[0], f: state.cell[1] })) + illus() + "</p><table><tbody>" +
      "<tr><th scope=\"row\">" + esc(t("rfm_n")) + "</th><td class=\"num\">" + nf(s.n) + "</td></tr>" +
      "<tr><th scope=\"row\">" + esc(t("rfm_back")) + "</th><td class=\"num\" id=\"cust-back\">" + nf(back) + "</td></tr>" +
      "<tr><th scope=\"row\">" + esc(t("rfm_avg")) + "</th><td class=\"num\">" + money(s.avg) + "</td></tr>" +
      "<tr><th scope=\"row\">" + esc(t("rfm_val")) + "</th><td class=\"num\" id=\"cust-val\">" + money(val) + "</td></tr></tbody></table></div>";
  }
  function ctlOnline() {
    $("#ctl-online").innerHTML = slider("use", t("sz_use"), 0, 80, 10, state.use, "%") + slider("eff", t("sz_eff"), 0, 30, 5, state.eff, "%") +
      "<p class=\"small\">" + esc(t("sz_note")) + "</p>" + resetBtn("reset-online");
    wire("use", "use", "%", resOnline); wire("eff", "eff", "%", resOnline);
    $("#reset-online").addEventListener("click", function () { state.use = 30; state.eff = 15; ctlOnline(); resOnline(); });
  }
  function resOnline() {
    var m = D.metrics.M11, f = { v: 0, w: 0, c: 0, o: 0 };
    m.rows.forEach(function (r) { f.v += r[3]; f.w += r[4]; f.c += r[5]; f.o += r[2]; });
    var S = D.size.size_exchanges, withA = S * (1 - state.use / 100 * state.eff / 100);
    $("#res-online").innerHTML = barTable(t("fn_h"), [[t("fn_visits"), f.v], [t("fn_views"), f.w], [t("fn_carts"), f.c], [t("fn_orders"), f.o]], "units") +
      "<div class=\"result\"><table><tbody><tr><th scope=\"row\">" + esc(t("sz_now")) + "</th><td class=\"num\" id=\"size-now\">" + nf(S) + "</td></tr>" +
      "<tr><th scope=\"row\">" + esc(t("sz_with")) + "</th><td class=\"num\" id=\"size-with\">" + nf(withA) + "</td></tr></tbody></table>" + illus() + "</div>";
  }
  var QCOLS = { product: "col_product", location: "col_location", days_with_lost_units: "col_days", market: "col_market", units: "col_units", top_product: "col_top",
    customers: "col_customers", spend_vnd: "col_spend", channel: "col_channel", vnd_per_order: "col_vnd_order", attributed_orders: "col_orders", size_share_pct: "col_share", exchanges: "col_exchanges" };
  function ctlHub() {
    var fresh = {}; D.metrics.M14.rows.forEach(function (r) { fresh[r[0]] = r[1]; });
    var srcs = Object.keys(fresh).sort().map(function (s) { return "<li>" + esc(t("src_" + s)) + ": <b>" + nf(fresh[s]) + "</b> " + esc(t("hub_days")) + "</li>"; }).join("");
    var qs = ["A1", "A2", "A3", "A4", "A5"].map(function (q) {
      return "<button type=\"button\" data-q=\"" + q + "\" class=\"" + (state.q === q ? "on" : "") + "\" aria-pressed=\"" + (state.q === q) + "\">" + esc(t("a_q" + q[1])) + "</button>";
    }).join("");
    $("#ctl-hub").innerHTML = "<h3>" + esc(t("hub_h")) + "</h3><div class=\"hubmap\"><ul>" + srcs + "</ul><span class=\"arrow\" aria-hidden=\"true\">→</span><div class=\"hubnode\">" + esc(t("hub_hub")) + "</div></div>" +
      "<h3>" + esc(t("hub_ask")) + "</h3><div style=\"display:grid;gap:8px\">" + qs + "</div>";
    $$("#ctl-hub [data-q]").forEach(function (b) {
      b.addEventListener("click", function () { state.q = b.getAttribute("data-q"); ctlHub(); resHub(); var again = $("#ctl-hub [data-q=\"" + state.q + "\"]"); if (again) again.focus(); });
    });
  }
  function resHub() {
    var a = D.assistant[state.q];
    var head = a.cols.map(function (c, i) { return "<th scope=\"col\"" + (a.rows.some(function (r) { return typeof r[i] === "number"; }) ? " class=\"num\"" : "") + ">" + esc(t(QCOLS[c] || "col_units")) + "</th>"; }).join("");
    var body = a.rows.map(function (r) {
      return "<tr>" + r.map(function (v, i) {
        var isNum = typeof v === "number";
        return "<td" + (isNum ? " class=\"num\"" : "") + ">" + esc(isNum ? nf(v, a.cols[i] === "size_share_pct" ? 1 : 0) : v) + "</td>";
      }).join("") + "</tr>";
    }).join("");
    $("#res-hub").innerHTML = "<div class=\"result\"><p><b>" + esc(t("a_q" + state.q[1])) + "</b>" + illus() + "</p><table><thead><tr>" + head + "</tr></thead><tbody>" + body + "</tbody></table>" +
      (state.q === "A5" ? "<p class=\"small\" id=\"a5-note\">" + esc(t("a_obs")) + "</p>" : "") +
      "<details><summary>" + esc(t("a_sql")) + "</summary><pre>" + esc(a.sql) + "</pre></details></div>";
  }
  var CTL = { stock: [ctlStock, resStock], customers: [ctlCustomers, resCust], online: [ctlOnline, resOnline], hub: [ctlHub, resHub] };
  function renderPlaybooks() {
    PB.forEach(function (p) { $("#panel-" + p.id).innerHTML = playbookShell(p); CTL[p.id][0](); CTL[p.id][1](); });
  }

  /* ---------- roadmap ---------- */
  function roadmapScore(p, w) {
    var cs = claims(p.id, "peer"), proof = cs.reduce(function (s, c) { return s + c.display_score; }, 0) / cs.length;
    return { proof: proof, total: w.proof * proof + w.readiness * p.readiness + w.ease * p.ease + w.speed * p.speed };
  }
  function equalScore(id) {
    return nf(roadmapScore(D.roadmap.playbooks.filter(function (p) { return p.id === id; })[0], { proof: 1, readiness: 1, ease: 1, speed: 1 }).total, 2);
  }
  function treeHtml() {
    var li = ["customers", "stock", "online"].map(function (id, i) {
      return "<li" + (id === "stock" ? " class=\"pick\"" : "") + ">" + esc(t("tree_" + (i + 1))) + "<b>" + esc(t("tab_" + id)) + "</b></li>";
    }).join("");
    return "<figure class=\"tree\"><figcaption>" + esc(t("tree_q")) + "</figcaption><ol id=\"tree\">" + li + "</ol><p id=\"tree-base\">" + esc(t("tree_base")) + "</p><p class=\"small\">" + esc(t("tree_out")) + "</p></figure>";
  }
  function renderRoadmap() {
    var w = state.weights;
    var rows = D.roadmap.playbooks.map(function (p) {
      var sc = roadmapScore(p, w);
      return { id: p.id, n: PB.filter(function (x) { return x.id === p.id; })[0].n, proof: sc.proof, p: p, total: sc.total };
    });
    rows.sort(function (a, b) { return b.total - a.total || b.proof - a.proof || a.n - b.n; });
    var wk = { proof: "road_proof", readiness: "road_ready", ease: "road_ease", speed: "road_speed" };
    var wi = Object.keys(wk).map(function (k) {
      return "<label>" + esc(t("road_weight")) + " · " + esc(t(wk[k])) + "<input type=\"number\" min=\"0\" max=\"5\" step=\"1\" data-w=\"" + k + "\" value=\"" + w[k] + "\"></label>";
    }).join(" ");
    var body = rows.map(function (r, i) {
      return "<tr data-pb=\"" + r.id + "\"><td class=\"num\">" + (i + 1) + "</td><th scope=\"row\">" + esc(t("p" + r.n + "_title")) + (r.id === "hub" ? " <span class=\"tag\">" + esc(t("road_base")) + "</span>" : "") + "</th><td class=\"num\">" + nf(r.proof, 2) + "</td><td class=\"num\">" + r.p.readiness + "</td><td class=\"num\">" + r.p.ease + "</td><td class=\"num\">" + r.p.speed + "</td><td class=\"num\"><b>" + nf(r.total, 2) + "</b></td><td>" + esc(L(r.p.reason)) + "</td></tr>";
    }).join("");
    $("#roadmap").innerHTML = "<h2 id=\"road-h\">" + esc(t("road_h")) + "</h2><p id=\"why-reason\">" + esc(t("why_reason", { c: equalScore("customers"), s: equalScore("stock") })) + "</p>" + treeHtml() + "<div class=\"filters\">" + wi + "</div>" +
      "<div class=\"road-table\" role=\"region\" aria-labelledby=\"road-h\" tabindex=\"0\"><table><thead><tr><th class=\"num\">" + esc(t("road_rank")) + "</th><th></th><th class=\"num\">" + esc(t("road_proof")) + "</th><th class=\"num\">" + esc(t("road_ready")) + "</th><th class=\"num\">" + esc(t("road_ease")) + "</th><th class=\"num\">" + esc(t("road_speed")) + "</th><th class=\"num\">" + esc(t("road_total")) + "</th><th>" + esc(t("road_why")) + "</th></tr></thead><tbody>" + body + "</tbody></table></div><p>" + esc(t("road_note")) + illus() + "</p>";
    $$("#roadmap [data-w]").forEach(function (i) {
      i.addEventListener("change", function () {
        var k = i.getAttribute("data-w");
        state.weights[k] = Math.max(0, Math.min(5, Math.round(+i.value || 0)));
        renderRoadmap();
        var again = $("#roadmap [data-w=\"" + k + "\"]"); if (again) again.focus();
      });
    });
  }

  /* ---------- dashboard ---------- */
  var MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], CATS = ["clothing", "shoes", "bags", "other"], MKTS = ["A", "B", "C"];
  function stmt(id) { return D.statements.statements.filter(function (s) { return s.metric === id; })[0]; }
  function opts(vals, cur, label) { return vals.map(function (v) { return "<option value=\"" + v + "\"" + (String(cur) === String(v) ? " selected" : "") + ">" + esc(label(v)) + "</option>"; }).join(""); }
  function renderDashboard() {
    var f = state.filters;
    $("#dashboard").innerHTML = "<h2 id=\"dash-h\">" + esc(t("dash_h")) + "</h2><p>" + esc(t("dash_note")) + illus() + "</p>" +
      "<div class=\"filters\"><label>" + esc(t("f_market")) + "<select id=\"f-market\"><option value=\"all\">" + esc(t("f_all_m")) + "</option>" + opts(MKTS, f.market, function (v) { return t("market_" + v); }) + "</select></label>" +
      "<label>" + esc(t("f_month")) + "<select id=\"f-month\"><option value=\"all\">" + esc(t("f_all_mo")) + "</option>" + opts(MONTHS, f.month, function (v) { return t("month_n", { n: v }); }) + "</select></label>" +
      "<label>" + esc(t("f_category")) + "<select id=\"f-category\"><option value=\"all\">" + esc(t("f_all_c")) + "</option>" + opts(CATS, f.category, function (v) { return t("cat_" + v); }) + "</select></label>" +
      "<button type=\"button\" id=\"f-reset\">" + esc(t("f_reset")) + "</button></div><div class=\"dash\"><div class=\"tiles\" id=\"tiles\"></div><div id=\"dpanel\"></div></div>";
    ["market", "month", "category"].forEach(function (k) { $("#f-" + k).addEventListener("change", function (e) { state.filters[k] = e.target.value; renderTiles(); renderPanel(false); }); });
    $("#f-reset").addEventListener("click", function () { state.filters = { market: "all", month: "all", category: "all" }; renderDashboard(); });
    renderTiles(); renderPanel(false);
  }
  function emptyText(id) { return t("e_" + id) !== "e_" + id ? t("e_" + id) : t("e_other"); }
  function ignoredNote(m) {
    var ign = ignored(m).filter(function (d) { return state.filters[d] !== "all"; });
    return ign.length ? t("ignored", { f: ign.map(function (d) { return t("f_" + d).toLowerCase(); }).join(", ") }) : "";
  }
  function renderTiles() {
    $("#tiles").innerHTML = Object.keys(D.metrics).map(function (id) {
      var m = D.metrics[id], s = stmt(id), tv = tile(id), val = tv.empty ? t("no_data") : (fmt(m.unit, tv.value) || emptyText(id));
      var note = ignoredNote(m);
      return "<button type=\"button\" class=\"tile\" data-m=\"" + id + "\" aria-expanded=\"" + (state.open === id) + "\" aria-controls=\"dpanel\">" +
        "<span class=\"t-id\">" + s.id + "</span><span class=\"t-title\">" + esc(L(s.title)) + "</span><span class=\"t-val\">" + esc(val) + "</span>" +
        "<span class=\"t-unit\">" + esc(t(UNITKEY[m.unit] || "unit_count")) + "</span>" + (note ? "<span class=\"t-note\">" + esc(note) + "</span>" : "") + "</button>";
    }).join("");
    $$("#tiles .tile").forEach(function (b) { b.addEventListener("click", function () { state.open = b.getAttribute("data-m"); renderTiles(); renderPanel(true); }); });
  }
  function renderPanel(focus) {
    var el = $("#dpanel"), id = state.open;
    el.parentNode.classList.toggle("open", !!id);
    if (!id) { el.innerHTML = ""; return; }
    var m = D.metrics[id], s = stmt(id), g = groups(id);
    var note = ignoredNote(m);
    var active = ["market", "month", "category"].filter(function (k) { return state.filters[k] !== "all"; }).map(function (k) { return t("f_" + k) + " = " + state.filters[k]; }).join(", ");
    var fo = m.mode === "share" ? { format: function (v) { return nf(v * 100, 1) + "%"; } } : (m.mode === "funnel" ? { format: function (v) { return nf(v, 0); } } : {});
    var chart = g.length ? barTable(L(s.title), g, m.unit, fo) : "<p>" + esc(t("no_data")) + "</p>";
    el.innerHTML = "<section class=\"dpanel\" role=\"dialog\" aria-modal=\"false\" aria-labelledby=\"dp-h\" id=\"dp\">" +
      "<h3 id=\"dp-h\" tabindex=\"-1\">" + esc(s.id) + " · " + esc(L(s.title)) + "</h3>" +
      "<p><b>" + esc(t("p_meaning")) + ":</b> " + esc(L(s.meaning)) + "</p><p><b>" + esc(t("p_formula")) + ":</b> " + esc(L(s.formula)) + "</p>" +
      (note ? "<p class=\"small\">" + esc(note) + "</p>" : "") + (active ? "<p class=\"small\">" + esc(t("p_filters", { f: active })) + "</p>" : "") +
      "<h4>" + esc(t("p_chart")) + " / " + esc(t("p_table")) + "</h4>" + chart +
      "<details><summary>" + esc(t("p_sql")) + "</summary><pre>" + esc(m.sql) + "</pre></details>" +
      "<button type=\"button\" id=\"dp-close\">" + esc(t("p_close")) + "</button></section>";
    $("#dp-close").addEventListener("click", closePanel);
    $("#dp").addEventListener("keydown", function (e) { if (e.key === "Escape") closePanel(); });
    if (focus) { $("#dp-h").focus(); animateIn($("#dp")); }
  }
  function closePanel() {
    var id = state.open; state.open = null; renderTiles(); renderPanel(false);
    var b = $("#tiles [data-m=\"" + id + "\"]"); if (b) b.focus();
  }

  /* ---------- footer, language, start ---------- */
  function renderFooter() {
    $("#footer").innerHTML = "<p><b>" + esc(t("foot_illus")) + "</b></p><details><summary>" + esc(t("foot_how")) + "</summary><p>" + esc(t("foot_proof", { id: D.meta.proof_run })) + "</p><p>" + esc(t("foot_assume")) + "</p><p>" + esc(t("foot_no")) + "</p></details>";
  }
  function applyStatic() {
    document.documentElement.lang = state.lang;
    document.title = t("page_title");
    var md = $("meta[name=description]"); if (md) md.setAttribute("content", t("meta_desc"));
    $$("[data-i18n]").forEach(function (e) { e.textContent = t(e.getAttribute("data-i18n")); });
    $$("[data-lang]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-lang") === state.lang)); });
  }
  function measureBar() {
    var root = document.documentElement.style;
    root.setProperty("--bar", $(".bar").offsetHeight + "px");
    root.setProperty("--tabs", $("#tabs").offsetHeight + "px");
  }
  window.addEventListener("resize", measureBar);
  function renderAll() {
    var wasOpen = $$("details").map(function (d) { return d.open; }); // rendering rebuilds the sections, in the same order
    applyStatic(); measureBar(); syncTabs(); renderDecision(); renderStory(); renderPlaybooks(); renderRoadmap(); renderDashboard(); renderFooter();
    if (state.open) renderPanel(false);
    $$("details").forEach(function (d, i) { d.open = !!wasOpen[i]; });
  }
  /* ---------- tabs ---------- */
  function syncTabs() {
    TABS.forEach(function (id) {
      var on = id === state.tab, tab = $("#tab-" + id);
      $("#panel-" + id).hidden = !on;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
    });
    var bar = $("#tabs"), cur = $("#tab-" + state.tab);
    bar.scrollLeft = cur.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2;
  }
  function showTab(id, focus) {
    state.tab = id;
    syncTabs();
    window.scrollTo({ top: 0, behavior: "instant" });
    if (focus) $("#tab-" + id).focus({ preventScroll: true });
  }
  $$("#tabs [data-tab]").forEach(function (b) { b.addEventListener("click", function () { showTab(b.getAttribute("data-tab"), false); }); });
  $("#tabs").addEventListener("keydown", function (e) {
    var i = TABS.indexOf(state.tab), n = TABS.length;
    var to = { ArrowLeft: (i + n - 1) % n, ArrowRight: (i + 1) % n, Home: 0, End: n - 1 }[e.key];
    if (to === undefined || e.altKey || e.ctrlKey || e.metaKey) return; // Alt or Cmd + arrow is the browser's Back
    e.preventDefault();
    showTab(TABS[to], true);
  });
  $$("[data-lang]").forEach(function (b) {
    b.addEventListener("click", function () {
      state.lang = b.getAttribute("data-lang");
      renderAll();
    });
  });
  renderAll();
})();
