import type { ArtKind } from "./art.js";

/** Sample shop used for demos and grading. `npm run db:seed -- --clear` removes all of it again. */

export const categoryList = [
  { slug: "website-templates", name: "Website Templates", hue: 195, object: "browser", description: "Ready-made sites you can make your own in an afternoon." },
  { slug: "ui-kits", name: "UI Kits", hue: 145, object: "tiles", description: "Components, tokens and screens that already work together." },
  { slug: "e-books", name: "E-books", hue: 95, object: "book", description: "Short, practical guides by people who do the work." },
  { slug: "graphics", name: "Graphics", hue: 50, object: "poster", description: "Patterns, posters and icons as clean vector files." },
  { slug: "illustrations", name: "Illustrations", hue: 15, object: "frame", description: "Scenes with a point of view, ready for screens and print." },
  { slug: "source-code", name: "Source Code", hue: 300, object: "brackets", description: "Small, readable modules you can drop into a project." },
  { slug: "presentations", name: "Presentations", hue: 255, object: "slides", description: "Slides that make the numbers easy to follow." },
] satisfies { slug: string; name: string; hue: number; object: ArtKind; description: string }[];

export const sellerList = [
  { name: "Tasnim Rahman", email: "seller@example.com", store: "Northlight Studio", verified: true, featured: true, about: "Two designers in Dhaka making fast, quiet websites for small teams. We ship an update whenever a customer finds something we missed.", focus: "Website templates and slides" },
  { name: "Jonas Weber", email: "jonas@example.com", store: "Pebble & Co", verified: true, featured: true, about: "Interface kits with sensible defaults. Every component starts life in a real client project before it reaches the shop.", focus: "UI kits" },
  { name: "Amara Okafor", email: "amara@example.com", store: "Inkwell Press", verified: false, featured: true, about: "Short books about running a creative business. No filler chapters, and nothing you can't use the same week.", focus: "E-books and presentations" },
  { name: "Mei Lin", email: "mei@example.com", store: "Fernway", verified: true, featured: true, about: "Illustration and pattern work drawn from long walks. All files are vector, layered and named so you can find things.", focus: "Illustrations and graphics" },
  { name: "Rafiq Hasan", email: "rafiq@example.com", store: "Tidewater Code", verified: false, featured: false, about: "Tiny libraries without dependencies. If you can't read the whole thing over one coffee, it doesn't get published.", focus: "Source code" },
];

export const buyerList = [
  ["Nadia Karim", "buyer@example.com"], ["Oliver Grant", "oliver@example.com"], ["Sadia Islam", "sadia@example.com"],
  ["Lucas Moreau", "lucas@example.com"], ["Priya Nair", "priya@example.com"], ["Tanvir Alam", "tanvir@example.com"],
  ["Hana Sato", "hana@example.com"], ["Farhan Kabir", "farhan@example.com"], ["Elena Petrova", "elena@example.com"],
  ["Imran Chowdhury", "imran@example.com"], ["Grace Mbeki", "grace@example.com"], ["Rumana Akter", "rumana@example.com"],
  ["Diego Alvarez", "diego@example.com"], ["Shafin Ahmed", "shafin@example.com"],
] as const;

export interface DemoProduct {
  name: string;
  category: number;
  seller: number;
  hue: number;
  price: number;
  sale?: number;
  short: string;
  about: string;
  tags: string[];
  software: string[];
  status?: "pending" | "rejected";
  reason?: string;
  update?: string;
}

const html = ["HTML", "CSS"];
const vector = ["Figma", "Illustrator", "Inkscape"];
const js = ["Node.js", "JavaScript"];

