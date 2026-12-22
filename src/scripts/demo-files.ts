import { drawSvg, toPng, type ArtKind } from "./art.js";
import type { DemoProduct } from "./demo-data.js";
import { pdf, zip } from "./files.js";

const licence = "Martique standard licence\n\nUse this in as many of your own and your clients' projects as you like.\nYou may not resell or share the files on their own.\n";

const page = (p: DemoProduct) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${p.name}</title><link rel="stylesheet" href="styles.css">
</head>
<body>
<header><strong>${p.name}</strong><nav><a href="#work">Work</a><a href="#about">About</a><a href="#contact">Contact</a></nav></header>
<main>
<section class="intro"><h1>${p.short}</h1><a class="button" href="#contact">Get in touch</a></section>
<section id="work" class="cards"><article>First project</article><article>Second project</article><article>Third project</article></section>
<section id="about"><h2>About</h2><p>${p.about}</p></section>
</main>
<footer id="contact"><a href="mailto:hello@example.com">hello@example.com</a></footer>
</body>
</html>
`;
const styles = (hue: number) => `:root { --hue: ${hue}; --ink: oklch(0.24 0.05 var(--hue)); --paper: oklch(0.985 0.01 var(--hue)); --brand: oklch(0.5 0.16 var(--hue)); --soft: oklch(0.88 0.09 var(--hue)); }
* { box-sizing: border-box; }
body { margin: 0; font: 1.0625rem/1.6 system-ui, sans-serif; color: var(--ink); background: var(--paper); }
header, main, footer { width: min(70rem, 100% - 2.5rem); margin-inline: auto; }
header { display: flex; justify-content: space-between; padding-block: 1.5rem; }
nav { display: flex; gap: 1.25rem; } a { color: inherit; }
h1 { max-width: 16ch; font-size: clamp(2.25rem, 7vw, 5rem); line-height: 1.02; letter-spacing: -0.03em; }
.intro { padding-block: 4rem; }
.button { display: inline-block; padding: 0.8rem 1.4rem; border-radius: 0.6rem; color: white; background: var(--brand); text-decoration: none; }
.cards { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr)); }
.cards article { min-height: 16rem; padding: 1.25rem; border-radius: 1rem; background: var(--soft); }
#about { max-width: 38rem; padding-block: 4rem; } footer { padding-block: 2rem; }
`;

const code: Record<string, [string, string]> = {
  "Queue Runner": [
    "const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));\n\n/** Runs jobs with a limit. Results keep the order of the jobs. */\nexport async function run(jobs, { limit = 4, retries = 2, pause = 250 } = {}) {\n  const results = new Array(jobs.length);\n  let next = 0;\n  async function worker() {\n    while (next < jobs.length) {\n      const index = next++;\n      for (let attempt = 0; ; attempt++) {\n        try {\n          results[index] = { ok: true, value: await jobs[index]() };\n          break;\n        } catch (error) {\n          if (attempt === retries) {\n            results[index] = { ok: false, error };\n            break;\n          }\n          await wait(pause * 2 ** attempt);\n        }\n      }\n    }\n  }\n  await Promise.all(Array.from({ length: Math.min(limit, jobs.length) }, worker));\n  return results;\n}\n",
    'import { run } from "./index.js";\n\nconst results = await run(urls.map((url) => () => fetch(url)), { limit: 3 });',
  ],
  "Invoice Maths": [
    "/** Whole cents only. Shares the discount over the lines so they always match the total. */\nexport function invoice(lines, { discountPercent = 0, taxPercent = 0 } = {}) {\n  const amounts = lines.map((line) => line.cents * line.quantity);\n  const subtotal = amounts.reduce((sum, amount) => sum + amount, 0);\n  const discount = Math.round((subtotal * discountPercent) / 100);\n  let left = discount;\n  const result = amounts.map((amount, index) => {\n    const last = index === amounts.length - 1;\n    const share = last ? left : Math.min(left, Math.round((discount * amount) / (subtotal || 1)));\n    left -= share;\n    return { ...lines[index], amount: amount - share };\n  });\n  const tax = Math.round(((subtotal - discount) * taxPercent) / 100);\n  return { lines: result, subtotal, discount, tax, total: subtotal - discount + tax };\n}\n",
    'import { invoice } from "./index.js";\n\ninvoice([{ name: "Logo", cents: 45000, quantity: 1 }], { discountPercent: 10, taxPercent: 15 });',
  ],
  "Form Guard": [
    'export const required = (message = "Please fill this in") => (value) => (String(value ?? "").trim() ? null : message);\nexport const minLength = (length) => (value) =>\n  String(value ?? "").length >= length ? null : `Use at least ${length} characters`;\nexport const email = (message = "Enter a valid email address") => (value) =>\n  /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value ?? "") ? null : message;\n\n/** Returns { field: message } for every field that needs attention. */\nexport function check(values, rules) {\n  const errors = {};\n  for (const [field, list] of Object.entries(rules)) {\n    const message = list.map((rule) => rule(values[field], values)).find(Boolean);\n    if (message) errors[field] = message;\n  }\n  return errors;\n}\n',
    'import { check, email, minLength, required } from "./index.js";\n\ncheck(values, { email: [required(), email()], password: [minLength(8)] });',
  ],
  "Tiny Chart": [
    'export function sparkline(numbers, { width = 160, height = 40, color = "currentColor", stroke = 2 } = {}) {\n  if (numbers.length < 2) return "";\n  const low = Math.min(...numbers);\n  const range = Math.max(...numbers) - low || 1;\n  const points = numbers\n    .map((n, i) => {\n      const x = (i / (numbers.length - 1)) * (width - stroke) + stroke / 2;\n      const y = height - stroke / 2 - ((n - low) / range) * (height - stroke);\n      return `${x.toFixed(1)},${y.toFixed(1)}`;\n    })\n    .join(" ");\n  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><polyline points="${points}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linejoin="round" stroke-linecap="round"/></svg>`;\n}\n',
    'import { sparkline } from "./index.js";\n\ndocument.querySelector("#sales").innerHTML = sparkline([3, 5, 4, 8, 9]);',
  ],
  "Retry Fetch": [
    'const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));\n\n/** Only repeats requests that are safe to repeat. */\nexport async function retryFetch(url, { retries = 2, timeout = 8000, ...options } = {}) {\n  const safe = ["GET", "HEAD"].includes((options.method ?? "GET").toUpperCase());\n  for (let attempt = 0; ; attempt++) {\n    const last = !safe || attempt === retries;\n    try {\n      const response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeout) });\n      if (response.status < 500 || last) return response;\n    } catch (error) {\n      if (last) throw new Error(`Could not reach ${new URL(url).host}`, { cause: error });\n    }\n    await wait(300 * 2 ** attempt);\n  }\n}\n',
    'import { retryFetch } from "./index.js";\n\nconst response = await retryFetch("https://example.com/data.json");',
  ],
};

