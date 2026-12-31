// Point at a word of the reading and its original lights up, and the other way round.
// Words are separated by plain spaces and correspond by position (see text.py), so no markup is needed.
const marks = globalThis.Highlight && CSS.highlights ? new Highlight() : null;
if (marks) CSS.highlights.set("word", marks);

function wordAt(p, x, y) {
  const at = document.caretPositionFromPoint?.(x, y);
  const range = at ? null : document.caretRangeFromPoint?.(x, y);
  const node = at?.offsetNode ?? range?.startContainer, offset = at?.offset ?? range?.startOffset;
  if (node?.nodeType !== 3 || !p.contains(node)) return -1;
  const before = document.createRange();
  before.setStart(p, 0);
  before.setEnd(node, offset);
  return before.toString().split(" ").length - 1;
}

function rangeOf(p, index) {
  const parts = p.textContent.split(" ");
  if (index >= parts.length) return null;
  let start = 0;
  for (let i = 0; i < index; i++) start += parts[i].length + 1;
  const range = document.createRange(), walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  let from = start, to = start + parts[index].length, open = false;
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!open && from <= n.length) { range.setStart(n, from); open = true; }
    if (to <= n.length) { range.setEnd(n, to); return range; }
    from -= n.length;
    to -= n.length;
  }
  return null;
}

if (marks) {
  document.querySelector(".body").addEventListener("pointermove", (e) => {
    marks.clear();
    const pair = e.target.closest(".pair"), p = e.target.closest(".rd, .fl");
    if (!pair || !p) return;
    const i = wordAt(p, e.clientX, e.clientY);
    if (i >= 0) for (const side of pair.querySelectorAll(".rd, .fl")) { const r = rangeOf(side, i); if (r) marks.add(r); }
  });
}

// Remember which text the reader prefers.
const choice = document.querySelector(".view");
try {
  const kept = document.getElementById(localStorage.getItem("fl-view"));
  if (kept) kept.checked = true;
  choice.addEventListener("change", (e) => localStorage.setItem("fl-view", e.target.id));
} catch { /* storage is off */ }
