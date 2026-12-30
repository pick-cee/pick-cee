// Draws assets/banner-dark.svg and assets/banner-light.svg: the top of akinloluwa.dev as one picture. The desk
// is drawn by the portfolio's own line engine, so it matches the site. Run it from the portfolio folder, which
// sits beside this one, after a build there (the font comes from it):
//
//   cd ../akinloluwa-portfolio && npx tsx ../pick-cee/scripts/banner.mts
//
// GitHub shows a README's pictures without running any code, so the desk moves the way a flip book does. Each
// thing that moves (the two cars, the typing, the steam) is drawn frame by frame at its own pace, and the picture
// shows one frame of each at a time. The rest is drawn once. A car looks the same wherever it is on a straight, so
// it's drawn once for each way it can face and moved into place. Under reduced motion only the first frame shows.

import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { add, circle, clamp, compact, createPen, ease, frame, hull, mul, on, rnd, roundRect, TAU, unit, X, Y, Z, type Pen, type Stroke, type V2, type V3 } from "../../akinloluwa-portfolio/lib/line/pen";
import { football, lap, lapLength, racer, steam, type Car } from "../../akinloluwa-portfolio/lib/line/props";

const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const repo = path.join(here, "..");
const site = path.join(repo, "..", "akinloluwa-portfolio");
const sharp = createRequire(path.join(site, "package.json"))("sharp") as typeof import("sharp");

const { cos, round, sin } = Math;

/* ---------- the words, as the site has them (content/site.ts) ---------- */

const NAME = "Akinloluwa Olumuyide";
const TITLES = "Senior software engineer, AI engineer";
// The home page's opening sentence, broken where the site breaks it at full width. Names are in full ink.
const LEAD: [text: string, ink?: "lead" | "name"][][] = [
  [["I’m a software engineer. Mostly backend,", "lead"]],
  [["and these days a lot of AI.", "lead"], [" I co‑founded"]],
  [["Gethsemane Tech", "name"], [", where I’m CTO. We built"]],
  [["Klina", "name"], [", a home services marketplace live in"]],
  [["the UK and Nigeria. At "], ["Nestcoin", "name"], [" (Metaverse"]],
  [["Magna), I build game systems that serve"]],
  [["millions of plays a day."]],
];
const OFF = "Off the clock: Barça, Mercedes and Ferrari";
const URL_TEXT = "akinloluwa.dev";
const SPOKEN =
  "Akinloluwa Olumuyide, senior software engineer and AI engineer. I’m a software engineer. Mostly backend, and these days a lot of AI. I co-founded Gethsemane Tech, where I’m CTO. We built Klina, a home services marketplace live in the UK and Nigeria. At Nestcoin (Metaverse Magna), I build game systems that serve millions of plays a day.";

/* ---------- the colours, as app/globals.css has them ---------- */

type Theme = { name: "dark" | "light"; bg: string; ink: string; grey: string; edge: string; line: string; lime: string; limeEdge: string; onLime: string; lampOn: number };
const THEMES: Theme[] = [
  { name: "dark", bg: "#141713", ink: "#eef0e4", grey: "#9ca294", edge: "#2a2f27", line: "#d4dab8", lime: "#d3e68a", limeEdge: "#d3e68a", onLime: "#20241c", lampOn: 1 },
  { name: "light", bg: "#ffffff", ink: "#17191a", grey: "#656a68", edge: "#e6e8e2", line: "#26352c", lime: "#cfe07a", limeEdge: "#26352c", onLime: "#26352c", lampOn: 0 },
];
// color-mix(in srgb, a p%, b), worked out here so the picture needs nothing new from the browser.
const blend = (a: string, b: string, p: number) => {
  const c = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [c(a), c(b)];
  return `#${x.map((v, i) => round(v * p + y[i]! * (1 - p)).toString(16).padStart(2, "0")).join("")}`;
};

/* ---------- the page ---------- */

const W = 1200;
const H = 480;
const SIDE = 48;
const BAR = 66;
const FLOOR = 436;
// Where the desk goes: from just under the bar to just above the floor line, centred on DESK_X.
const DESK_TOP = BAR + 18;
const DESK_X = 872;

// What moves, how many frames a second it gets, and how long it takes to come round again.
const TRACKS = {
  car: { fps: 20, loop: 12 },
  type: { fps: 8, loop: 12 },
  steam: { fps: 8, loop: 4 },
} as const;
type Track = keyof typeof TRACKS | "still";
// A car is drawn facing every 7.5 degrees, which is close enough at this size.
const FACES = 48;
const TURN = TAU / FACES;

