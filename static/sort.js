// Table heads that sort: a button in each, both directions, `aria-sort` on the head that holds the order.
import { compare, fold, nextSort } from "./lib.js";

// Turns the heads of `table` into buttons and calls `apply` with the chosen {key, dir}. A head with `data-key` sorts by
// its column; the head over the sparklines has a button for each stretch of years, "span:n".
export function heads(table, apply, sort) {
  const cells = [...table.tHead.rows[0].cells], buttons = [];
  const button = (at, key, numeric, label) => {
    const b = document.createElement("button");
    b.type = "button";
    buttons.push({ b, th: at, key, numeric, label });
    return b;
  };
  for (const th of cells) {
    if (th.dataset.key) {
      const b = button(th, th.dataset.key, th.dataset.sort === "num", th.textContent.trim());
      b.append(...th.childNodes);
      th.append(b);
    }
    for (const span of [...th.querySelectorAll("[data-span]")]) {
      const b = button(th, `span:${span.dataset.span}`, true, `posts in ${span.dataset.label}`);
      b.style.cssText = span.style.cssText;
      b.textContent = span.textContent;
      b.title = `Sort by posts in ${span.dataset.label}`;
      span.replaceWith(b);
    }
  }
  const stated = cells.find((th) => th.ariaSort && th.dataset.key);
  let now = sort ?? (stated ? { key: stated.dataset.key, dir: stated.ariaSort === "ascending" ? "asc" : "desc" } : { key: "", dir: "desc" });
  function show() {
    for (const th of cells) {
      const own = buttons.filter((x) => x.th === th);
      if (!own.length) continue;
      const on = own.find((x) => x.key === now.key);
      th.ariaSort = on ? (now.dir === "asc" ? "ascending" : "descending") : "none";
    }
    for (const { b, key, label } of buttons) {
      const on = key === now.key;
      b.dataset.dir = on ? now.dir : "";
      if (key.startsWith("span:")) b.ariaLabel = `Sort by ${label}${on ? `, now ${now.dir === "asc" ? "ascending" : "descending"}` : ""}`;
    }
  }
  for (const x of buttons) x.b.addEventListener("click", () => { now = nextSort(now, x.key, x.numeric); show(); apply(now); });
  show();
  return { set(s) { now = s; show(); } };
}

// The value of a row under a key: of its cell `data-v` where the text is not the value.
function value(tr, key, index, numeric) {
  if (key.startsWith("span:")) return Number(tr.querySelector("td.g")?.dataset.s?.split(",")[key.slice(5)] ?? 0);
  const td = tr.cells[index], raw = td?.dataset.v ?? td?.textContent.trim() ?? "";
  if (!numeric) return fold(raw);
  const n = parseFloat(raw.replace(/,/g, "")); // "2009 +2" and "1973?" count as their year
  return Number.isNaN(n) ? "" : n;
}

// Sort the rows of a table that is complete in the page. Headings within it stay where they are, each group sorting by
// itself. A table grouped by year keeps the years only when it is ordered by date.
export function sortable(table) {
  const years = [...table.tBodies].filter((b) => b.id), original = new Map(years.map((b) => [b, [...b.rows]]));
  let flat = null;
  const keys = new Map([...table.tHead.rows[0].cells].map((th) => [th.dataset.key, th]));
  function order(body, rows, { key, dir }) {
    const th = keys.get(key), numeric = key.startsWith("span:") || th.dataset.sort === "num";
    const of = new Map(rows.map((tr) => [tr, value(tr, key, th?.cellIndex, numeric)]));
    body.append(...rows.toSorted((a, b) => compare(of.get(a), of.get(b), dir)));
  }
  const apply = (sort) => {
    if (years.length && sort.key === "date") {
      flat?.remove();
      const bodies = sort.dir === "desc" ? years : years.toReversed();
      for (const b of bodies) {
        const [head, ...rows] = original.get(b);
        b.append(head, ...(sort.dir === "desc" ? rows : rows.toReversed()));
        table.append(b);
      }
    } else if (years.length) {
      flat ??= document.createElement("tbody");
      table.append(flat);
      order(flat, years.flatMap((b) => original.get(b).slice(1)), sort);
      for (const b of years) b.remove();
    } else {
      for (const body of table.tBodies) order(body, [...body.rows].filter((tr) => !tr.classList.contains("sub")), sort);
    }
  };
  const head = heads(table, apply);
  // A link to a year needs the years back.
  if (years.length) document.addEventListener("click", (e) => {
    const id = e.target.closest?.('a[href^="#"]')?.getAttribute("href").slice(1);
    if (!years.some((b) => b.id === id && !b.isConnected)) return;
    const sort = { key: "date", dir: "desc" };
    head.set(sort);
    apply(sort);
  });
}
