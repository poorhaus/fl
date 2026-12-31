// The page of references: every head sorts; the search looks through all entries, which are loaded when first asked for.
import { compare, esc, fold } from "./lib.js";
import { heads, sortable } from "./sort.js";

const base = document.documentElement.dataset.base;
const $ = (id) => document.getElementById(id);
const input = $("refq"), shown = $("shown"), matches = $("matches"), end = $("end");
const body = $("results").tBodies[0];
const listed = ["cited", "unmatched"].map((id) => [...$(id).querySelector("tbody").rows].map((tr) => ({ tr, text: fold(tr.cells[0].textContent) })));
const nf = (n) => n.toLocaleString("en");

let all, hits = [], drawn = 0, order = { key: "", dir: "desc" };
const get = (name) => fetch(`${base}data/index/${name}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
const load = () => (all ??= Promise.all([get("references-all"), get("references")]).then(([rows, { refs }]) =>
  rows.map(([text, year, at]) => ({ text, year, ids: at.map((i) => refs.posts[i][0]), name: fold(text) }))));

const row = (r) => `<tr><td class="ref theirs" dir="auto">${esc(r.text)}<td class="yr">${r.year ?? ""}<td class="num"><a class="n" href="${
  base}posts/?ids=${esc(r.ids.map(encodeURIComponent).join(","))}">${nf(r.ids.length)}</a>`;

// Rows are added a screenful ahead of the reader; the count above always gives the whole.
function more() {
  while (drawn < hits.length && (!drawn || end.getBoundingClientRect().top < innerHeight * 2)) {
    const next = Math.min(hits.length, drawn + Math.max(1, Math.ceil(innerHeight / 24)));
    body.insertAdjacentHTML("beforeend", hits.slice(drawn, next).map(row).join(""));
    drawn = next;
  }
}

const VALUE = { ref: (r) => r.name, year: (r) => r.year ?? "", posts: (r) => r.ids.length };
function draw() {
  if (VALUE[order.key]) hits.sort((a, b) => compare(VALUE[order.key](a), VALUE[order.key](b), order.dir));
  body.innerHTML = "";
  drawn = 0;
  more();
}

async function search() {
  const typed = input.value, q = fold(typed);
  history.replaceState(null, "", location.pathname + (q ? `?${new URLSearchParams({ q: typed })}` : ""));
  for (const rows of listed) for (const r of rows) r.tr.hidden = !r.text.includes(q);
  matches.hidden = !q;
  $("shared").hidden = !!q;
  if (!q) return void (shown.textContent = "");
  shown.textContent = "Loading all references…";
  let entries;
  try { entries = await load(); } catch {
    all = undefined;
    return void (shown.textContent = "The list of references did not load. Try again.");
  }
  if (input.value !== typed) return;
  hits = entries.filter((r) => r.name.includes(q));
  shown.textContent = `${nf(hits.length)} of ${nf(entries.length)} references`;
  draw();
}

heads($("results"), (s) => { order = s; draw(); });
for (const t of document.querySelectorAll("#shared table, #cited table, #unmatched table")) sortable(t);
$("controls").hidden = false;
input.addEventListener("input", search);
addEventListener("scroll", more, { passive: true });
addEventListener("resize", more);
input.value = new URLSearchParams(location.search).get("q") ?? "";
if (input.value) search();
