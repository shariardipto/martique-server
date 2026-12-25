/** The shops, buyers and categories of the demo shop. `npm run db:seed -- --clear` removes the people again. */

export const categoryList = [
  { slug: "website-templates", name: "Website Templates", hue: 195, object: "browser", description: "Ready-made sites you can make your own in an afternoon." },
  { slug: "ui-kits", name: "UI Kits", hue: 145, object: "tiles", description: "Components, tokens and screens that already work together." },
  { slug: "e-books", name: "E-books", hue: 95, object: "book", description: "Practical guides by people who do the work." },
  { slug: "graphics", name: "Graphics", hue: 50, object: "poster", description: "Patterns, posters and icons for screens and print." },
  { slug: "illustrations", name: "Illustrations", hue: 15, object: "frame", description: "Drawings with a point of view, ready for screens and print." },
  { slug: "source-code", name: "Source Code", hue: 300, object: "brackets", description: "Readable code you can drop into a project or learn from." },
  { slug: "presentations", name: "Presentations", hue: 255, object: "slides", description: "Slides and the tools to give a talk people remember." },
];

/** Sample shops that collect open work. They never pose as the people who made it. */
export const sellerList = [
  { name: "Tasnim Rahman", email: "seller@example.com", store: "Northlight Studio", verified: true, about: "Open-source websites and slides, picked by hand and tried on a phone first. The author and the licence are named on every page.", focus: "Website templates and slides" },
  { name: "Jonas Weber", email: "jonas@example.com", store: "Pebble & Co", verified: true, about: "Dashboards and interface kits with sensible defaults. You get the original open-source release and a plain list of what's inside.", focus: "UI kits" },
  { name: "Amara Okafor", email: "amara@example.com", store: "Inkwell Press", verified: false, about: "Open books for people who learn by doing. We only carry titles whose authors chose to share them, and we never change a word.", focus: "E-books" },
  { name: "Mei Lin", email: "mei@example.com", store: "Fernway", verified: true, about: "Public domain art and freely shared drawings in tidy packs. Every pack comes with a list of artists, years and sources.", focus: "Illustrations and graphics" },
  { name: "Rafiq Hasan", email: "rafiq@example.com", store: "Tidewater Code", verified: false, about: "Well-known open-source code and icons, exactly as their authors published them. If the licence isn't clear, it isn't on the shelf.", focus: "Source code and icons" },
];

export const buyerList = [
  ["Nadia Karim", "buyer@example.com"], ["Oliver Grant", "oliver@example.com"], ["Sadia Islam", "sadia@example.com"],
  ["Lucas Moreau", "lucas@example.com"], ["Priya Nair", "priya@example.com"], ["Tanvir Alam", "tanvir@example.com"],
  ["Hana Sato", "hana@example.com"], ["Farhan Kabir", "farhan@example.com"], ["Elena Petrova", "elena@example.com"],
  ["Imran Chowdhury", "imran@example.com"], ["Grace Mbeki", "grace@example.com"], ["Rumana Akter", "rumana@example.com"],
  ["Diego Alvarez", "diego@example.com"], ["Shafin Ahmed", "shafin@example.com"],
] as const;
