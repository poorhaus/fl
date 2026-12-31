// The date plot under the pointer: the nearest dot gets a ring, its post's name, and one real link, so that opening it in
// a new tab works too. Without this script the plot stays a picture, and the table has every post.
import { esc, height, openAxis } from "./lib.js";
import { drawDots } from "./dots.js";

// `posts` gives the plotted posts as {date, href, title, note, words}; it may have to load them.
export function follow(figure, posts) {
  const axis = openAxis(figure.dataset.from, figure.dataset.to);
  const field = figure.querySelector(".field"), a = document.createElement("a");
  a.className = "at";
  a.tabIndex = -1; // the table is the way for the keyboard
  a.hidden = true;
  field.append(a);
  const redraw = drawDots(figure);
  let given = null, list = null, at = null, shown = -1, asked = null;

  async function load() {
    const now = await (asked ??= posts());
    if (now !== given) { given = now; list = now.filter((p) => axis.month(p.date) >= 0); at = null; }
  }

  function show(e) {
    const svg = field.querySelector(".pts svg");
    if (!list?.length || !svg || a.contains(e.target)) return;
    const box = svg.getBoundingClientRect(), frame = field.getBoundingClientRect(), view = svg.viewBox.baseVal;
    at ??= list.map((p) => [axis.day(p.date), height(p.words, Number(svg.dataset.floor))]);
    const sx = box.width / axis.days, sy = box.height / view.height, px = e.clientX - box.left, py = e.clientY - box.top;
    // A dot's place in the plot: `view.y` is its top, and heights count upwards.
    const down = (v) => (-v - view.y) * sy;
    let near = -1, least = Infinity;
    at.forEach(([x, v], i) => {
      const d = (x * sx - px) ** 2 + (down(v) - py) ** 2;
      if (d < least) [near, least] = [i, d];
    });
    if (near !== shown) {
      shown = near;
      const p = list[near];
      a.href = p.href;
      a.innerHTML = `<span><time>${esc(p.date)}</time> <b dir="auto">${esc(p.title)}</b> <small>${p.words.toLocaleString("en")} words</small>${p.note ? ` <small dir="auto">${esc(p.note)}</small>` : ""}</span>`;
      a.style.left = `${box.left - frame.left + at[near][0] * sx}px`;
      a.style.top = `${box.top - frame.top + down(at[near][1])}px`;
      a.classList.toggle("left", at[near][0] > axis.days / 2);
    }
    a.hidden = false;
  }

  const reach = (e) => load().then(() => show(e)).catch(() => { asked = null; });
  // Only the panel of the dots answers: the bars under it and their label have links of their own.
  const onDots = (e) => e.target.closest(".pts");
  field.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || a.contains(e.target)) return;
    if (onDots(e)) reach(e);
    else a.hidden = true;
  });
  // A mouse has the ring under it already and follows the link. A finger first brings up the name; tapping that follows it.
  field.addEventListener("click", (e) => {
    if (a.contains(e.target) || !onDots(e)) return;
    if (e.pointerType !== "mouse") reach(e);
    else if (!a.hidden) a.click();
  });
  figure.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") a.hidden = true; });
  return () => { asked = null; given = null; shown = -1; a.hidden = true; redraw(); }; // call when the posts have changed
}