const books: Record<string, string[][]> = {
  "Pricing Your Craft": [
    ["Pricing Your Craft", "", "1. Start with your year, not your hour", "", "Write down what you need to live on for a year. Add tax, software,", "equipment and four weeks without work. That is your real target.", "", "Now count the days you can really sell. Most freelancers manage", "about 120 a year once admin, sales and rest are taken out.", "Divide one by the other. That is the least a day has to bring in."],
    ["2. Price the result", "", "Clients buy a result, not your afternoon. Ask what changes for them", "if the project works, and what it costs them if nothing changes.", "", "Offer three sizes: the smallest version that solves the problem,", "the version you recommend, and the one with everything.", "Most people choose the middle one."],
    ["3. Say it out loud", "", "Say the number, then stop talking.", "", "If the client says it is too much, change the work, not the price:", "\"For that budget I can do the first two parts.\"", "", "For existing clients, give two months' notice, say what stays the", "same, and tell them the new price in one sentence."],
  ],
  "The Small Shop Handbook": [
    ["The Small Shop Handbook", "", "1. Sell one thing first", "", "Pick the product people already ask you about. One good product page", "teaches you more than a full catalogue nobody visits.", "", "Write down who it is for and what they use today instead."],
    ["2. The product page", "", "Answer these in order: what is it, who is it for, what do I get,", "what does it cost, and what if it is not right for me.", "", "Use the words your customers use. Read their emails again."],
    ["3. Monday numbers", "", "Visitors, sales, and the page where most people leave.", "Three numbers are enough for the first year.", "", "Change one thing a week and write down what happened."],
  ],
  "Letters That Work": [
    ["Letters That Work", "", "1. Size", "", "Use fewer sizes, further apart. A heading should be clearly larger", "than the text, not slightly larger.", "", "Quick check: squint. Can you still see what comes first?"],
    ["2. Spacing and line length", "", "Aim for 45 to 75 characters on a line. Longer lines need more space", "between them. Large headings need less.", "", "Quick check: count the letters in one line of your body text."],
    ["3. Contrast", "", "Light grey text looks elegant to the person who wrote it.", "Dark text on a light background is easier for everyone else.", "", "Quick check: read it outside, on a phone, in the sun."],
  ],
};