/* ---------- the desk, as in lib/line/scenes/desk.ts, timed to loop ---------- */

type Place = { k: number; cx: number; cy: number };
type Item = { track: Track; stroke?: Stroke; car?: { hue: string; face: number; at: V2 } };

// The same drawing as the site's. The cars do one lap in 12 seconds, eight lines are typed in 12 seconds and
// the steam comes round every 4, so each loops cleanly. The lamp, the cable and the ball keep still here: on the
// site they move only a little, and here every frame of them would cost a full copy. The cable leaves the desk
// and runs along the floor line instead of down a page.
function desk(t: number, lampOn: number, place: Place): Item[] {
  const pen = createPen(place);
  const items: Item[] = [];
  let done = 0;
  const take = (track: Track) => {
    while (done < pen.strokes.length) items.push({ track, stroke: pen.strokes[done++]! });
  };
  const F = -128;
  const legs: V2[] = [[-150, -76], [142, -76], [-150, 68], [142, 68]];
  for (const [x, y] of legs) pen.box([x, y, F], [8, 8, 120]);
  pen.box([-160, -85, -8], [320, 170, 8], 10);
  const pool: V3 = [-48, 4, 0.2];
  if (lampOn > 0.01) pen.disc(pool, 52 * lampOn, Z, "g");
  const w = 168;
  const h = 136;
  const r = 34;
  const ox = -92;
  const oy = -56;
  pen.face(on(roundRect(w, h, r, 8), [ox, oy, 0], X, Y), "d");
  const gap = 84 + 26 * sin((TAU * t) / TRACKS.car.loop);
  const dist = (lapLength(w, h, r) * t) / TRACKS.car.loop;
  const car = (s: number, hue: string): Car => {
    const [x, y, heading] = lap(w, h, r, s);
    return { x: ox + x, y: oy + y, heading, hue };
  };
  const cars = [car(dist, "red"), car(dist - gap, "teal")];
  const behind = (c: Car) => c.y < -24 || c.x < -64;
  const byDepth = (a: Car, b: Car) => pen.depth([a.x, a.y, 0]) - pen.depth([b.x, b.y, 0]);
  const park = (c: Car) => {
    take("still");
    items.push({ track: "car", car: { hue: c.hue, face: ((round(c.heading / TURN) % FACES) + FACES) % FACES, at: pen.pt([c.x, c.y, 0]) } });
  };
  const b: V3 = [-128, -52, 0];
  const el: V3 = [-160, -20, 70];
  const hd: V3 = [-92, -50, 118];
  const ax = unit([0.42, 0.5, -0.95]);
  pen.cyl(b, 19, 4);
  pen.rod(add(b, [0, 0, 5]), el, 1.5);
  pen.rod(el, hd, 1.5);
  pen.ball(el, 3.4);
  if (lampOn > 0.01) {
    const lo = add(hd, mul(ax, 24));
    const FF = frame(ax);
    const m = on(circle(20), lo, FF[0], FF[1])
      .map(pen.pt)
      .concat(on(circle(52 * lampOn), pool, X, Y).map(pen.pt));
    pen.put("g2", hull(m));
  }
  pen.cone(hd, 7, add(hd, mul(ax, 25)), 21, lampOn > 0.5 ? "o lit" : "o");
  for (const c of cars.filter(behind).sort(byDepth)) park(c);
  pen.solid(on(roundRect(112, 74, 6), [-64, -24, 0], X, Y), [0, 0, 3.6]);
  for (let a = 0; a < 4; a++) pen.line(on([[8, 14 + a * 8], [104, 14 + a * 8]], [-64, -24, 3.6], X, Y), "i");
  pen.face(on(roundRect(32, 18, 3), [-24, 25, 3.6], X, Y), "i");
  const ti = 0.24;
  const v: V3 = [0, -sin(ti), cos(ti)];
  const nn: V3 = [0, cos(ti), sin(ti)];
  const so: V3 = [-64, -24, 4];
  pen.solid(on(roundRect(112, 72, 6), so, X, v), mul(nn, -3));
  if (pen.sees(nn)) {
    pen.face(on(roundRect(102, 62, 3), add(so, add(mul(X, 5), mul(v, 5))), X, v), "i");
    take("still");
    // Eight lines a loop, and the same eight every loop, so it never jumps.
    const row = t / 1.5 + 8;
    const hr = Math.floor(row);
    const fr = row - hr;
    const sh = ease(fr / 0.25);
    for (let a = 0; a < 7; a++) {
      const id = (hr - a) % 8;
      const len = 22 + rnd(id + 3) * 52;
      const ind = [0, 8, 8, 16, 8, 0, 8, 16][id]!;
      const typed = a ? 1 : clamp((fr - 0.18) / 0.62);
      const yy = 10 + (a - 1 + sh) * 8;
      if (yy < 8 || yy > 60) continue;
      const x0 = 11 + ind;
      const x1 = x0 + len * typed;
      const pt = (x: number, y: number) => add(so, add(mul(X, x), mul(v, y)));
      if (typed > 0) pen.line([pt(x0, yy), pt(x1, yy)], a ? "i" : "b");
      if (!a && (typed < 1 || sin(TAU * t * 1.5) > 0)) pen.face(on([[0, 0], [2.6, 0], [2.6, 5], [0, 5]], pt(x1 + 2, yy - 2.5), X, v), "l");
    }
    take("type");
  }
  for (const c of cars.filter((c) => !behind(c)).sort(byDepth)) park(c);
  const M: V3 = [122, 18, 0];
  pen.curve([add(M, [10, -8, 19]), add(M, [19, -15, 18]), add(M, [20, -16, 8]), add(M, [11, -9, 5])], "o2");
  pen.cyl(M, 13, 24);
  pen.disc(add(M, [0, 0, 22]), 10.5, Z, "i");
  take("still");
  [-4, 0, 4].forEach((q, i) => steam(pen, add(M, [q, -q, 28]), (t * TAU) / (1.5 * TRACKS.steam.loop) + i * 1.7, 26 + (i % 2) * 8, 4));
  take("steam");
  // The cable: off the desk, down to the floor, and away along it to the left.
  const foot = pen.pt([66, 140, F]);
  pen.curve(
    [
      [48, 6, 2],
      [66, 12, 1],
      [84, 42, 1],
      [88, 78, 1],
      [88, 88, -6],
      [88, 92, -50],
      [88, 94, -100],
      [86, 108, F + 6],
      [66, 140, F],
      [foot[0] - 30, FLOOR - 6],
      [foot[0] - 70, FLOOR],
      [foot[0] - 110, FLOOR],
    ],
    "c",
  );
  pen.line([pen.under([foot[0] - 110, FLOOR]), pen.under([SIDE, FLOOR])], "c");
  const B: V3 = [165, 139, F + 19];
  pen.disc([B[0], B[1], F], 17, Z, "g3");
  football(pen, B, 19, unit([0.7, 0.7, 0]), -0.7);
  take("still");
  return items;
}