export const productList: DemoProduct[] = [
  { name: "Harbor Studio Site", category: 0, seller: 0, hue: 195, price: 3900, sale: 2900, short: "A calm one-page site for studios that want the work to do the talking.", about: "Harbor opens with one confident headline and gets out of the way. The layout holds up with three projects or thirty, and every colour comes from a single variable, so matching it to your brand takes a minute.", tags: ["portfolio", "studio", "one page", "responsive"], software: html, update: "Tidied the phone layout and added a print stylesheet." },
  { name: "Olive Table Restaurant Site", category: 0, seller: 0, hue: 128, price: 3400, short: "Menu, opening hours and a booking button, exactly where hungry people look.", about: "Most people visit a restaurant site on a phone, standing on a pavement. Olive Table puts the hours, address and menu within one thumb's reach and keeps the photographs for when there's time to enjoy them.", tags: ["restaurant", "menu", "booking", "responsive"], software: html },
  { name: "Cinder Portfolio", category: 0, seller: 0, hue: 28, price: 2900, short: "A bold portfolio for people with a small number of very good projects.", about: "Cinder gives each project a full screen and a short story. It was built for designers and photographers who would rather show five things properly than fifty things quickly.", tags: ["portfolio", "photography", "bold", "responsive"], software: html },
  { name: "Launchpad Landing Page", category: 0, seller: 0, hue: 265, price: 4500, sale: 3600, short: "A product landing page that explains what you do before anyone has to scroll.", about: "The order of the sections is the point here: promise, proof, price, questions. Swap in your own words and you have a page that answers what visitors really want to know.", tags: ["landing page", "startup", "saas", "conversion"], software: html, update: "New pricing section with a yearly switch." },
  { name: "Pebble UI Kit", category: 1, seller: 1, hue: 145, price: 5900, sale: 4400, short: "Rounded, friendly components with states for everything, including the errors.", about: "Pebble covers the parts people forget: empty lists, long names, failed uploads. Tokens drive the whole kit, so a new colour or corner radius spreads everywhere at once.", tags: ["components", "design system", "tokens", "forms"], software: ["Figma", "HTML", "CSS"], update: "Added date fields and focus states for keyboard users." },
  { name: "Nightshift Dashboard Kit", category: 1, seller: 1, hue: 285, price: 6400, short: "Dark dashboard screens that stay readable at two in the morning.", about: "Built with a support team that works nights. Contrast was checked on real monitors in dark rooms, charts use shapes as well as colour, and the densest table still has room to breathe.", tags: ["dashboard", "dark mode", "charts", "admin"], software: ["Figma", "HTML", "CSS"] },
  { name: "Ledger Finance UI", category: 1, seller: 1, hue: 170, price: 5200, short: "Balances, transfers and statements for money apps people can trust.", about: "Numbers line up, negative amounts are obvious, and confirmations say exactly what will happen. Ledger is a starting point for wallets, invoicing tools and small banks.", tags: ["finance", "banking", "mobile", "components"], software: ["Figma", "HTML", "CSS"] },
  { name: "Bloom Mobile Kit", category: 1, seller: 1, hue: 350, price: 4800, sale: 3900, short: "Warm mobile screens for wellness, food and lifestyle apps.", about: "Bloom is generous with space and careful with thumbs. Every tap target is large enough for a moving bus, and the onboarding flow can be cut down to a single screen.", tags: ["mobile", "wellness", "onboarding", "ios"], software: ["Figma", "HTML", "CSS"] },
  { name: "Pricing Your Craft", category: 2, seller: 2, hue: 95, price: 1900, sale: 1400, short: "How to put a number on creative work without apologising for it.", about: "A short guide to working out what you need to earn, turning that into a price, and saying it out loud. Written for freelancers who are booked solid and still worried about rent.", tags: ["freelance", "pricing", "business", "guide"], software: ["Any PDF reader"], update: "New page on raising prices for existing clients." },
  { name: "The Small Shop Handbook", category: 2, seller: 2, hue: 220, price: 2200, short: "A first-year guide to selling online with a team of one.", about: "What to sell first, what to write on the page, and which numbers deserve your attention on a Monday. Everything else can wait until you have customers.", tags: ["ecommerce", "small business", "guide", "marketing"], software: ["Any PDF reader"] },
  { name: "Letters That Work", category: 2, seller: 2, hue: 5, price: 1600, short: "Typography basics for people who have to lay out a page by Friday.", about: "Size, spacing, line length and contrast, in the order you'll need them. Each idea fits on one page and comes with a quick check you can do on your own work.", tags: ["typography", "design basics", "layout", "guide"], software: ["Any PDF reader"] },
  { name: "Quarter Turn Patterns", category: 3, seller: 3, hue: 50, price: 1800, short: "Geometric tiles that repeat in every direction without a visible seam.", about: "One quarter circle, turned four ways, makes all of these patterns. Use them on packaging, slides, fabric or as a background that people actually notice.", tags: ["pattern", "geometric", "seamless", "vector"], software: vector },
  { name: "Tile Works Shapes", category: 3, seller: 3, hue: 175, price: 2100, sale: 1500, short: "A shape set with a mid-century accent, ready to recolour.", about: "Two finished compositions and the grid they came from. Pull single tiles out for icons and bullets, or fill a whole wall with them.", tags: ["shapes", "mid-century", "grid", "vector"], software: vector },
  { name: "Signal Poster Pack", category: 3, seller: 3, hue: 32, price: 2400, short: "Loud poster layouts for events that need to be seen across a street.", about: "Large shapes, two or three colours and one clear place for the details. The proportions work from a phone screen up to a printed A2 sheet.", tags: ["poster", "event", "print", "bold"], software: vector },
  { name: "Market Stall Patterns", category: 3, seller: 3, hue: 110, price: 1500, short: "Fresh green patterns inspired by crates, awnings and paper bags.", about: "Drawn after a slow morning at a vegetable market. A good fit for food brands, menus and wrapping paper that shouldn't look like everybody else's.", tags: ["pattern", "food", "packaging", "vector"], software: vector },
  { name: "Paper Mountains", category: 4, seller: 3, hue: 15, price: 2600, sale: 1900, short: "A layered mountain scene at the last warm minute of the day.", about: "Every ridge is its own layer, so it can drift slowly behind a headline or sit still on a book cover. Comes in a light version and a night version.", tags: ["landscape", "mountains", "layered", "background"], software: vector, update: "Added a night version of the scene." },
  { name: "Night Harbor Scenes", category: 4, seller: 3, hue: 250, price: 2800, short: "Deep blue shoreline scenes for quiet covers and late-night pages.", about: "Made for the kind of page where the picture should whisper. The darkest areas leave plenty of room for white text on top.", tags: ["night", "sea", "cover", "background"], software: vector },
  { name: "Monsoon Fields", category: 4, seller: 3, hue: 160, price: 2500, short: "Rolling green hills after rain, in clean vector layers.", about: "The colours were picked in Sylhet, in July, under an umbrella. Works well for travel, tea, farming and anything that grows.", tags: ["landscape", "nature", "green", "travel"], software: vector },
  { name: "Queue Runner", category: 5, seller: 4, hue: 300, price: 3200, sale: 2400, short: "Runs many async jobs with a limit, retries and clear results.", about: "Give it a list of jobs and how many may run at once. Failed jobs are retried with a growing pause, and you get back what worked and what didn't. No dependencies.", tags: ["async", "queue", "retry", "node"], software: js, update: "Results now keep the order of the jobs you passed in." },
  { name: "Invoice Maths", category: 5, seller: 4, hue: 205, price: 2700, short: "Line items, discounts and tax that add up to the last cent.", about: "Money in floating point goes wrong quietly. This module keeps whole cents from start to finish and spreads rounding fairly, so the lines always match the total.", tags: ["invoice", "money", "tax", "node"], software: js },
  { name: "Form Guard", category: 5, seller: 4, hue: 325, price: 2300, short: "Small validation rules with messages people can understand.", about: "Describe a form once and get readable errors for each field. It's one short file you can change, rather than another package to keep up to date.", tags: ["forms", "validation", "browser", "javascript"], software: js },
  { name: "Tiny Chart", category: 5, seller: 4, hue: 80, price: 1900, short: "Turns a list of numbers into a crisp SVG sparkline.", about: "For the moments when a chart library would weigh more than the page. Pass numbers, get an SVG string, and use it on the server, in an email or in the browser.", tags: ["chart", "svg", "sparkline", "javascript"], software: js },
  { name: "Quiet Pitch Deck", category: 6, seller: 2, hue: 255, price: 2900, sale: 2200, short: "Slides for founders who would rather explain than perform.", about: "One idea per slide and a clear place for the number that matters. The outline tells you what each slide has to prove before you move to the next one.", tags: ["pitch", "startup", "investors", "slides"], software: ["PowerPoint", "Keynote", "Google Slides"] },
  { name: "Board Report Slides", category: 6, seller: 2, hue: 120, price: 2600, short: "Quarterly reporting slides that fit in the time you're given.", about: "Results first, reasons second, decisions last. Charts have room for a sentence saying what they mean, because that's the part people remember.", tags: ["report", "charts", "business", "slides"], software: ["PowerPoint", "Keynote", "Google Slides"] },
  { name: "Workshop Starter Slides", category: 6, seller: 0, hue: 42, price: 1700, short: "Everything on screen for a two-hour workshop, from hello to homework.", about: "Timings, instructions and break slides that can be read from the back of the room. Replace the questions with yours and you're ready to run it.", tags: ["workshop", "teaching", "facilitation", "slides"], software: ["PowerPoint", "Keynote", "Google Slides"] },
  { name: "Atlas Travel Site", category: 0, seller: 0, hue: 235, price: 3800, short: "Itineraries, maps and honest packing lists for small tour companies.", about: "Atlas treats each trip like a story with a start, a middle and a price. Dates and what's included are always visible, so people can decide without sending an email first.", tags: ["travel", "tours", "booking", "responsive"], software: html, status: "pending" },
  { name: "Retry Fetch", category: 5, seller: 4, hue: 270, price: 1500, short: "A polite wrapper for fetch that knows when to stop trying.", about: "Adds a timeout, a few retries and a readable error to the fetch you already use. It never repeats a request that could charge somebody twice.", tags: ["fetch", "network", "retry", "javascript"], software: js, status: "pending" },
  { name: "Everything Icon Bundle", category: 3, seller: 3, hue: 65, price: 900, short: "A very large collection of icons for many different purposes.", about: "This bundle collects a wide range of icons in different styles. It can be used for websites, apps, presentations and print, and covers most everyday subjects.", tags: ["icons", "bundle"], software: vector, status: "rejected", reason: "The download only contains two patterns, but the page promises a large icon collection. Please upload the full set or describe what's really included." },
];

