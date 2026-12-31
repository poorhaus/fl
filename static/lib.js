// Pure helpers, shared by the scripts and tested without a browser.

export const KINDS = [
  ["tag", "tags", "Tags"], ["cipher", "ciphers", "Ciphers"], ["byline", "bylines", "Bylines"], ["stone", "stones", "Stones"], ["trait", "traits", "Traits"],
  ["post", "posts", "Posts"],
];
export const PLURAL = Object.fromEntries(KINDS.map(([k, p]) => [k, p]));

export const pathOf = (r) => `${PLURAL[r.kind]}/${encodeURIComponent(r.key)}/`;

// The blog's own names stand in its ink.
export const isOurs = (kind) => kind === "cipher" || kind === "stone" || kind === "trait";

export const fold = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// What the filter of a list looks at: names, other spellings, authors. Not the counts, years and kinds beside them.
export const findable = (tr) => fold([...tr.querySelectorAll(".name a, .aka, .author")].map((e) => e.textContent).join(" "));

// The part of a post's address that survives mirrors, country domains, http and query strings: 2014/03/some-title
export function postPath(address) {
  const m = /(\d{4}\/\d{2}\/[^/?#\s]+?)(?:\.html?)?\/?(?:[?#]\S*)?$/i.exec(String(address).trim());
  if (!m) return null;
  try { return decodeURIComponent(m[1]).toLowerCase(); } catch { return m[1].toLowerCase(); }
}

export const looksLikeAddress = (q) => /^https?:\/\//i.test(q.trim()) || /^[\w.-]+\.[a-z]{2,}\//i.test(q.trim()) || postPath(q) !== null;

// How well a name answers a query: 0 is the whole name, then its start, the start of a word, anywhere. null is no match.
export function rank(name, query) {
  const at = name.indexOf(query);
  if (at < 0) return null;
  if (at === 0) return name.length === query.length ? 0 : 1;
  return new RegExp(`(^|[^\\p{L}\\p{N}])${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "u").test(name) ? 2 : 3;
}

export function best(entries, query) {
  const hits = [];
  for (const e of entries) {
    let r = rank(e.name, query);
    if (r === null && e.alt) { r = rank(e.alt, query); if (r !== null) r += 4; }
    if (r !== null) hits.push([r, e]);
  }
  return hits.sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length || (a[1].name < b[1].name ? -1 : 1)).map((h) => h[1]);
}

// Filters. A filter may stand several times, and a post must meet every one. A post has one byline, level, year and era,
// so of several values of those it can only meet one: they mean "any of".
export const FACETS = ["tag", "cipher", "byline", "stone", "trait", "status", "year", "era", "variant", "has"];
const ANY = new Set(["byline", "status", "year", "era"]);
export const ERA = { single: "while the site used a single byline", named: "since other bylines appeared" };
export const HAS = { cipher: "a cipher that reads it", comparison: "a comparison with its source", word_comparison: "a comparison word by word", several_ciphers: "several ciphers", parallel: "same text more than once",
  no_stone: "no stone", mostly_read: "over 85% of its words read" };

export function readFilters(search) {
  const p = new URLSearchParams(search);
  const f = { q: p.get("q") ?? "", sort: p.get("sort") ?? "", from: p.get("from") ?? "", to: p.get("to") ?? "" };
  for (const k of FACETS) f[k] = [...new Set(p.getAll(k).filter(Boolean))];
  // `ids=a,b,c`: these posts and no others, as a count of the references links them.
  f.ids = [...new Set((p.get("ids") ?? "").split(",").filter(Boolean))];
  return f;
}

export function writeFilters(f) {
  const p = new URLSearchParams();
  for (const k of FACETS) for (const v of f[k]) p.append(k, v);
  if (f.ids.length) p.set("ids", f.ids.join(","));
  for (const k of ["q", "from", "to", "sort"]) if (f[k]) p.set(k, f[k]);
  const s = p.toString();
  return s ? `?${s}` : "";
}

// `second`: the date on which a second byline appears, or "".
export function openPosts({ levels, refs, columns: c }, second = "") {
  const keys = (plural, lists) => lists.map((list) => list.map((i) => refs[plural][i][0]));
  const values = {
    tag: keys("tags", c.tags),
    cipher: keys("ciphers", c.ciphers),
    stone: keys("stones", c.stones),
    trait: keys("traits", c.traits ?? c.pid.map(() => [])),
    variant: keys("variants", c.variants),
    byline: keys("bylines", c.byline.map((i) => (i === null ? [] : [i]))),
    status: c.status.map((i) => [levels[i]]),
    year: c.date.map((d) => [d.slice(0, 4)]),
    era: c.date.map((d) => (second && d ? [d < second ? "single" : "named"] : [])),
    has: c.pid.map((_, i) => [c.ciphers[i].length && "cipher", c.compared[i] && "comparison", c.words[i] && c.exact[i] !== null && "word_comparison",
      c.ciphers[i].length > 1 && "several_ciphers", c.parallel[i] && "parallel",
      !c.stones[i].length && "no_stone", c.words[i] && c.read[i] > 0.85 * c.words[i] && "mostly_read"].filter(Boolean)),
  };
  return { n: c.pid.length, values, dates: c.date, names: c.title.map(fold), ids: c.pid };
}

// Positions of the posts that pass, optionally ignoring one filter (to count what else it could be set to).
export function select(posts, f, ignore = "") {
  const q = fold(f.q), only = f.ids.length ? new Set(f.ids) : null;
  const active = FACETS.filter((k) => k !== ignore && f[k].length);
  const out = [];
  for (let i = 0; i < posts.n; i++) {
    if (only && !only.has(posts.ids[i])) continue;
    if (q && !posts.names[i].includes(q) && !posts.ids[i].includes(q)) continue;
    if (f.from && !(posts.dates[i] >= f.from)) continue;
    if (f.to && !(posts.dates[i] && posts.dates[i].slice(0, 10) <= f.to)) continue;
    if (active.every((k) => (ANY.has(k) ? f[k].some((v) => posts.values[k][i].includes(v)) : f[k].every((v) => posts.values[k][i].includes(v))))) out.push(i);
  }
  return out;
}

export function countFacet(posts, f, facet) {
  const n = new Map();
  for (const i of select(posts, f, ANY.has(facet) ? facet : "")) for (const v of posts.values[facet][i]) n.set(v, (n.get(v) ?? 0) + 1);
  return n;
}

// The posts that two names meet on, for the cells of a cross-tab; `window` limits them to a span of days.
export function pairQuery(r, c, window = {}) {
  const p = new URLSearchParams([[r.kind, r.key], [c.kind, c.key]]);
  if (window.from) p.set("from", window.from);
  if (window.to) p.set("to", window.to);
  return `?${p}`;
}

// Sorting. A sort is {key, dir}. Numbers start from the largest, words from the first; a second choice turns it round.
export const nextSort = (sort, key, numeric) =>
  ({ key, dir: sort.key === key ? (sort.dir === "asc" ? "desc" : "asc") : numeric ? "desc" : "asc" });

// What has no value comes last, whichever way the list is turned.
export function compare(x, y, dir) {
  const none = (v) => v === "" || v === null || v === undefined || Number.isNaN(v);
  if (none(x) || none(y)) return none(x) - none(y);
  return (x < y ? -1 : x > y ? 1 : 0) * (dir === "asc" ? 1 : -1);
}

// The sort of the posts page as its address has it, `column-direction`; the older names still work.
const OLD_SORTS = { oldest: "date-asc", title: "title-asc", read: "read-desc", words: "words-desc" };
export const NEWEST = { key: "date", dir: "desc" };
export function parseSort(s) {
  const [key, dir] = (OLD_SORTS[s] ?? s ?? "").split("-");
  return key && (dir === "asc" || dir === "desc") ? { key, dir } : NEWEST;
}
export const writeSort = ({ key, dir }) => (key === NEWEST.key && dir === NEWEST.dir ? "" : `${key}-${dir}`);

// k/n to the nearest whole, halves up. words.py has the same rule, so a share reads the same on every page.
export const rounded = (k, n) => Math.floor((2 * k + n) / (2 * n));

// A share that never rounds a remainder away, as on the pages made beforehand.
export const percent = (k, n) => (!n || !k ? "0%" : k === n ? "100%" : k * 100 < n ? "<1%" : `${Math.min(99, rounded(100 * k, n))}%`);

// The reading bar of a post; see SCHEMA.md. Empty where the post has no enciphered text.
export function bar(words, read, exact) {
  if (!words) return "";
  const share = (k) => rounded(1000 * k, words) / 10;
  const x = exact === null ? "" : `--x:${share(exact)};`;
  const said = exact === null ? "" : ` role="img" aria-label="${esc(percent(exact, words))} as in the source,"`;
  return `<i style="${x}--r:${share(read)}"${said}></i>${esc(percent(read, words))}`;
}

// The time axis of the site and the date plot, as graph.py draws them.
const DAY = 864e5;
export const DECADE = 100, NONE_GAP = DECADE / 2; // as in graph.py
const utc = (iso) => Date.UTC(+iso.slice(0, 4), iso.slice(5, 7) - 1, +(iso.slice(8, 10) || 1));
export function openAxis(from, to) {
  const month = (iso) => (iso.slice(0, 4) - from.slice(0, 4)) * 12 + (iso.slice(5, 7) - from.slice(5, 7));
  const start = utc(from), day = (iso) => (utc(iso) - start) / DAY;
  const monthDay = (i) => (Date.UTC(+from.slice(0, 4), from.slice(5, 7) - 1 + i, 1) - start) / DAY;
  const months = month(to) + 1;
  // A day of the axis as YYYY-MM-DD; `dayOf(monthDay(i) - 1)` is the last day of the month before i.
  const dayOf = (n) => new Date(start + n * DAY).toISOString().slice(0, 10);
  return { months, days: monthDay(months), month, day, monthDay, dayOf };
}

// The powers of ten that enclose these lengths.
export function scale(words) {
  const logs = words.filter((w) => w > 0).map(Math.log10);
  if (!logs.length) return [0, 1];
  const low = Math.floor(logs.reduce((a, b) => Math.min(a, b)));
  return [low, Math.max(low + 1, Math.ceil(logs.reduce((a, b) => Math.max(a, b))))];
}
export const height = (words, floor) => (words > 0 ? Math.round(DECADE * Math.log10(words)) : floor - NONE_GAP);

// The posts before the axis, which no graph draws: how many, and of which years.
export function earlier(dates, axis) {
  const before = dates.filter((d) => axis.month(d) < 0);
  return { n: before.length, years: [...new Set(before.map((d) => d.slice(0, 4)))].sort() };
}

// Null if every post is before the axis.
export function plot(dates, groups, words, axis) {
  const n = dates.length - earlier(dates, axis).n; // newest first, so the early ones are the last
  if (!n) return null;
  [dates, groups, words] = [dates.slice(0, n), groups.slice(0, n), words.slice(0, n)];
  const [low, high] = scale(words), none = words.some((w) => w <= 0), last = {}, dots = {}, months = new Map();
  for (let i = n - 1; i >= 0; i--) {
    const g = groups[i], x = axis.day(dates[i]), y = -height(words[i], low * DECADE), [x0, y0] = last[g] ?? [0, 0], dy = y - y0;
    dots[g] = `${dots[g] ?? ""}m${x - x0}${dy < 0 ? "" : " "}${dy}h0`;
    last[g] = [x, y];
    const m = axis.month(dates[i]);
    months.set(m, (months.get(m) ?? 0) + 1);
  }
  const counts = [...months].sort((a, b) => a[0] - b[0]);
  const peak = counts.reduce((a, c) => Math.max(a, c[1]), 0);
  let outline = "", end = null;
  for (const [i, k] of counts) {
    outline += i === end ? `V-${k}H${axis.monthDay(i + 1)}` : `${outline ? "V0" : ""}M${axis.monthDay(i)} 0V-${k}H${axis.monthDay(i + 1)}`;
    end = i + 1;
  }
  const units = (high - low) * DECADE + (none ? NONE_GAP : 0);
  const at = (v) => Math.round((10000 * (high * DECADE - v)) / units) / 100; // down from the top, in percent
  const grid = [];
  for (let k = low; k <= high; k++) grid.push({ at: at(k * DECADE), y: -k * DECADE, label: (10 ** k).toLocaleString("en") });
  return { dots, outline: outline + "V0", peak, top: counts.find((c) => c[1] === peak)[0], floor: low * DECADE, grid,
    none: none ? { at: at(height(0, low * DECADE)), y: -height(0, low * DECADE) } : null,
    viewbox: `0 ${-high * DECADE} ${axis.days} ${units}` };
}

// Cross-tabs: keep the rows and columns whose names match, drop the ones left empty, and put them in order.
// A table of tags against tags holds each pair once; `mirror` shows it from both sides. `rowKind` and `colKind` keep one
// kind of tag.
// `by` is {side: "col" | "row", key, dir}: order the rows by one column's numbers, or the columns by one row's.
export function arrange(pair, { flip = false, mirror = false, rows = "", cols = "", rowKind = "", colKind = "", order = "", by = null } = {}) {
  let { rows: R, cols: C, cells } = pair;
  if (mirror) cells = cells.concat(cells.map(([r, c, n]) => [c, r, n]));
  if (flip) [R, C, cells] = [C, R, cells.map(([r, c, n]) => [c, r, n])];
  const [qr, qc] = [fold(rows), fold(cols)];
  const okR = R.map((r) => fold(r.title).includes(qr) && (!rowKind || r.tag_kind === rowKind));
  const okC = C.map((c) => fold(c.title).includes(qc) && (!colKind || c.tag_kind === colKind));
  cells = cells.filter(([r, c, n]) => n && okR[r] && okC[c]);
  const sumR = new Map(), sumC = new Map(), top = new Map();
  for (const [r, c, n] of cells) {
    sumR.set(r, (sumR.get(r) ?? 0) + n);
    sumC.set(c, (sumC.get(c) ?? 0) + n);
    if (!top.has(c) || n > top.get(c)[1]) top.set(c, [r, n]);
  }
  const name = (list) => (a, b) => fold(list[a].title).localeCompare(fold(list[b].title));
  const size = (sum, list) => (a, b) => sum.get(b) - sum.get(a) || name(list)(a, b);
  // The numbers of the one row or column that orders the other side; a pair that does not occur has none and comes last.
  const along = (side) => {
    if (by?.side !== side) return null;
    const list = side === "col" ? C : R, at = list.findIndex((r) => r.key === by.key);
    return at < 0 ? null : new Map(cells.filter((c) => c[side === "col" ? 1 : 0] === at).map((c) => [c[side === "col" ? 0 : 1], c[2]]));
  };
  const then = (values, base) => (values ? (a, b) => compare(values.get(a), values.get(b), by.dir) || base(a, b) : base);
  const rOrder = [...sumR.keys()].sort(then(along("col"), order === "name" ? name(R) : size(sumR, R)));
  const at = new Map(rOrder.map((r, i) => [r, i]));
  const cOrder = [...sumC.keys()].sort(then(along("row"),
    order === "name" ? name(C) : order === "match" ? (a, b) => at.get(top.get(a)[0]) - at.get(top.get(b)[0]) || size(sumC, C)(a, b) : size(sumC, C)));
  const cAt = new Map(cOrder.map((c, i) => [c, i]));
  return {
    rows: rOrder.map((r) => ({ ...R[r], n: sumR.get(r) })),
    cols: cOrder.map((c) => ({ ...C[c], n: sumC.get(c) })),
    cells: cells.map(([r, c, n]) => [at.get(r), cAt.get(c), n, n / sumR.get(r), n / sumC.get(c)]),
  };
}

// The places in a path of dots, "m3-40h0m0 7h0…", each step counted from the dot before.
export function spots(d) {
  let x = 0, y = 0;
  return [...d.matchAll(/m(-?\d+) ?(-?\d+)h0/g)].map(([, dx, dy]) => [x += +dx, y += +dy]);
}

// Discs of radius `r` as pixels. One disc has half of `most`; each doubling of the discs over a pixel adds an equal step, and
// the tallest stack reaches `most`. The colour is the mean of the discs there. `groups` are {rgb, at: [[x, y]…]}.
export function ink(groups, r, most, width, height) {
  const count = new Float32Array(width * height), sum = new Float32Array(3 * width * height), out = new Uint8ClampedArray(4 * width * height);
  let top = 2;
  for (const { rgb, at } of groups) for (const [x, y] of at) {
    for (let j = Math.max(0, Math.floor(y - r - 1)); j <= Math.min(height - 1, y + r + 1); j++) {
      for (let i = Math.max(0, Math.floor(x - r - 1)); i <= Math.min(width - 1, x + r + 1); i++) {
        const part = Math.min(1, r + 0.5 - Math.hypot(i + 0.5 - x, j + 0.5 - y)), q = j * width + i; // smooth at the rim
        if (part <= 0) continue;
        count[q] += part;
        for (let c = 0; c < 3; c++) sum[3 * q + c] += part * rgb[c];
        if (count[q] > top) top = count[q];
      }
    }
  }
  const steps = Math.log2(top);
  for (let q = 0; q < count.length; q++) {
    const n = count[q];
    if (!n) continue;
    for (let c = 0; c < 3; c++) out[4 * q + c] = sum[3 * q + c] / n;
    out[4 * q + 3] = 255 * (most / 2) * (n < 1 ? n : 1 + Math.log2(n) / steps);
  }
  return out;
}