// A car at the middle of the page, facing one way, for the picture to move into place. It's about 25 pixels
// long here, so each outline keeps only the points that move it by more than a fifth of a pixel.
function carShape(face: number, k: number): Stroke[] {
  const pen: Pen = createPen({ k, cx: 0, cy: 0 });
  racer(pen, { x: 0, y: 0, heading: face * TURN, hue: "hue" });
  return pen.strokes.map((s) => ({ ...s, d: thin(s.d, 0.2) }));
}

// Fewer points along a run of straight lines (Ramer, Douglas and Peucker). Curves are left as they are.
function thin(d: string, tolerance: number): string {
  if (!/^M[^MC]*Z?$/.test(d)) return d;
  const closed = d.endsWith("Z");
  const p = d.replace(/[MLZ]/g, " ").trim().split(/\s+/).map(Number);
  const pts: V2[] = [];
  for (let i = 0; i < p.length; i += 2) pts.push([p[i]!, p[i + 1]!]);
  const keep = new Array<boolean>(pts.length).fill(false);
  keep[0] = keep[pts.length - 1] = true;
  const away = (q: V2, a: V2, b: V2) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const len = Math.hypot(dx, dy);
    return len ? Math.abs(dx * (a[1] - q[1]) - dy * (a[0] - q[0])) / len : Math.hypot(q[0] - a[0], q[1] - a[1]);
  };
  const walk = (a: number, b: number) => {
    let [far, at] = [0, -1];
    for (let i = a + 1; i < b; i++) {
      const x = away(pts[i]!, pts[a]!, pts[b]!);
      if (x > far) [far, at] = [x, i];
    }
    if (at >= 0 && far > tolerance) {
      keep[at] = true;
      walk(a, at);
      walk(at, b);
    }
  };
  // A closed outline starts and ends at one point, so it's split at the point furthest from it first.
  if (closed && pts.length > 3) {
    let [far, at] = [0, 1];
    pts.forEach((q, i) => {
      const x = Math.hypot(q[0] - pts[0]![0], q[1] - pts[0]![1]);
      if (x > far) [far, at] = [x, i];
    });
    keep[at] = true;
    walk(0, at);
    walk(at, pts.length - 1);
  } else walk(0, pts.length - 1);
  const kept = pts.filter((_, i) => keep[i]);
  return `M${kept.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join("L")}${closed ? "Z" : ""}`;
}