/** What buyers say, by category, with the stars they gave. */
export const reviewList: [number, string][][] = [
  [[5, "Had it live on my own domain the same evening. The single colour variable is a lovely touch."], [5, "Clean markup, sensible class names, nothing to fight with."], [4, "Looks great on phones. I wanted one more section layout, but it was easy to add."], [5, "My client thought I'd spent a week on it."], [4, "Good structure and quick to load. Bring your own photos."], [3, "Nice design, although I had to change the spacing for long titles."]],
  [[5, "The error and empty states saved me at least two days."], [5, "Finally a kit where the tokens are actually used everywhere."], [4, "Very consistent. I'd love a few more chart types."], [5, "Handed it to a developer without a single follow-up question."], [4, "Readable, tidy and easy to recolour."]],
  [[5, "I raised my price the next day and the client said yes."], [4, "Short and useful. I finished it on one train ride."], [5, "Says in a few pages what other books need two hundred for."], [4, "Practical advice, no fluff. A few more examples would be welcome."]],
  [[5, "The seams are really invisible, even at poster size."], [4, "Used two of these for packaging. Printed beautifully."], [5, "Easy to recolour because the layers have proper names."], [4, "Bold without being noisy. Exactly what our event needed."]],
  [[5, "The separate layers made a parallax header very easy."], [5, "Gorgeous colours. It's now the cover of our yearly report."], [4, "Lovely mood and clean vectors."], [5, "Looks even better at full size."]],
  [[5, "Read the whole source in ten minutes and trusted it straight away."], [4, "Does one thing well. Dropped it into production without trouble."], [5, "Replaced a much bigger dependency with this."], [4, "Clear code and a helpful README."], [2, "Works as described, but I needed TypeScript types and had to write them myself."]],
  [[5, "The outline alone was worth it. Our story finally makes sense."], [4, "Easy to read from the back of the room."], [5, "Our board meeting ended early for the first time."], [4, "Simple, confident slides."]],
];
