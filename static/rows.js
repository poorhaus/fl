// Tables made beforehand: sort them, spell out what a row had to shorten, and connect the date plot with its posts.
import { postNotes, spellOut } from "./posts.js";
import { follow } from "./plot.js";
import { sortable } from "./sort.js";

const base = document.documentElement.dataset.base;
const figure = document.getElementById("dates"), table = document.querySelector("table.posts");
if (figure?.querySelector(".pts")) {
  follow(figure, figure.dataset.src
    ? () => fetch(base + "data/index/posts.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => postNotes(d, base))
    : async () => [...table.querySelectorAll("tr:has(time)")].map((tr) => ({
      date: tr.querySelector("time").dateTime, href: tr.querySelector(".t a").href, title: tr.querySelector(".t").textContent,
      words: Number(tr.dataset.a), note: tr.querySelector(".src")?.textContent || tr.querySelector(".c")?.textContent })));
}
if (table) spellOut(table);
for (const t of document.querySelectorAll("table.posts, table.cross, table.list")) sortable(t);
