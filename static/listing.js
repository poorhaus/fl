// Narrow and sort a listing that is already complete in the page.
import { findable, fold } from "./lib.js";
import { spellOut } from "./posts.js";
import { sortable } from "./sort.js";

const table = document.getElementById("list"), body = table.tBodies[0];
const only = document.getElementById("only"), shown = document.getElementById("shown");
const rows = [...body.rows].map((tr) => ({ tr, text: findable(tr), kind: tr.dataset.kind }));
const kind = document.getElementById("kind"); // on the list of tags only

function narrow() {
  const q = fold(only.value), k = kind?.value ?? "";
  let n = 0;
  for (const r of rows) {
    r.tr.hidden = !r.text.includes(q) || (k !== "" && r.kind !== k);
    n += !r.tr.hidden;
  }
  shown.textContent = q || k ? `${n.toLocaleString("en")} of ${rows.length.toLocaleString("en")}` : rows.length.toLocaleString("en");
  const p = new URLSearchParams();
  if (q) p.set("q", only.value);
  if (k) p.set("kind", k);
  history.replaceState(null, "", location.pathname + (p.size ? `?${p}` : ""));
}

for (const t of document.querySelectorAll("table.list")) sortable(t);

const asked = new URLSearchParams(location.search);
only.value = asked.get("q") ?? "";
if (kind) { kind.value = asked.get("kind") ?? ""; if (kind.selectedIndex < 0) kind.value = ""; kind.addEventListener("change", narrow); }
document.getElementById("controls").hidden = false;
spellOut(table);
only.addEventListener("input", narrow);
if (only.value || kind?.value) narrow();
