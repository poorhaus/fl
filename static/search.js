import { KINDS, bar, best, esc, fold, isOurs, looksLikeAddress, pathOf, postPath } from "./lib.js";

const base = document.documentElement.dataset.base;
const input = document.getElementById("q");
const panel = document.getElementById("found");
const said = document.getElementById("found-n");
let names, posts, options = [], active = -1;

const get = (path) => fetch(base + "data/" + path).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });

const loadNames = () => (names ??= get("search.json").then((rows) =>
  rows.map(([kind, key, title, alt, sort, n, first, last]) => ({ kind, key, title, name: fold(title), alt: fold(alt),
    about: [kind === "stone" ? [alt, sort].filter(Boolean).join(", ") : sort], n, years: first === last ? first : `${first}–${last}` }))));

const loadPosts = () => (posts ??= get("index/posts.json").then(({ refs, columns: c }) => c.pid.map((pid, i) => ({
  kind: "post", key: pid, title: c.title[i], name: fold(c.title[i]), alt: pid, path: postPath(c.url[i]), years: c.date[i],
  about: [refs.stones[c.stones[i][0]]?.[1]], bar: [c.words[i], c.read[i], c.exact[i]] }))));

function show(html, note = "") {
  panel.innerHTML = html;
  panel.hidden = !html;
  input.setAttribute("aria-expanded", String(!panel.hidden));
  said.textContent = note;
  options = [...panel.querySelectorAll("a")];
  options.forEach((o, i) => { o.id = `found-${i}`; o.setAttribute("role", "option"); o.tabIndex = -1; });
  mark(-1);
}

function mark(i) {
  options[active]?.removeAttribute("aria-selected");
  active = i;
  const o = options[i];
  if (o) { o.setAttribute("aria-selected", "true"); o.scrollIntoView({ block: "nearest" }); input.setAttribute("aria-activedescendant", o.id); }
  else input.removeAttribute("aria-activedescendant");
}

// The facts of the page behind a result: what it is, how many posts, when, and how much of a post we read.
const link = (e) => `<a href="${base}${esc(pathOf(e))}"><span${isOurs(e.kind) ? "" : ' class="theirs"'} dir="auto">${esc(e.title)}</span>${
  e.about[0] ? ` <small dir="auto">${esc(e.about[0])}</small>` : ""}<small class="when">${e.n ? `${e.n.toLocaleString("en")} · ` : ""}${esc(e.years)}</small>${e.bar ? `<small class="b">${bar(...e.bar)}</small>` : ""}</a>`;

async function run() {
  const typed = input.value, q = fold(typed);
  const stale = () => input.value !== typed;
  if (!q) return show("");
  try {
    if (looksLikeAddress(typed)) {
      const path = postPath(typed);
      const hit = path && (await loadPosts()).filter((p) => p.path === path);
      if (stale()) return;
      return hit?.length ? show(hit.map(link).join(""), "Post found")
        : show("<p>We have no post at that address. A post’s address ends in a year, a month and a name.</p>", "No post at that address");
    }
    const found = { entries: await loadNames(), complete: false };
    if (stale()) return;
    draw(found.entries, q, false);
    const all = found.entries.concat(await loadPosts());
    if (!stale()) draw(all, q, true);
  } catch {
    if (!stale()) show("<p>The search index did not load. Try again, or use the lists.</p>", "Search failed");
  }
}

function draw(entries, q, complete) {
  const hits = best(entries, q);
  const groups = KINDS.map(([kind, plural, title]) => ({ plural, title, hits: hits.filter((e) => e.kind === kind) })).filter((g) => g.hits.length);
  if (!groups.length) return show(complete ? "<p>Nothing by that name.</p>" : "<p>Looking through post titles…</p>", complete ? "No results" : "");
  // The kind that holds the best match comes first.
  const first = groups.findIndex((g) => g.hits[0] === hits[0]);
  groups.unshift(...groups.splice(first, 1));
  // Each group gets an equal share of the lines that fit the panel; what does not fit is one link away.
  const line = parseFloat(getComputedStyle(input).lineHeight) || input.offsetHeight;
  const lines = Math.floor((innerHeight - Math.max(0, input.getBoundingClientRect().bottom)) / (line * 1.4));
  const share = Math.max(2, Math.floor(lines / groups.length) - 2);
  for (const g of groups) g.shown = g.hits.slice(0, share);
  show(groups.map((g) => `<div role="group" aria-label="${g.title}"><h3>${g.title}</h3>${g.shown.map(link).join("")}${
    g.hits.length > g.shown.length ? `<a class="all" href="${base}${g.plural}/?q=${encodeURIComponent(input.value.trim())}">All ${g.hits.length.toLocaleString("en")}</a>` : ""}</div>`).join(""),
    complete ? `${hits.length} results` : "");
}

input.addEventListener("focus", () => { loadNames().catch(() => { names = undefined; }); if (input.value && panel.hidden) run(); });
input.addEventListener("input", run);
input.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { if (!panel.hidden) { e.preventDefault(); show(""); } return; }
  if (e.key === "Enter") { const o = options[Math.max(active, 0)]; if (o) { e.preventDefault(); o.click(); } return; }
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (!step || !options.length) return;
  e.preventDefault();
  mark((active + step + options.length + (active < 0 && step < 0 ? 1 : 0)) % options.length);
});
document.addEventListener("click", (e) => { if (!e.target.closest(".search")) show(""); });
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest("input, select, textarea")) { e.preventDefault(); input.focus(); }
});
