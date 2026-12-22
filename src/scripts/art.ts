import sharp from "sharp";

/** Draws the demo products' pictures, so the demo shop uses no one else's artwork. */

const toLinear = (l: number, c: number, h: number) => {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
    -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
    -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z,
  ];
};
function tone(l: number, c: number, h: number) {
  let rgb = toLinear(l, c, h);
  while (c > 0 && rgb.some((v) => v < -1e-4 || v > 1.0001)) rgb = toLinear(l, Math.max((c -= 0.005), 0), h);
  const encode = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  return `#${rgb.map((v) => Math.round(encode(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, "0")).join("")}`;
}

function randomFrom(seed: number) {
  let state = seed * 2654435761;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const W = 1200;
const H = 900;
const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0, extra = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const circle = (x: number, y: number, r: number, fill: string, extra = "") =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;

function text(words: string, x: number, y: number, size: number, fill: string, width: number, max = 3) {
  const perLine = Math.max(6, Math.floor(width / (size * 0.62)));
  const lines: string[] = [];
  for (const word of words.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && `${last} ${word}`.length <= perLine) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines
    .slice(0, max)
    .map(
      (line, i) =>
        `<text x="${x}" y="${y + i * size * 1.06}" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="${size}" fill="${fill}">${escape(line)}</text>`,
    )
    .join("");
}

export type ArtKind = "browser" | "tiles" | "brackets" | "poster" | "frame" | "book" | "slides";

/** `view` 0 is the thumbnail, 1 and 2 are the previews. */
export function drawSvg(kind: ArtKind, name: string, hue: number, seed: number, view: 0 | 1 | 2): string {
  const random = randomFrom(seed * 7 + view + 1);
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)]!;
  const dark = view === 2;
  const back = dark ? tone(0.3, 0.07, hue) : view === 1 ? tone(0.94, 0.04, hue) : tone(0.84, 0.12, hue);
  const paper = dark ? tone(0.22, 0.045, hue) : tone(0.985, 0.01, hue);
  const ink = dark ? tone(0.95, 0.03, hue) : tone(0.24, 0.05, hue);
  const deep = dark ? tone(0.72, 0.15, hue) : tone(0.5, 0.16, hue);
  const mid = dark ? tone(0.45, 0.11, hue) : tone(0.8, 0.13, hue);
  const pop = tone(0.8, 0.15, hue + (seed % 2 ? 140 : 205));
  const faint = dark ? tone(0.34, 0.05, hue) : tone(0.92, 0.035, hue);
  const shadow = 'filter="url(#s)"';
  let art = "";

  if (kind === "browser") {
    const [x, y, w] = view === 1 ? [90, 90, 1020] : [120, 130, 960];
    art += rect(x, y, w, 900, paper, 22, shadow) + rect(x, y, w, 58, ink, 22) + rect(x, y + 30, w, 28, ink);
    [pop, mid, faint].forEach((fill, i) => (art += circle(x + 34 + i * 28, y + 29, 9, fill)));
    art += rect(x + 40, y + 92, 120, 20, deep, 10);
    [0, 1, 2].forEach((i) => (art += rect(x + w - 330 + i * 90, y + 96, 64, 12, faint, 6)));
    if (seed % 3 === 0) {
      art += text(name, x + 60, y + 250, 72, ink, w * 0.9, 2) + rect(x + 60, y + 390, 210, 58, deep, 29);
      art += rect(x + 60, y + 490, w - 120, 330, mid, 20) + circle(x + w * 0.7, y + 660, 130, pop) + circle(x + w * 0.58, y + 700, 90, deep);
    } else if (seed % 3 === 1) {
      art += rect(x + w * 0.52, y + 160, w * 0.42, 400, mid, 24) + circle(x + w * 0.73, y + 350, 125, deep) + circle(x + w * 0.81, y + 285, 62, pop);
      art += text(name, x + 50, y + 260, 60, ink, w * 0.46) + rect(x + 50, y + 470, 190, 54, deep, 12);
      [0, 1, 2].forEach((i) => (art += rect(x + 50 + i * ((w - 80) / 3), y + 610, (w - 160) / 3, 260, [faint, mid, pop][i]!, 18)));
    } else {
      art += rect(x, y + 140, w, 330, deep) + text(name, x + 60, y + 280, 66, paper, w * 0.6, 2) + circle(x + w - 190, y + 305, 110, pop);
      [0, 1, 2, 3].forEach((i) => (art += rect(x + 40 + i * ((w - 60) / 4), y + 520, (w - 140) / 4, 210, i % 2 ? mid : faint, 16)));
    }
  } else if (kind === "tiles") {
    art += rect(80, 80, 500, 350, paper, 30, shadow) + text(name, 125, 190, 54, ink, 420, 3) + rect(125, 350, 150, 44, deep, 22);
    art += rect(620, 80, 500, 160, deep, 30, shadow) + rect(660, 125, 130, 70, mid, 35) + circle(755, 160, 27, paper) + rect(840, 140, 220, 16, mid, 8) + rect(840, 172, 150, 16, mid, 8);
    art += rect(620, 280, 230, 330, pop, 30, shadow) + circle(735, 400, 62, ink) + rect(675, 500, 120, 18, ink, 9) + rect(695, 535, 80, 14, ink, 7);
    art += rect(890, 280, 230, 330, paper, 30, shadow);
    [0, 1, 2, 3].forEach((i) => (art += rect(925 + i * 44, 560 - (60 + random() * 160), 28, 60 + random() * 100, i === 2 ? pop : deep, 8)));
    art += rect(80, 470, 500, 140, ink, 30, shadow) + rect(125, 533, 410, 14, mid, 7) + circle(125 + 410 * (0.3 + random() * 0.4), 540, 26, paper);
    art += rect(80, 650, 1040, 180, paper, 30, shadow);
    [0, 1, 2, 3, 4].forEach((i) => (art += circle(165 + i * 95, 740, 36, [deep, mid, pop, ink, faint][i]!)));
    art += rect(690, 715, 170, 50, faint, 25) + rect(885, 715, 190, 50, deep, 25);
  } else if (kind === "brackets") {
    art += rect(100, 100, 1000, 700, tone(0.2, 0.045, hue), 26, shadow) + rect(100, 100, 230, 700, tone(0.26, 0.05, hue), 26);
    for (let i = 0; i < 9; i++) art += rect(135 + (i % 3) * 18, 170 + i * 58, 90 + random() * 60, 13, tone(0.55, 0.06, hue), 6);
    const code = [tone(0.8, 0.13, hue), tone(0.82, 0.14, hue + 140), tone(0.88, 0.05, hue), tone(0.78, 0.12, hue + 70)];
    for (let row = 0; row < 14; row++) {
      let x = 380 + [0, 1, 2, 2, 1, 2, 3, 3, 2, 1, 1, 2, 1, 0][row]! * 42;
      for (let part = 0; part < 2 + Math.floor(random() * 3) && x < 960; part++) {
        const w = 40 + random() * 130;
        art += rect(x, 158 + row * 43, w, 15, pick(code), 7);
        x += w + 18;
      }
    }
    if (view === 0) art += rect(560, 560, 480, 200, paper, 22, shadow) + text(name, 595, 640, 42, ink, 420, 3);
  } else if (kind === "poster") {
    const size = 150;
    const fills = [deep, mid, pop, ink, paper, back];
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 8; col++) {
        const [x, y] = [col * size, row * size];
        const [a, b] = [pick(fills), pick(fills)];
        const [r, corner] = [size, Math.floor(random() * 4)];
        art += rect(x, y, size, size, a);
        if (random() < 0.3) art += circle(x + 75, y + 75, 48, b);
        else {
          const [cx, cy] = [x + (corner % 2) * size, y + Math.floor(corner / 2) * size];
          const [dx, dy] = [corner % 2 ? -r : r, corner > 1 ? -r : r];
          art += `<path d="M${cx} ${cy}h${dx}a${r} ${r} 0 0 ${corner === 0 || corner === 3 ? 1 : 0} ${-dx} ${dy}z" fill="${b}"/>`;
        }
      }
    }
    if (view === 0) art += rect(0, 600, 900, 300, paper) + text(name, 60, 715, 76, ink, 800, 2);
  } else if (kind === "frame") {
    const sky = dark ? tone(0.32, 0.09, hue) : tone(0.9, 0.08, hue + 35);
    art += rect(0, 0, W, H, sky) + circle(300 + random() * 600, 260 + random() * 90, 120, dark ? paper : pop);
    for (let i = 0; i < 5; i++) {
      const y = 430 + i * 95;
      const wave = () => (random() - 0.5) * 220;
      art += `<path d="M0 ${y + wave() / 2}C250 ${y + wave()} 420 ${y + wave()} 640 ${y + wave() / 3}S1000 ${y + wave()} 1200 ${y + wave() / 2}V900H0z" fill="${tone((dark ? 0.55 : 0.78) - i * 0.11, 0.11, hue + (i - 2) * 9)}"/>`;
    }
    for (let i = 0; i < 9; i++) {
      const [x, y, h] = [random() * W, 690 + random() * 170, 70 + random() * 90];
      art += `<path d="M${x} ${y}l${h * 0.3} ${h}h-${h * 0.6}z" fill="${tone(0.27, 0.06, hue + 20)}"/>`;
    }
  } else if (kind === "book") {
    if (view !== 1) art += circle(600, 450, 390, mid);
    const [x, y, w, h] = [390, 90, 460, 690];
    art += rect(x + 24, y + 16, w, h, tone(0.93, 0.02, hue), 8, shadow) + rect(x, y, w, h, deep, 8, shadow) + rect(x, y, 34, h, tone(0.36, 0.12, hue), 8);
    art += text(name, x + 70, y + 130, 50, dark ? ink : tone(0.98, 0.01, hue), 360, 4);
    art += seed % 2 ? circle(x + 250, y + 520, 105, pop) + circle(x + 330, y + 520, 105, mid, 'opacity="0.85"') : rect(x + 75, y + 430, 330, 24, pop) + rect(x + 75, y + 480, 250, 24, mid) + rect(x + 75, y + 530, 170, 24, paper);
  } else {
    [2, 1].forEach((i) => (art += `<g transform="rotate(${i * 4} 600 900)">${rect(170, 150, 860, 540, i === 2 ? pop : deep, 20, shadow)}</g>`));
    art += rect(150, 180, 860, 540, paper, 20, shadow) + text(name, 200, 280, 54, ink, 520, 2);
    if (view === 1) {
      art += `<path d="M200 640${Array.from({ length: 7 }, (_, i) => `L${200 + i * 125} ${620 - random() * 220 - i * 12}`).join("")}" fill="none" stroke="${deep}" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"/>`;
    } else {
      for (let i = 0; i < 6; i++) {
        const h = 60 + random() * 170;
        art += rect(210 + i * 78, 670 - h, 50, h, i === 4 ? pop : deep, 8);
      }
      art += `<circle cx="850" cy="560" r="82" fill="none" stroke="${mid}" stroke-width="42"/><path d="M850 478a82 82 0 0 1 71 123" fill="none" stroke="${deep}" stroke-width="42"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs><filter id="s" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="${tone(0.2, 0.06, hue)}" flood-opacity="0.28"/></filter></defs>${rect(0, 0, W, H, back)}${art}</svg>`;
}

export const toPng = (svg: string, width = 1200) =>
  sharp(Buffer.from(svg), { density: (72 * width) / W }).resize(width).png({ compressionLevel: 8, palette: true, effort: 2 }).toBuffer();
