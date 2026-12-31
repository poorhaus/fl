import { PLURAL, arrange, esc, isOurs, nextSort, pairQuery, percent } from "./lib.js";

const base = document.documentElement.dataset.base;
const form = document.getElementById("ct"), box = document.getElementById("matrix"), about = document.getElementById("about");
const nf = (n) => n.toLocaleString("en");
const of = (n, what) => `${nf(n)} ${what}${n === 1 ? "" : "s"}`;
const FIELDS = ["pair", "rowKind", "colKind", "order", "rows", "cols", "as"];
const FIRST = "tag×cipher"; // their names against ours

about.textContent = "Loading the tables…";
let pairs;
try {
  pairs = (await fetch(base + "data/index/crosstabs.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })).pairs;
} catch {
  about.textContent = "The tables did not load. Reload the page to try again.";
  throw new Error("index/crosstabs.json did not load");
}
form.pair.innerHTML = Object.keys(pairs).sort((a, b) => (b === FIRST) - (a === FIRST)).map((p) => `<option value="${esc(p)}">${esc(p.replace("×", " × "))}</option>`).join("");

let flip = false, by = null; // the row or column that orders the other side
const voice = (r) => (isOurs(r.kind) ? "" : ' class="theirs"');
const page = (r) => `${base}${PLURAL[r.kind]}/${esc(r.key)}/`;

function read() {
  const p = new URLSearchParams(location.search);
  for (const k of FIELDS) if (p.has(k)) form[k].value = p.get(k);
  for (const k of ["rowKind", "colKind"]) form[k].dataset.wanted = p.get(k) ?? ""; // its options come with the table
  for (const s of form.querySelectorAll("select")) if (s.options.length && s.selectedIndex < 0) s.selectedIndex = 0; // a value we do not know
  flip = p.has("swap");
  const [side, dir, ...key] = (p.get("by") ?? "").split(".");
  by = key.length ? { side, dir, key: key.join(".") } : null;
}

function write() {
  const p = new URLSearchParams();
  for (const k of FIELDS) if (form[k].value) p.set(k, form[k].value);
  if (flip) p.set("swap", "1");
  if (by) p.set("by", `${by.side}.${by.dir}.${by.key}`);
  history.replaceState(null, "", `${location.pathname}?${p}`);
}

// The kinds of tag that a side of the table has, offered only where that side has tags.
function offerKinds(select, refs) {
  const n = new Map();
  for (const r of refs) if (r.kind === "tag") n.set(r.tag_kind, (n.get(r.tag_kind) ?? 0) + 1);
  const kept = select.value || select.dataset.wanted || "";
  select.dataset.wanted = "";
  select.innerHTML = `<option value="">Any</option>` + [...n].sort((a, b) => b[1] - a[1]).map(([k, m]) => `<option value="${esc(k)}">${esc(k)} (${nf(m)})</option>`).join("");
  select.value = n.has(kept) ? kept : "";
  select.closest("label").hidden = !n.size;
}

function draw() {
  const pair = pairs[form.pair.value], [a, b] = form.pair.value.split("×");
  offerKinds(form.rowKind, flip ? pair.cols : pair.rows);
  offerKinds(form.colKind, flip ? pair.rows : pair.cols);
  const t = arrange(pair, { flip, mirror: a === b, rows: form.rows.value, cols: form.cols.value, rowKind: form.rowKind.value, colKind: form.colKind.value, order: form.order.value, by });
  const w = typeof pair.window === "string" ? { text: pair.window } : pair.window ?? {};
  const posts = (r, c) => esc(`${base}posts/${pairQuery(r, c, w)}`);
  about.textContent = t.cells.length ? `${of(t.rows.length, "row")}, ${of(t.cols.length, "column")}, ${of(t.cells.length, "pair")} in use. ${w.text ?? ""}` : "No row and column match both names.";
  if (!t.cells.length) { box.innerHTML = ""; return; }
  if (form.as.value === "list") {
    const by = t.rows.map(() => []);
    for (const cell of t.cells) by[cell[0]].push(cell);
    box.innerHTML = `<ul class="pairs">${t.rows.map((r, i) => `<li><a${voice(r)} dir="auto" href="${page(r)}">${esc(r.title)}</a>: ${
      by[i].sort((a, b) => b[2] - a[2]).map(([, c, n]) => `<span><span${voice(t.cols[c])} dir="auto">${esc(t.cols[c].title)}</span><a class="n" href="${posts(r, t.cols[c])}">${nf(n)}</a></span>`).join(", ")}</li>`).join("")}</ul>`;
    return;
  }
  // Only pairs that occur become elements, so the cost follows the data and not rows times columns.
  const width = `calc(var(--cell-head) + ${t.cols.length} * var(--cell-w))`;
  box.innerHTML = `<div class="grid" style="width:${width}"><div class="cols"><span class="corner"></span>${
    t.cols.map((c, i) => `<div style="left:calc(var(--cell-head) + ${i} * var(--cell-w))">${sorter("col", c)}<a${voice(c)} title="${esc(c.title)}: ${nf(c.n)}" href="${page(c)}">${esc(c.title)}</a></div>`).join("")}</div><div class="rowsh">${
    t.rows.map((r) => `<div><a${voice(r)} dir="auto" title="${esc(r.title)}: ${nf(r.n)}" href="${page(r)}">${esc(r.title)}</a>${sorter("row", r)}</div>`).join("")}</div><div class="cells">${
    t.cells.map(([r, c, n, p, q]) => `<a style="--r:${r};--c:${c};--p:${Math.round(p * 100)}" data-r="${r}" data-c="${c}" aria-label="${esc(t.rows[r].title)}, ${esc(t.cols[c].title)}: ${nf(n)}" title="${esc(t.rows[r].title)} × ${esc(t.cols[c].title)}: ${nf(n)}, ${share(p)} of the row, ${share(q)} of the column" href="${posts(t.rows[r], t.cols[c])}">${nf(n)}</a>`).join("")}</div></div>`;
}

const share = (p) => percent(p, 1);

// The number beside a name is a button: it orders the other side by the cells of this row or column.
function sorter(side, ref) {
  const on = by?.side === side && by.key === ref.key, what = side === "col" ? "rows" : "columns";
  return `<button type="button" data-side="${side}" data-key="${esc(ref.key)}" data-dir="${on ? by.dir : ""}" aria-pressed="${on}" aria-label="Sort ${what} by ${esc(ref.title)}${
    on ? `, now ${by.dir === "asc" ? "ascending" : "descending"}` : ""}">${nf(ref.n)}</button>`;
}
box.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-side]");
  if (!b) return;
  const { side, key } = b.dataset;
  const next = nextSort({ key: by?.side === side ? by.key : "", dir: by?.dir }, key, true);
  by = { side, ...next };
  update();
  box.querySelector(`button[data-side="${side}"][data-key="${CSS.escape(key)}"]`)?.focus();
});

// Light up the two names of the cell under the pointer or focus.
function trace(e) {
  box.querySelectorAll(".on").forEach((o) => o.classList.remove("on"));
  const a = e.target.closest?.(".cells a");
  if (!a) return;
  box.querySelector(".rowsh").children[a.dataset.r].classList.add("on");
  box.querySelector(".cols").children[Number(a.dataset.c) + 1].classList.add("on");
}
box.addEventListener("pointerover", trace);
box.addEventListener("focusin", trace);

const update = () => { draw(); write(); };
form.addEventListener("submit", (e) => e.preventDefault());
form.addEventListener("input", (e) => { if (e.target.name === "pair") { form.rows.value = form.cols.value = form.rowKind.value = form.colKind.value = ""; flip = false; by = null; } if (e.target.name === "order") by = null; update(); });
document.getElementById("flip").addEventListener("click", () => { flip = !flip; by &&= { ...by, side: by.side === "col" ? "row" : "col" }; [form.rows.value, form.cols.value] = [form.cols.value, form.rows.value]; [form.rowKind.dataset.wanted, form.colKind.dataset.wanted] = [form.colKind.value, form.rowKind.value]; form.rowKind.value = form.colKind.value = ""; update(); });
read();
form.hidden = false;
draw();
