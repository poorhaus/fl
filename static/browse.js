import { ERA, FACETS, HAS, PLURAL, compare, countFacet, earlier, esc, fold, openAxis, openPosts, parseSort, percent, plot, readFilters, select, writeFilters, writeSort } from "./lib.js";
import { follow } from "./plot.js";
import { postNotes, postRow, spellOut } from "./posts.js";
import { heads } from "./sort.js";

const base = document.documentElement.dataset.base;
const $ = (id) => document.getElementById(id);
const form = $("filters"), list = $("rows"), chips = $("chips"), total = $("total"), end = $("end"), figure = $("dates"), mix = $("mix");
const LEVEL = new Map([...mix.children].map((e) => [e.dataset.level, e.dataset.label]));
const FACET_NAME = { ...Object.fromEntries([...form.querySelectorAll("[data-facet]")].map((s) => [s.dataset.facet, s.previousElementSibling.textContent])), variant: "Variant" };
const second = figure.dataset.second ?? "", first = figure.dataset.first ?? "";
const nf = (n) => n.toLocaleString("en");

total.textContent = "Loading the list of posts…";
let data;
try {
  data = await fetch(base + "data/index/posts.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
} catch {
  total.textContent = "The list of posts did not load. Reload the page to try again.";
  throw new Error("index/posts.json did not load");
}
const c = data.columns, posts = openPosts(data, second), axis = openAxis(figure.dataset.from, figure.dataset.to);
const title = {}, tagKind = new Map(data.refs.tags.map(([key, , kind]) => [key, kind]));
for (const k of FACETS) title[k] = new Map((data.refs[PLURAL[k] ?? `${k}s`] ?? []).map(([key, t]) => [key, t]));
title.status = LEVEL;
title.era = new Map(Object.entries(ERA));
title.has = new Map(Object.entries(HAS));
const nameOf = (k, v) => title[k].get(v) ?? v;

let f = readFilters(location.search), hits = [], byDate = [], drawn = 0;

// Rows are added a screenful ahead of the reader; the count above always gives the whole.
function more() {
  while (drawn < hits.length && (!drawn || end.getBoundingClientRect().top < innerHeight * 2)) { // the first rows always, however tall the plot
    const next = Math.min(hits.length, drawn + Math.max(1, Math.ceil(innerHeight / 24)));
    list.insertAdjacentHTML("beforeend", hits.slice(drawn, next).map((i) => postRow(data, i, base, second)).join(""));
    drawn = next;
  }
}

// The value of a post in each column of the table.
const named = (plural, i) => fold(c[plural][i].map((j) => data.refs[plural][j][1]).join(", "));
const VALUE = {
  date: (i) => posts.n - i, // the index is newest first
  title: (i) => posts.names[i],
  byline: (i) => (c.byline[i] === null ? "" : fold(data.refs.bylines[c.byline[i]][1])),
  tags: (i) => named("tags", i),
  cipher: (i) => named("ciphers", i),
  source: (i) => fold(data.refs.stones[c.stones[i][0]]?.[1] ?? ""),
  year: (i) => data.refs.stones[c.stones[i][0]]?.[2] ?? "",
  words: (i) => c.words[i] ?? "",
  read: (i) => (c.words[i] ? c.read[i] / c.words[i] : ""),
};

function ordered(found) {
  const { key, dir } = parseSort(f.sort);
  if (!VALUE[key]) return found;
  const value = new Map(found.map((i) => [i, VALUE[key](i)]));
  // Posts as much read as each other: the longer first.
  return found.toSorted((a, b) => compare(value.get(a), value.get(b), dir) || (key === "read" ? (c.words[b] ?? 0) - (c.words[a] ?? 0) : 0));
}

// A number in the plot leads to its posts: those of the filters in force, within the dates it covers.
function within(from, to) {
  const g = { ...f, from: f.from > from ? f.from : from, to: f.to && f.to < to ? f.to : to };
  return location.pathname + writeFilters(g);
}

function drawPlot() {
  const field = figure.querySelector(".field");
  field.querySelectorAll(".pts, .months").forEach((e) => e.remove());
  const dates = byDate.map((i) => c.date[i]), early = earlier(dates, axis), caption = figure.querySelector("figcaption");
  const p = plot(dates, byDate.map((i) => posts.values.status[i][0]), byDate.map((i) => c.all_words[i]), axis);
  caption.hidden = !early.n;
  caption.innerHTML = early.n ? `<a href="${esc(within("", axis.dayOf(-1)))}">${nf(early.n)} earlier post${early.n > 1 ? "s" : ""}</a>, from ${early.years.map((y, i, all) =>
    `${!i ? "" : i === all.length - 1 ? " and " : ", "}<a href="${esc(link("year", y))}">${y}</a>`).join("")}, ${early.n > 1 ? "are" : "is"} not drawn.` : "";
  if (p) {
    const month = new Date(Date.UTC(+figure.dataset.from.slice(0, 4), figure.dataset.from.slice(5, 7) - 1 + p.top, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
    const said = `${nf(hits.length)} posts by date and number of words${early.n ? `; the first ${early.n > 1 ? `${nf(early.n)} are` : "is"} not drawn` : ""}. Words are on a logarithmic scale. The table below lists them.`;
    const busiest = within(axis.dayOf(axis.monthDay(p.top)), axis.dayOf(axis.monthDay(p.top + 1) - 1));
    field.insertAdjacentHTML("beforeend", `<div class="pts"><span class="unit">words</span>${p.grid.map((g) => `<span class="y" style="--down:${g.at}">${g.label}</span>`).join("")}${
      p.none ? `<span class="y none" style="--down:${p.none.at}">no words in text</span>` : ""}<svg viewBox="${p.viewbox}" data-floor="${p.floor}" preserveAspectRatio="none" role="img" aria-label="${said}"><path class="grid" d="${
      p.grid.map((g) => `M0 ${g.y}H${axis.days}`).join("")}"/>${p.none ? `<path class="grid none" d="M0 ${p.none.y}H${axis.days}"/>` : ""}${
      Object.entries(p.dots).map(([level, d]) => `<path class="${esc(level)}" d="${d}"/>`).join("")}</svg></div>`
      + `<div class="months"><span class="unit">posts</span><span class="peak" style="--at:${(100 * axis.monthDay(p.top)) / axis.days}"><a href="${esc(busiest)}">${nf(p.peak)} in ${month}</a></span>`
      + `<svg viewBox="0 ${-p.peak} ${axis.days} ${p.peak}" preserveAspectRatio="none" role="img" aria-label="Posts in each month. The busiest is ${month}, with ${nf(p.peak)}."><path class="o" d="${p.outline}"/></svg></div>`);
  }
  changed();
}

// Filters lead somewhere, so the levels and years are links to the same page with one filter more.
function link(k, v) {
  const g = { ...f, [k]: [v] };
  return location.pathname + writeFilters(g);
}

function draw() {
  byDate = select(posts, f);
  hits = ordered(byDate);
  form.q.value = f.q;
  sorting.set(parseSort(f.sort));
  for (const s of form.querySelectorAll("[data-facet]")) {
    const k = s.dataset.facet, n = countFacet(posts, f, k);
    const left = [...n].filter(([v]) => !f[k].includes(v));
    left.sort(k === "year" ? (a, b) => (a[0] < b[0] ? 1 : -1) : (a, b) => b[1] - a[1] || (nameOf(k, a[0]) < nameOf(k, b[0]) ? -1 : 1));
    // Of bylines, years and kinds of evidence a post has one: another value adds its posts to the list.
    const adds = f[k].length && ["byline", "status", "year", "era"].includes(k) ? "+" : "";
    const option = ([v, m]) => `<option value="${esc(v)}">${esc(nameOf(k, v))} (${adds}${nf(m)})</option>`;
    let options = left.map(option).join("");
    // The byline that once stood alone can be asked for in the time when others wrote too.
    if (k === "byline" && first && !f.era.length) {
      const m = select(posts, { ...f, byline: [first], era: ["named"] }).length;
      if (m) options = `<option value="${esc(first)}|named">${esc(nameOf(k, first))}, since other bylines appeared (${nf(m)})</option>` + options;
    }
    if (k === "tag") {
      const kinds = Map.groupBy(left, ([v]) => tagKind.get(v));
      options = [...kinds].map(([kind, of]) => `<optgroup label="${esc(kind)}">${of.map(option).join("")}</optgroup>`).join("");
    }
    s.innerHTML = `<option value="">${f[k].length ? "Add another" : "Any"}</option>` + options;
    s.disabled = !options;
  }
  const active = FACETS.flatMap((k) => f[k].map((v, i) => [k, v, `${i && ["byline", "status", "year", "era"].includes(k) ? "or " : ""}${FACET_NAME[k]}: ${nameOf(k, v)}`]));
  if (f.q) active.push(["q", "", `Title has: ${f.q}`]);
  if (f.ids.length) active.push(["ids", "", `A list of ${nf(f.ids.length)} post${f.ids.length > 1 ? "s" : ""}`]);
  if (f.from || f.to) active.push(["span", "", `Dated ${f.from ? "from " + f.from : ""}${f.from && f.to ? " " : ""}${f.to ? "to " + f.to : ""}`]);
  if (active.length > 1) active.push(["all", "", "Clear all"]);
  chips.innerHTML = active.map(([k, v, t]) => `<button type="button" data-k="${k}" data-v="${esc(v)}"${k === "all" ? "" : ` aria-label="Remove ${esc(t)}"`}>${esc(t)}${k === "all" ? "" : " ×"}</button>`).join("");
  total.innerHTML = hits.length ? `${nf(hits.length)} of <a href="${esc(location.pathname)}">${nf(posts.n)} posts</a>` : "No post passes all of these filters. Remove one to see more.";
  const levels = new Map();
  for (const i of hits) levels.set(posts.values.status[i][0], (levels.get(posts.values.status[i][0]) ?? 0) + 1);
  for (const li of mix.children) {
    const n = levels.get(li.dataset.level) ?? 0;
    li.hidden = !n;
    li.querySelector("a").href = link("status", li.dataset.level);
    li.querySelector("b").textContent = nf(n);
    li.querySelector("small").textContent = percent(n, hits.length);
  }
  for (const a of figure.querySelectorAll(".years a")) a.href = link("year", a.textContent);
  $("results").hidden = !hits.length;
  drawPlot();
  list.innerHTML = "";
  drawn = 0;
  more();
}

function go(push = true) {
  history[push ? "pushState" : "replaceState"](null, "", location.pathname + writeFilters(f));
  draw();
}

const sorting = heads(document.querySelector("table.posts"), (s) => { f.sort = writeSort(s); go(); }, parseSort(f.sort));
const changed = follow(figure, async () => postNotes(data, base, byDate));
spellOut(document.querySelector("table.posts"));
form.hidden = $("suggested").hidden = false;
form.addEventListener("submit", (e) => e.preventDefault());
form.addEventListener("change", (e) => {
  const k = e.target.dataset.facet;
  if (!k || !e.target.value) return;
  const [value, era] = e.target.value.split("|");
  f[k].push(value);
  if (era) f.era = [era];
  go();
});
form.q.addEventListener("input", () => { f.q = form.q.value; go(false); });
chips.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const { k, v } = b.dataset;
  if (k === "all") f = { ...readFilters(""), sort: f.sort };
  else if (k === "span") f.from = f.to = "";
  else if (k === "q") f.q = "";
  else if (k === "ids") f.ids = [];
  else f[k] = f[k].filter((x) => x !== v);
  go();
  (chips.querySelector("button") ?? form.q).focus();
});
for (const part of [$("suggested"), $("results")]) part.addEventListener("click", (e) => {
  const a = e.target.closest("#suggested a, .mix a, .years a, figcaption a, .months a");
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  f = readFilters(new URL(a.href).search);
  go();
});
addEventListener("popstate", () => { f = readFilters(location.search); draw(); });
addEventListener("scroll", more, { passive: true });
addEventListener("resize", more);
draw();
