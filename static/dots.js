// The dots of the date plot, drawn so that a crowd reads as a crowd: a dark centre for each post, on discs whose ink counts
// how many lie on each other. Without this script they stay the plain dots of the picture, which is also where their
// places, size and colours come from.
import { ink, spots } from "./lib.js";

const dark = matchMedia("(prefers-color-scheme: dark)");

// Red, green and blue of any colour that CSS can write.
function channels(colour) {
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = c.height = 1;
  g.fillStyle = colour;
  g.fillRect(0, 0, 1, 1);
  return g.getImageData(0, 0, 1, 1).data.slice(0, 3);
}

export function drawDots(figure) {
  const sizes = new ResizeObserver(draw);
  let watched = null;

  function draw() {
    const box = figure.querySelector(".pts"), svg = box?.querySelector("svg");
    if (watched !== box) {
      sizes.disconnect();
      watched = box;
      if (box) return void sizes.observe(box); // which draws
    }
    const paths = svg ? [...svg.querySelectorAll("path:not(.grid)")] : [];
    if (!paths.length || !svg.clientWidth) return;
    const style = getComputedStyle(figure), share = (name) => parseFloat(style.getPropertyValue(name));
    const wide = Math.max(...paths.map((p) => parseFloat(getComputedStyle(p).strokeWidth))), edge = Math.ceil(wide); // room at the border
    const scale = devicePixelRatio, w = svg.clientWidth + 2 * edge, h = svg.clientHeight + 2 * edge, r = (wide / 2) * scale;
    const canvas = box.querySelector("canvas") ?? box.appendChild(document.createElement("canvas"));
    canvas.ariaHidden = "true";
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    canvas.style.cssText = `inset: ${-edge}px; width: ${w}px; height: ${h}px`;
    const [x0, y0, days, units] = svg.getAttribute("viewBox").split(" ").map(Number);
    const groups = paths.map((p) => {
      const colour = getComputedStyle(p).stroke;
      return { colour, rgb: channels(colour), at: spots(p.getAttribute("d")).map(([x, y]) =>
        [(edge + ((x - x0) / days) * svg.clientWidth) * scale, (edge + ((y - y0) / units) * svg.clientHeight) * scale]) };
    });
    const g = canvas.getContext("2d");
    g.putImageData(new ImageData(ink(groups, r, share("--crowd"), canvas.width, canvas.height), canvas.width), 0, 0);
    g.globalAlpha = share("--centre");
    for (const { colour, at } of groups) {
      g.fillStyle = colour;
      g.beginPath();
      for (const [x, y] of at) { g.moveTo(x + r / 2, y); g.arc(x, y, r / 2, 0, 2 * Math.PI); }
      g.fill();
    }
    box.classList.add("drawn");
  }

  dark.addEventListener("change", draw);
  draw();
  return draw;
}