const inside: Record<ArtKind, string> = {
  browser: "• index.html and styles.css, ready to open\n• One colour setting for the whole page\n• Responsive from small phones to wide screens\n• Read me and licence",
  tiles: "• components.svg, editable in Figma and other vector tools\n• tokens.css with every colour and radius\n• An HTML sample of the main components\n• Read me and licence",
  book: "• A three-page PDF you can read or print\n• No logins and no copy protection",
  poster: "• Two vector files (SVG)\n• Both designs as large PNG files, 2400 pixels wide\n• Licence for personal and client work",
  frame: "• Day and night versions as layered SVG files\n• Both scenes as large PNG files, 2400 pixels wide\n• Licence for personal and client work",
  brackets: "• index.js, a single file without dependencies\n• package.json, ready for modern Node.js and browsers\n• Read me with an example, plus the licence",
  slides: "• Three slide designs as SVG files you can place in any slide app\n• The same slides as PNG files\n• A one-page PDF outline and the licence",
};

export const describe = (p: DemoProduct, kind: ArtKind) => `${p.about}\n\nWhat's inside\n${inside[kind]}`;

/** Every demo product has a real download that matches its description. */
export async function buildFile(p: DemoProduct, kind: ArtKind, seed: number): Promise<{ type: string; body: Buffer }> {
  const svg = (view: 0 | 1 | 2) => drawSvg(kind, p.name, p.hue, seed, view);
  if (kind === "book") return { type: "pdf", body: pdf(books[p.name] ?? [[p.name, "", p.about]]) };
  if (kind === "browser") {
    return { type: "zip", body: zip({ "index.html": page(p), "styles.css": styles(p.hue), "README.md": `# ${p.name}\n\nOpen index.html in a browser. Change --hue in styles.css to recolour the page.\n`, "LICENSE.txt": licence }) };
  }
  if (kind === "brackets") {
    const [source, example] = code[p.name]!;
    const id = p.name.toLowerCase().replace(/ /g, "-");
    return { type: "zip", body: zip({ "index.js": source, "package.json": `${JSON.stringify({ name: id, version: "1.0.0", type: "module", exports: "./index.js" }, null, 2)}\n`, "README.md": `# ${p.name}\n\n${p.short}\n\n\`\`\`js\n${example}\n\`\`\`\n`, "LICENSE.txt": licence }) };
  }
  if (kind === "tiles") {
    return { type: "zip", body: zip({ "components.svg": svg(0), "components-dark.svg": svg(2), "tokens.css": styles(p.hue).split("\n")[0]!, "sample.html": page(p), "styles.css": styles(p.hue), "README.md": `# ${p.name}\n\nDrag components.svg into Figma to edit it. The colours are in tokens.css.\n`, "LICENSE.txt": licence }) };
  }
  const views = kind === "slides" ? ([0, 1, 2] as const) : ([1, 2] as const);
  const files: Record<string, Buffer | string> = { "LICENSE.txt": licence };
  for (const [index, view] of views.entries()) {
    files[`${kind === "slides" ? "slide" : "artwork"}-${index + 1}.svg`] = svg(view);
    files[`${kind === "slides" ? "slide" : "artwork"}-${index + 1}.png`] = await toPng(svg(view), kind === "slides" ? 1600 : 2400);
  }
  if (kind === "slides") files["outline.pdf"] = pdf([[p.name, "", "Slide 1: say what this is about in one sentence.", "Slide 2: show the number that matters and what it means.", "Slide 3: ask for the decision you need."]]);
  return { type: "zip", body: zip(files) };
}
