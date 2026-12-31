// What a row of the post table says, for the pages that draw their rows in the browser. entity.html has the same row.
import { bar, esc, pathOf } from "./lib.js";

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const nice = (iso) => DATE.format(new Date(`${iso.slice(0, 10)}T00:00Z`));
const names = (refs, list) => list.map((i) => refs[i][1]).join(", ");

// `second`: the date on which a second byline appears; a byline before it gets an asterisk.
export function postRow({ refs, columns: c }, i, base, second = "") {
  const [first, ...more] = c.stones[i], stone = refs.stones[first];
  const star = c.byline[i] !== null && second && c.date[i] && c.date[i] < second ? "<sup>*</sup>" : "";
  return `<tr><td class="d"><time datetime="${esc(c.date[i])}">${nice(c.date[i])}</time><td class="t"><a dir="auto" href="${base}posts/${esc(c.pid[i])}/">${esc(c.title[i])}</a>`
    + `<td class="by">${c.byline[i] === null ? "" : esc(refs.bylines[c.byline[i]][1])}${star}<td class="tg"><span dir="auto">${esc(names(refs.tags, c.tags[i]))}</span><td class="c">${esc(names(refs.ciphers, c.ciphers[i]))}`
    + `<td class="src">${stone ? `<a dir="auto" href="${base}${esc(pathOf({ kind: "stone", key: stone[0] }))}">${esc(stone[1])}</a>` : ""}<td class="yr">${esc(stone?.[2] ?? "")}${more.length ? ` <small>+${more.length}</small>` : ""}`
    + `<td class="w">${c.words[i]?.toLocaleString("en") ?? ""}<td class="b">${bar(c.words[i], c.read[i], c.exact[i])}`;
}

// The posts of the index as the date plot wants them.
export const postNotes = ({ refs, columns: c }, base, which = c.pid.keys()) => [...which].map((i) => ({
  date: c.date[i], href: `${base}posts/${c.pid[i]}/`, title: c.title[i], words: c.all_words[i],
  note: refs.stones[c.stones[i][0]]?.[1] ?? names(refs.ciphers, c.ciphers[i]) }));

// Clipped names show in full, and a bar says its parts, when pointed at.
export function spellOut(table) {
  table.addEventListener("pointerover", (e) => {
    const td = e.target.closest("td");
    if (!td || td.title) return;
    const line = td.querySelector("a, span") ?? td;
    if (td.classList.contains("b")) {
      const i = td.querySelector("i");
      if (!i) return;
      const [x, r] = ["--x", "--r"].map((v) => i.style.getPropertyValue(v)), left = (n) => `${Math.round(n * 10) / 10}%`;
      td.title = `${x ? `${left(x)} as in the source, ${left(r - x)} other reading` : `${left(r)} with a reading`}, ${left(100 - r)} without`;
    } else if (line.scrollHeight > line.clientHeight + 1 || line.scrollWidth > line.clientWidth) td.title = td.textContent.trim();
  });
}