// Draws it once at scale 1 to see how big it is, leaving out the cable, which goes wherever the page needs.
function fit(): Place {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { stroke } of desk(0, 1, { k: 1, cx: 0, cy: 0 })) {
    if (!stroke || stroke.cls === "c") continue;
    const v = stroke.d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    for (let i = 0; i < v.length; i += 2) {
      [x0, x1] = [Math.min(x0, v[i]!), Math.max(x1, v[i]!)];
      [y0, y1] = [Math.min(y0, v[i + 1]!), Math.max(y1, v[i + 1]!)];
    }
  }
  const k = (FLOOR - 10 - DESK_TOP) / (y1 - y0);
  return { k, cx: DESK_X - ((x0 + x1) / 2) * k, cy: DESK_TOP - y0 * k };
}
const PLACE = fit();

/* ---------- what never moves, once, and each moving thing, frame by frame ---------- */

const paths = (strokes: Stroke[]) => strokes.map((s) => `<path class="${s.cls}" d="${compact(s.d)}"${s.fade < 1 ? ` opacity="${s.fade}"` : ""}/>`).join("");
const n = (v: number) => String(Number(v.toFixed(1)));

function art(lampOn: number) {
  const key = (s: Stroke) => `${s.cls}|${s.d}|${s.fade}`;
  const first = desk(0, lampOn, PLACE);
  const still = first.filter((x) => x.track === "still").map((x) => x.stroke!);
  // Between each pair of still lines, what each moving thing draws there in each of its frames.
  const slots: Record<string, string[]>[] = Array.from({ length: still.length + 1 }, () => ({}));
  const faces = new Set<number>();
  for (const [name, { fps, loop }] of Object.entries(TRACKS)) {
    for (let i = 0; i < fps * loop; i++) {
      let k = 0;
      for (const x of desk(i / fps, lampOn, PLACE)) {
        if (x.track === "still") {
          if (key(x.stroke!) !== key(still[k]!)) throw new Error(`The still lines aren't still: ${name} frame ${i}, line ${k}.`);
          k++;
          continue;
        }
        if (x.track !== name) continue;
        const at = (slots[k]![name] ??= Array.from({ length: fps * loop }, () => ""));
        if (x.car) {
          faces.add(x.car.face);
          at[i] += `<use href="#car${x.car.face}" x="${n(x.car.at[0])}" y="${n(x.car.at[1])}" class="${x.car.hue}"/>`;
        } else at[i] += paths([x.stroke!]);
      }
    }
  }
  const defs = [...faces].sort((a, b) => a - b).map((f) => `<g id="car${f}">${paths(carShape(f, PLACE.k))}</g>`).join("");
  let out = "";
  slots.forEach((slot, k) => {
    for (const [name, frames] of Object.entries(slot)) {
      const { fps } = TRACKS[name as keyof typeof TRACKS];
      frames.forEach((inner, i) => {
        if (inner) out += `<g class="fr ${name}${i ? "" : " first"}"${i ? ` style="animation-delay:${Number((i / fps).toFixed(4))}s"` : ""}>${inner}</g>`;
      });
    }
    if (k < still.length) out += paths([still[k]!]);
  });
  return { defs, out };
}

/* ---------- the rest of the picture ---------- */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function banner(theme: Theme, font: string, face: string) {
  const { bg, ink, grey, edge, line, lime, limeEdge, onLime } = theme;
  const drawn = art(theme.lampOn);
  // The drawing's rules aren't scoped to it: the cars are drawn once in <defs> and used, and a used copy is
  // styled where its original is.
  const css = `
@font-face{font-family:Geist;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 900}
text{font-family:Geist,system-ui,sans-serif}
.who{font-size:15px;font-weight:500;fill:${ink}}
.titles{font-size:13.5px;fill:${grey}}
.lead{font-size:22px;letter-spacing:-0.37px;font-weight:400;fill:${grey}}
.lead .ink{font-weight:450;fill:${ink}}
.lead .name{fill:${ink}}
.small{font-size:13px;fill:${grey}}
path{fill:none;stroke:${line};stroke-width:1.2;stroke-linecap:round;stroke-linejoin:round}
.o,.f{fill:${bg}}
.c{stroke-width:1.3}
.i,.f{stroke:${blend(line, bg, 0.42)}}
.d{stroke:${blend(line, bg, 0.3)};stroke-dasharray:1 5}
.s{stroke:${blend(line, bg, 0.34)}}
.k{fill:${line};stroke-width:.6}
.l,.lit{fill:${lime}}
.l{stroke:${limeEdge}}
.g{fill:${lime};stroke:none;opacity:.2}
.g2{fill:${lime};stroke:none;opacity:.1}
.g3{fill:${blend(line, bg, 0.07)};stroke:none}
.hue{fill:var(--hue)}
.red{--hue:#e5482f}
.teal{--hue:#3bb5a6}
.rule{stroke:${blend(line, bg, 0.24)};stroke-width:1}
.cap{fill:${bg}}
.glass{fill:${theme.lampOn ? lime : bg};stroke:${theme.lampOn ? lime : line}}
.wire{stroke:${onLime};stroke-width:1}
g.fr{visibility:hidden}
g.first{visibility:visible}
@media (prefers-reduced-motion:no-preference){
${Object.entries(TRACKS)
  .map(([name, { fps, loop }]) => `g.${name}{animation:${name} ${loop}s step-end infinite}@keyframes ${name}{0%{visibility:visible}${Number((100 / (fps * loop)).toFixed(4))}%,100%{visibility:hidden}}`)
  .join("\n")}
}`;

  let y = 154;
  const lead = LEAD.map((parts) => {
    const spans = parts.map(([text, kind]) => (kind ? `<tspan class="${kind === "lead" ? "ink" : "name"}">${esc(text)}</tspan>` : esc(text))).join("");
    const row = `<text class="lead" x="${SIDE}" y="${y}" xml:space="preserve">${spans}</text>`;
    y += 33;
    return row;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t">
<title id="t">${esc(SPOKEN)}</title>
<style>${css}</style>
<defs><clipPath id="page"><rect width="${W}" height="${H}" rx="16"/></clipPath><clipPath id="face"><rect x="${SIDE}" y="15" width="36" height="36" rx="8"/></clipPath>${drawn.defs}</defs>
<g clip-path="url(#page)">
<rect width="${W}" height="${H}" fill="${bg}"/>
<image href="data:image/jpeg;base64,${face}" x="${SIDE}" y="15" width="36" height="36" clip-path="url(#face)"/>
<text class="who" x="${SIDE + 48}" y="30">${esc(NAME)}</text>
<text class="titles" x="${SIDE + 48}" y="48">${esc(TITLES)}</text>
<path class="rule" d="M0 ${BAR + 0.5}H${W}"/>
<g transform="translate(${W - SIDE - 24} -4)"><circle cx="16" cy="40" r="14" fill="${lime}" opacity="${theme.lampOn ? 0.13 : 0}"/><path d="M16 -60V28"/><path class="glass" d="M13.2 33C13.2 35.6 9.6 36.6 9.6 41a6.4 6.4 0 0 0 12.8 0C22.4 36.6 18.8 35.6 18.8 33Z"/><path class="cap" d="M13.2 29.2q0-1.2 1.2-1.2h3.2q1.2 0 1.2 1.2V33h-5.6z"/><path class="wire" d="M13.6 41.6l1.6-2.6 1.6 2.8 1.6-2.6"/></g>
${lead.join("\n")}
<g>${drawn.out}</g>
<text class="small" x="${SIDE}" y="${FLOOR + 30}">${esc(OFF)}</text>
<text class="small" x="${W - SIDE}" y="${FLOOR + 30}" text-anchor="end">${esc(URL_TEXT)}</text>
</g>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="15.5" fill="none" stroke="${edge}"/>
</svg>
`;
}

// The Geist file the site's build fetched for latin text, and the small photo from the site's bar.
const media = path.join(site, ".next", "static", "media");
const fontFile = fs.readdirSync(media).find((f) => /-s\.p\..*\.woff2$/.test(f));
if (!fontFile) throw new Error("Build the portfolio first (npm run build): its Geist font is read from .next/static/media.");
const font = fs.readFileSync(path.join(media, fontFile)).toString("base64");
const face = (await sharp(path.join(site, "assets", "photos", "akin-green-arch-face.jpg")).resize(96, 96).jpeg({ quality: 78 }).toBuffer()).toString("base64");

for (const theme of THEMES) {
  const svg = await banner(theme, font, face);
  const file = path.join(repo, "assets", `banner-${theme.name}.svg`);
  fs.writeFileSync(file, svg);
  console.log(`${path.relative(repo, file)}: ${(svg.length / 1024).toFixed(0)} KB`);
}
