/**
 * Real, openly licensed work to fill the demo shop with. Every download is the original
 * file from its source, and every description names the author, the licence and the source.
 */

/** Where the download comes from. Artworks and drawings are packed into one ZIP with a list of sources. */
export type Source =
  | { kind: "zip"; url: string }
  | { kind: "epub"; url: string }
  | { kind: "artworks"; works: Artwork[] }
  | { kind: "drawings"; from: string; names: string[] };

/** Title, artist, year, and the number the Cleveland Museum of Art keeps it under. */
export type Artwork = [title: string, artist: string, year: string, number: string];

export interface DemoProduct {
  key: string;
  name: string;
  category: number;
  seller: number;
  hue: number;
  price: number;
  sale?: number;
  short: string;
  about: string;
  inside: string[];
  credit: { by: string; licence: string; url: string };
  source: Source;
  demoUrl?: string;
  version?: string;
  tags: string[];
  software: string[];
  status?: "pending" | "rejected";
  reason?: string;
  /** What the sample buyers say, with the stars they gave. */
  reviews?: [stars: number, comment: string][];
}

const github = (repo: string, version: string) => ({ kind: "zip" as const, url: `https://codeload.github.com/${repo}/zip/refs/tags/${version}` });
const book = (repo: string, commit: string, file: string) => ({
  kind: "epub" as const,
  url: `https://raw.githubusercontent.com/bobbyiliev/${repo}/${commit}/ebook/en/export/${file}.epub`,
});
const mit = (by: string, url: string) => ({ by, licence: "MIT licence", url });
const museum = { by: "Photographed and shared by the Cleveland Museum of Art", licence: "CC0 (public domain)", url: "https://www.clevelandart.org/open-access" };

const bootstrap = ["Bootstrap 5", "HTML", "Sass"];
const ereader = ["Any EPUB reader"];
const pictures = ["Photoshop", "Affinity", "Canva"];
const web = ["Any browser", "JavaScript"];

export const productList: DemoProduct[] = [
  // Website templates
  {
    key: "agency", name: "Agency Bootstrap Theme", category: 0, seller: 0, hue: 46, price: 3400, sale: 2600, version: "7.0.12",
    short: "A one-page studio site with services, portfolio, timeline and team.",
    about: "Agency puts everything a small studio needs on one long page: what you do, what you've made, who you are and how to reach you. Portfolio pieces open in a window on top of the page, so visitors never lose their place.",
    inside: ["The finished site in the dist folder, ready to open", "Pug and Sass sources for your own changes", "Built on Bootstrap 5.2", "The original licence file"],
    credit: mit("Start Bootstrap", "https://github.com/StartBootstrap/startbootstrap-agency"), source: github("StartBootstrap/startbootstrap-agency", "v7.0.12"),
    demoUrl: "https://startbootstrap.github.io/startbootstrap-agency/",
    tags: ["one page", "studio", "bootstrap", "portfolio", "responsive"], software: bootstrap,
    reviews: [[5, "Swapped in our own photos and texts and had it online the same evening."], [4, "Good structure and easy to follow. I replaced the sample pictures first."], [5, "The timeline section is perfect for telling how our studio started."]],
  },
  {
    key: "freelancer", name: "Freelancer Portfolio Theme", category: 0, seller: 0, hue: 168, price: 2400, version: "7.0.7",
    short: "A flat, friendly one-page portfolio for people who work for themselves.",
    about: "Big colour, a round portrait and a grid of projects. Freelancer is made for one person with a handful of good things to show, and it stays readable on the smallest phone.",
    inside: ["The finished site in the dist folder, ready to open", "Portfolio grid with a pop-up for each project", "Pug and Sass sources, built on Bootstrap 5.2", "The original licence file"],
    credit: mit("Start Bootstrap", "https://github.com/StartBootstrap/startbootstrap-freelancer"), source: github("StartBootstrap/startbootstrap-freelancer", "v7.0.7"),
    demoUrl: "https://startbootstrap.github.io/startbootstrap-freelancer/",
    tags: ["portfolio", "freelance", "bootstrap", "flat", "one page"], software: bootstrap,
    reviews: [[5, "Changed one colour and the whole page felt like mine."], [4, "Simple and cheerful. The contact form still needs a service behind it."]],
  },
  {
    key: "cleanblog", name: "Clean Blog Theme", category: 0, seller: 0, hue: 205, price: 2200, version: "6.0.9",
    short: "Four quiet pages for writers: home, post, about and contact.",
    about: "A wide photo, a strong headline and then nothing but text. Clean Blog keeps the lines short and the type large, which is most of what a good reading page needs.",
    inside: ["Home, post, about and contact pages in the dist folder", "Pug and Sass sources, built on Bootstrap 5.2", "The original licence file"],
    credit: mit("Start Bootstrap", "https://github.com/StartBootstrap/startbootstrap-clean-blog"), source: github("StartBootstrap/startbootstrap-clean-blog", "v6.0.9"),
    demoUrl: "https://startbootstrap.github.io/startbootstrap-clean-blog/",
    tags: ["blog", "writing", "bootstrap", "minimal", "responsive"], software: bootstrap,
    reviews: [[5, "Finally a blog layout that lets the words do the work."], [4, "Lovely reading size on my phone. I'd have liked a list of categories too."]],
  },
  {
    key: "astropaper", name: "AstroPaper Blog Theme", category: 0, seller: 0, hue: 18, price: 2900, version: "7.2.1",
    short: "A fast Astro blog with search, dark mode and posts written in Markdown.",
    about: "Write a post as a Markdown file and AstroPaper does the rest: tags, an archive, an RSS feed, search and a picture for social media. It's light, works with a keyboard and switches between light and dark by itself.",
    inside: ["The complete Astro 7 project with TypeScript and Tailwind CSS", "Static search, drafts, pages of posts, sitemap and RSS", "Guides for settings and writing, as sample posts", "The original licence file"],
    credit: mit("Sat Naing", "https://github.com/satnaing/astro-paper"), source: github("satnaing/astro-paper", "v7.2.1"),
    demoUrl: "https://astro-paper.pages.dev/",
    tags: ["astro", "blog", "markdown", "dark mode", "tailwind"], software: ["Astro", "Tailwind CSS", "Node.js"],
    reviews: [[5, "Moved my old blog over in one weekend. Search worked straight away."], [5, "The dark version is as carefully made as the light one."], [4, "Very quick to load. You should be comfortable with a terminal."]],
  },
  {
    key: "grayscale", name: "Grayscale Landing Page", category: 0, seller: 0, hue: 178, price: 2100, version: "7.0.6",
    short: "A moody one-page site with full-width photos and a sign-up form.",
    about: "Black, white and one green accent. Grayscale opens with a single large picture and leads down through your projects to a sign-up form.",
    inside: ["The finished site in the dist folder, ready to open", "Pug and Sass sources, built on Bootstrap 5.2", "The original licence file"],
    credit: mit("Start Bootstrap", "https://github.com/StartBootstrap/startbootstrap-grayscale"), source: github("StartBootstrap/startbootstrap-grayscale", "v7.0.6"),
    demoUrl: "https://startbootstrap.github.io/startbootstrap-grayscale/",
    tags: ["landing page", "dark", "bootstrap", "one page"], software: bootstrap, status: "pending",
  },

  // UI kits
  {
    key: "sbadmin2", name: "SB Admin 2 Dashboard", category: 1, seller: 1, hue: 226, price: 3900, sale: 2900, version: "4.1.4",
    short: "An admin theme with charts, tables, cards and login pages.",
    about: "A dashboard you can take apart. Cards, charts and tables sit in a plain grid, the menu folds away, and the small helper classes for borders, colours and movement have pages of their own.",
    inside: ["Dashboard, charts, tables, cards, buttons and helper pages", "Login, register, forgot password and 404 pages", "Built on Bootstrap 4.6 with Chart.js and Font Awesome included", "Sass sources and the original licence file"],
    credit: mit("Start Bootstrap", "https://github.com/StartBootstrap/startbootstrap-sb-admin-2"), source: github("StartBootstrap/startbootstrap-sb-admin-2", "v4.1.4"),
    demoUrl: "https://startbootstrap.github.io/startbootstrap-sb-admin-2/",
    tags: ["admin", "dashboard", "bootstrap", "charts", "tables"], software: ["Bootstrap 4", "HTML", "Sass"],
    reviews: [[5, "Our internal tool looked finished before the first line of real code."], [4, "Everything is where you expect it. We still use Bootstrap 4, so it fits well."], [5, "The folding menu alone saved me a day."]],
  },
  {
    key: "adminlte", name: "AdminLTE 4 Dashboard", category: 1, seller: 1, hue: 212, price: 5900, sale: 4400, version: "4.10.5",
    short: "A large admin kit: dashboards, mailbox, kanban board, calendar and more.",
    about: "If your project needs a page, AdminLTE probably has a start for it. There are several dashboards, a mailbox, a kanban board, a calendar, invoices, a file manager and a long list of widgets, all in a light and a dark version.",
    inside: ["More than 100 ready pages, documentation included", "Compiled CSS and JavaScript in the dist folder", "Sass, TypeScript and Astro sources, built on Bootstrap 5.3", "The original licence file"],
    credit: mit("ColorlibHQ", "https://github.com/ColorlibHQ/AdminLTE"), source: github("ColorlibHQ/AdminLTE", "v4.10.5"),
    demoUrl: "https://adminlte.io/themes/v4/",
    tags: ["admin", "dashboard", "dark mode", "kanban", "bootstrap"], software: ["Bootstrap 5", "HTML", "TypeScript"],
    reviews: [[5, "Hard to find a page that isn't already in here."], [5, "We use the kanban and mailbox pages almost unchanged."], [4, "It's a lot. Take an hour to look around before you start."], [5, "Dark mode works on every page we tried."]],
  },
  {
    key: "windmill", name: "Windmill Dashboard Kit", category: 1, seller: 1, hue: 262, price: 3200, version: "1.0.2",
    short: "Accessible dashboard pages in Tailwind CSS, in light and dark.",
    about: "Windmill was built for keyboards and screen readers from the first day. The windows keep the focus where it belongs, the text has enough contrast in both themes, and the purple is easy to swap for your own colour.",
    inside: ["Dashboard, forms, cards, charts, buttons, windows and tables", "Login, sign-up, forgot password, 404 and blank pages", "Everything ready in the public folder, styled with Tailwind CSS 1.4", "The original licence file"],
    credit: mit("Estevan Maito", "https://github.com/estevanmaito/windmill-dashboard"), source: github("estevanmaito/windmill-dashboard", "1.0.2"),
    demoUrl: "https://windmill-dashboard.vercel.app/",
    tags: ["dashboard", "tailwind", "accessible", "dark mode", "admin"], software: ["Tailwind CSS", "HTML"],
    reviews: [[5, "The first kit I've bought where the Tab key works everywhere."], [4, "Clean and light. It uses an older Tailwind, so plan a little time for that."]],
  },
  {
    key: "pico", name: "Pico CSS", category: 1, seller: 1, hue: 200, price: 1900, version: "2.1.1",
    short: "Plain HTML that already looks good, with hardly any class names.",
    about: "Link one stylesheet, write normal HTML, and buttons, forms and tables come out tidy. Pico is a good first layer for small tools, prototypes and pages that shouldn't need a design meeting.",
    inside: ["Ready stylesheets in 20 colour themes", "A version without any classes at all", "Light and dark mode that follow the visitor's device", "Sass sources and the original licence file"],
    credit: mit("Pico", "https://github.com/picocss/pico"), source: github("picocss/pico", "v2.1.1"),
    demoUrl: "https://picocss.com/examples",
    tags: ["css", "minimal", "semantic", "forms", "dark mode"], software: ["HTML", "CSS", "Sass"],
    reviews: [[5, "I deleted most of my own CSS after this."], [5, "Perfect for the small tools I build for myself."], [4, "Great defaults. For a very custom look you'll still write some CSS."]],
  },

  // E-books
  {
    key: "gobook", name: "Learn Go with Tests", category: 2, seller: 2, hue: 192, price: 2400, sale: 1800, version: "17.0.0",
    short: "Learn the Go language by writing a small test first, every time.",
    about: "Chapter by chapter you write a test, watch it fail and make it pass. That way you pick up Go and a good working habit together, from “Hello, World” through concurrency to a small web application.",
    inside: ["The complete book as an EPUB file", "Go basics: arrays, structs, maps, mocking, concurrency and generics", "A second part that builds an application step by step", "Runnable code for the chapters is linked from the book"],
    credit: mit("Chris James", "https://github.com/quii/learn-go-with-tests"),
    source: { kind: "epub", url: "https://github.com/quii/learn-go-with-tests/releases/download/17.0.0/learn-go-with-tests.epub" },
    demoUrl: "https://quii.gitbook.io/learn-go-with-tests",
    tags: ["go", "testing", "tdd", "programming", "beginner"], software: ereader,
    reviews: [[5, "I'd tried Go twice before. This is the first time it stayed in my head."], [5, "Small steps, and you always know why you're taking them."], [4, "Type everything yourself instead of just reading. It makes a big difference."]],
  },
  {
    key: "bash", name: "Introduction to Bash Scripting", category: 2, seller: 2, hue: 136, price: 1600, version: "0.27.0",
    short: "From your first script to jobs, tests and a real backup script.",
    about: "Start with variables, loops and functions, then move on to safer scripts, text processing and automation. The last chapters put it all together in a backup script you can really use.",
    inside: ["The complete English edition as an EPUB file", "Part one: the basics, from “Hello World” to your own commands", "Part two: patterns, grep, sed and awk, JSON, signals and testing", "A backup script as the final project"],
    credit: mit("Bobby Iliev", "https://github.com/bobbyiliev/introduction-to-bash-scripting"), source: book("introduction-to-bash-scripting", "4c2bce520df8faae8bc8ad07fd61f3203d22cc7b", "introduction-to-bash-scripting"),
    tags: ["bash", "linux", "terminal", "automation", "beginner"], software: ereader,
    reviews: [[5, "I wrote my first useful script on the same day."], [4, "Clear examples you can copy and change. The second part takes more time."]],
  },
  {
    key: "sql", name: "Introduction to SQL", category: 2, seller: 2, hue: 214, price: 1700, sale: 1200, version: "0.57.0",
    short: "Query, join and protect your data, with examples for PostgreSQL.",
    about: "Short chapters that build on one small database. You begin with SELECT and WHERE and finish with window functions, transactions, permissions and backups.",
    inside: ["The complete English edition as an EPUB file", "Tables, queries, joins, subqueries and views", "Indexes, transactions, users and SQL injection", "Examples written for PostgreSQL"],
    credit: mit("Bobby Iliev", "https://github.com/bobbyiliev/introduction-to-sql"), source: book("introduction-to-sql", "cb5abee42f7264e4b252452bb8a56b3145b2b6ac", "introduction-to-sql"),
    tags: ["sql", "database", "postgresql", "beginner", "data"], software: ereader,
    reviews: [[5, "Joins finally make sense to me."], [4, "Short chapters, so I read one a day with my coffee."], [5, "The chapter on SQL injection should be required reading."]],
  },
  {
    key: "linux", name: "101 Linux Commands", category: 2, seller: 2, hue: 38, price: 1500, version: "0.139.0",
    short: "A pocket reference: one command per chapter, each with examples.",
    about: "Look up a command, see what it does, copy the example. Every chapter follows the same order, so you find the option you need in seconds.",
    inside: ["The complete English edition as an EPUB file", "More than 150 short chapters, from cat to networking", "Syntax, common options and examples for each command"],
    credit: mit("Bobby Iliev and the Hacktoberfest community", "https://github.com/bobbyiliev/101-linux-commands-ebook"), source: book("101-linux-commands-ebook", "a450d58de7ecaff74b76d21dab601c7590183b0b", "101-linux-commands"),
    tags: ["linux", "terminal", "reference", "commands", "server"], software: ereader,
    reviews: [[5, "Lives on my e-reader next to the keyboard."], [4, "More of a reference than a book to read from start to finish, and good at it."]],
  },
  {
    key: "git", name: "Introduction to Git and GitHub", category: 2, seller: 2, hue: 14, price: 1600, version: "0.31.0",
    short: "Commits, branches, pull requests, and how to undo things calmly.",
    about: "Git is easier when somebody explains the order of things. This book goes from the first commit to branches, pull requests and rebasing, and keeps a whole chapter for undoing mistakes.",
    inside: ["The complete English edition as an EPUB file", "Everyday Git: status, add, commit, diff, log, push and pull", "Working together: branches, merges, forks and pull requests", "A cheat sheet at the end"],
    credit: mit("Bobby Iliev", "https://github.com/bobbyiliev/introduction-to-git-and-github-ebook"), source: book("introduction-to-git-and-github-ebook", "efc51cde6ee6810ecad5c1a8e9f008f4272a6e92", "introduction-to-git-and-github"),
    tags: ["git", "github", "version control", "teamwork", "beginner"], software: ereader,
    reviews: [[5, "I gave this to our new intern and got very few questions."], [4, "The chapter on undoing changes paid for the book."]],
  },
  {
    key: "docker", name: "Introduction to Docker", category: 2, seller: 2, hue: 198, price: 1700, version: "0.16.0",
    short: "Containers explained from the first run to Compose and CI/CD.",
    about: "What a container is, how to build a good image, and how several of them work together. Every step can be tried on your own computer.",
    inside: ["The complete English edition as an EPUB file", "Images, networking, storage and Docker Compose", "Security, troubleshooting and CI/CD"],
    credit: mit("Bobby Iliev", "https://github.com/bobbyiliev/introduction-to-docker-ebook"), source: book("introduction-to-docker-ebook", "87b5da380a0409c5c959de061795d7afe96cbb06", "introduction-to-docker"),
    tags: ["docker", "containers", "devops", "beginner"], software: ereader, status: "pending",
  },

  // Graphics
  {
    key: "morris", name: "William Morris Patterns", category: 3, seller: 3, hue: 214, price: 2400, sale: 1800,
    short: "Six woven and printed fabrics, photographed close enough to see the threads.",
    about: "Birds stealing strawberries, honeysuckle, wild flowers and dragons. William Morris drew these for curtains and walls, and they still look good behind a menu, on a book cover or as wrapping paper.",
    inside: ["Six JPG files, each 3,400 pixels on the long side", "Strawberry Thief, Kennet, Violet and Columbine, Snakeshead, Peacock and Dragon, Honeysuckle", "A list with title, year and museum page for each piece"],
    credit: museum, source: { kind: "artworks", works: [
      ["Strawberry Thief", "William Morris", "c. 1936", "1937.696"], ["Kennet", "William Morris", "c. 1920", "1937.698"], ["Violet and Columbine", "William Morris", "1883", "1934.329"],
      ["Snakeshead", "William Morris", "early 20th century", "1937.695"], ["Peacock and Dragon", "William Morris", "1878", "1953.330"], ["Honeysuckle", "William Morris", "early 20th century", "1937.697"],
    ] },
    tags: ["pattern", "floral", "vintage", "textile", "public domain"], software: pictures,
    reviews: [[5, "Printed Strawberry Thief on wrapping paper and everybody asked about it."], [5, "You can zoom in until you see the weave."], [4, "Beautiful photos of real fabric, so the edges need trimming for a repeat."]],
  },
  {
    key: "edo", name: "Views of Edo Prints", category: 3, seller: 3, hue: 204, price: 2200,
    short: "Six tall woodblock prints by Hiroshige: rain, snow, fireworks and the sea.",
    about: "People running across a bridge in sudden rain, fireworks over the river, a snowy drum bridge. Hiroshige's tall format fits phone screens and posters as if it had been planned that way.",
    inside: ["Six JPG files, each 3,400 pixels high", "Five views of Edo and The Whirlpools of Awa", "A list with title, year and museum page for each print"],
    credit: museum, source: { kind: "artworks", works: [
      ["Sudden Shower over Shin-Ohashi Bridge and Atake", "Utagawa Hiroshige", "1857", "1921.318"], ["Fireworks at Ryogoku", "Utagawa Hiroshige", "1858", "1940.986"], ["The Moon-Viewing Promontory", "Utagawa Hiroshige", "1857", "1985.320"],
      ["Meguro Drum Bridge and Sunset Hill", "Utagawa Hiroshige", "1857", "1924.971"], ["Tsukudajima from Eitai Bridge", "Utagawa Hiroshige", "1858", "1992.73"], ["The Whirlpools of Awa", "Utagawa Hiroshige", "1857", "1930.183.a"],
    ] },
    tags: ["japan", "woodblock", "poster", "vintage", "public domain"], software: pictures,
    reviews: [[5, "The rain print hangs in our hallway now, printed at A2."], [4, "Rich colours and tidy file names. I'd happily buy a second set."]],
  },
  {
    key: "affiches", name: "Paris Posters of the 1890s", category: 3, seller: 3, hue: 44, price: 2300,
    short: "Six loud, happy street posters from Paris, including Chéret and Toulouse-Lautrec.",
    about: "Ice rinks, bookshops and roller coasters, advertised with huge letters and dancing colours. Great for cafés, events and anyone who thinks modern posters are too polite.",
    inside: ["Six JPG files, each 3,400 pixels high", "Three posters by Jules Chéret, plus Toulouse-Lautrec, van Rysselberghe and Bonnard", "A list with title, artist, year and museum page for each poster"],
    credit: museum, source: { kind: "artworks", works: [
      ["Bookstore Ed. Sagot", "Jules Cheret", "1891", "1976.1072.a"], ["May Milton", "Henri de Toulouse-Lautrec", "1895", "1952.10"], ["Olympia Montagnes Russes", "Jules Cheret", "1892", "1987.1063"],
      ["Ice Skating Rink", "Jules Cheret", "1893", "1978.1054"], ["Poster for the Lembree Gallery", "Theo van Rysselberghe", "1897", "1968.257"], ["La Revue Blanche", "Pierre Bonnard", "1894", "2009.556"],
    ] },
    tags: ["poster", "paris", "vintage", "typography", "public domain"], software: pictures,
    reviews: [[5, "Our café wall has never had so many compliments."], [4, "The paper texture is part of the charm. They look best printed large."]],
  },
  {
    key: "bicons", name: "Bootstrap Icons", category: 3, seller: 4, hue: 263, price: 1900, sale: 1400, version: "1.13.2",
    short: "More than 2,000 icons that share one line weight and one grid.",
    about: "Arrows, shops, weather, music, files and faces, most of them as an outline and a filled version. They work with any framework, with or without Bootstrap.",
    inside: ["Over 2,000 single SVG files", "An icon font in WOFF and WOFF2 with its CSS", "One SVG sprite with everything", "The original licence file"],
    credit: mit("The Bootstrap Authors", "https://github.com/twbs/icons"), source: github("twbs/icons", "v1.13.2"),
    demoUrl: "https://icons.getbootstrap.com/",
    tags: ["icons", "svg", "icon font", "interface", "outline"], software: ["Figma", "Illustrator", "Any browser"],
    reviews: [[5, "I haven't had to draw an icon since."], [5, "Outline and filled versions match perfectly."], [4, "Huge set. Use the search on their site to find names."]],
  },
  {
    key: "feather", name: "Feather Icons", category: 3, seller: 4, hue: 152, price: 1200, version: "4.29.2",
    short: "Simple open-source icons for interfaces.",
    about: "A set of simple icons for websites and apps, drawn with thin round lines.",
    inside: [], credit: mit("Cole Bemis", "https://github.com/feathericons/feather"), source: github("feathericons/feather", "v4.29.2"),
    demoUrl: "https://feathericons.com/",
    tags: ["icons", "svg"], software: ["Figma", "Illustrator"], status: "rejected",
    reason: "The description doesn't say what is in the download. Add the number of icons and the file formats, then send it again.",
  },

  // Illustrations
  {
    key: "doodles", name: "Open Doodles", category: 4, seller: 3, hue: 356, price: 2600, sale: 1900,
    short: "Twenty-four hand-drawn people reading, dancing, swinging and unboxing.",
    about: "Loose black lines with one splash of colour. Pablo Stanley's sketchy characters make empty pages, slides and error messages feel like somebody is home.",
    inside: ["24 SVG files that stay sharp at any size", "One accent colour, easy to change in any vector editor", "A list of sources and the licence"],
    credit: { by: "Drawn by Pablo Stanley", licence: "CC0 (public domain)", url: "https://www.opendoodles.com/" },
    source: { kind: "drawings", from: "https://opendoodles.s3-us-west-1.amazonaws.com", names: [
      "ballet", "chilling", "clumsy", "coffee", "dancing", "dog-jump", "float", "groovy", "ice-cream", "jumping", "laying", "loving",
      "meditating", "petting", "plant", "reading-side", "reading", "roller-skating", "running", "selfie", "sitting-reading", "strolling", "swinging", "unboxing",
    ] },
    demoUrl: "https://www.opendoodles.com/",
    tags: ["people", "hand-drawn", "svg", "characters", "public domain"], software: ["Figma", "Illustrator", "Inkscape"],
    reviews: [[5, "Our empty pages have a personality now."], [5, "Changed the pink to our green in a minute."], [4, "Fun and full of life. A few more office scenes would be nice."]],
  },
  {
    key: "redoute", name: "Redouté Botanical Plates", category: 4, seller: 3, hue: 342, price: 2500,
    short: "Six roses, lilies and garden flowers by the Redouté brothers.",
    about: "Pierre-Joseph Redouté painted flowers for queens, and his brother Henri-Joseph was just as patient. These plates have quiet paper backgrounds, so they sit well on labels, invitations and book covers.",
    inside: ["Six JPG files, each 3,400 pixels high", "Two roses, a turban lily, a crown imperial, a primula and a morning glory", "A list with title, artist, year and museum page for each plate"],
    credit: museum, source: { kind: "artworks", works: [
      ["Cabbage Rose", "Pierre-Joseph Redoute", "1817-24", "1959.14"], ["Crown Imperial Fritillary", "Henri-Joseph Redoute", "1827", "1939.287"], ["Pasture Rose", "Pierre-Joseph Redoute", "1817-24", "1959.15"],
      ["Primula auricula", "Henri-Joseph Redoute", "1827", "1964.407"], ["Star-glory Morning-glory", "Henri-Joseph Redoute", "1827", "1939.292"], ["Turban Lily", "Pierre-Joseph Redoute (engraved by De Gouy)", "1802-16", "2020.164"],
    ] },
    tags: ["flowers", "botanical", "roses", "vintage", "public domain"], software: pictures,
    reviews: [[5, "Used the morning glory on our wedding invitations. Just lovely."], [4, "Soft, natural colours. Cutting out the paper took a little patience."]],
  },
  {
    key: "fuji", name: "Hokusai Mountain Views", category: 4, seller: 3, hue: 210, price: 2700,
    short: "Four wide landscapes by Hokusai, with Mount Fuji in red, black and mist.",
    about: "Red Fuji on a clear morning, a storm under the summit, a still lake and a wooden bridge. The skies are wide and calm, which leaves room for a headline.",
    inside: ["Four JPG files, each 3,400 pixels wide", "Three of the Thirty-Six Views of Mount Fuji and one famous bridge", "A list with title, year and museum page for each print"],
    credit: museum, source: { kind: "artworks", works: [
      ["South Wind, Clear Sky", "Katsushika Hokusai", "early 1830s", "1930.189"], ["Rain Below the Mountain", "Katsushika Hokusai", "early 1830s", "1940.1002"],
      ["The Surface of Lake Misaka in Kai Province", "Katsushika Hokusai", "early 1830s", "1985.325"], ["The Brocade Bridge in Suo Province", "Katsushika Hokusai", "early 1830s", "1924.965"],
    ] },
    tags: ["landscape", "mountains", "japan", "wide", "public domain"], software: pictures,
    reviews: [[5, "Red Fuji is my desktop background and I'm still not tired of it."], [5, "Sharp enough for a very large print."], [4, "Only four pictures, but all four are special."]],
  },

  // Source code
  {
    key: "g2048", name: "2048 Game", category: 5, seller: 4, hue: 30, price: 1400,
    short: "The number puzzle everybody knows, in plain HTML, CSS and JavaScript.",
    about: "Slide the tiles, add them up, try to stop. Gabriele Cirulli's original is short enough to read in an evening, and that makes it a great project to learn from or to dress up in your own theme.",
    inside: ["The complete game, no build step: open index.html and play", "Works with arrow keys and with swipes", "Best score saved in the browser", "The original licence file"],
    credit: mit("Gabriele Cirulli", "https://github.com/gabrielecirulli/2048"),
    source: { kind: "zip", url: "https://codeload.github.com/gabrielecirulli/2048/zip/478b6ec346e3787f589e4af751378d06ded4cbbc" },
    demoUrl: "https://gabrielecirulli.github.io/2048/",
    tags: ["game", "puzzle", "javascript", "learning", "no build step"], software: web,
    reviews: [[5, "Bought it to study the code. Played it for two hours."], [5, "My students made their own versions in one afternoon."], [4, "Easy to read, even though it's older JavaScript."]],
  },
  {
    key: "chartjs", name: "Chart.js", category: 5, seller: 4, hue: 346, price: 3600, sale: 2700, version: "4.6.4",
    short: "Eight chart types that look right before you change a single option.",
    about: "Lines, bars, doughnuts, radars and bubbles, drawn on one canvas. Give Chart.js your numbers and a type, and it takes care of the scales, the legend and the small labels that follow the pointer.",
    inside: ["The full source of this release, with tests", "Documentation and sample charts", "For a ready build, run: npm install chart.js", "The original licence file"],
    credit: mit("The Chart.js contributors", "https://github.com/chartjs/Chart.js"), source: github("chartjs/Chart.js", "v4.6.4"),
    demoUrl: "https://www.chartjs.org/docs/latest/samples/",
    tags: ["charts", "data", "canvas", "javascript", "dashboard"], software: ["JavaScript", "TypeScript", "Any browser"],
    reviews: [[5, "Our monthly report builds itself now."], [4, "Good defaults. The options are many, so keep the docs open."], [5, "Had a clean line chart on the page in ten minutes."]],
  },
  {
    key: "sortable", name: "SortableJS", category: 5, seller: 4, hue: 22, price: 2200, version: "1.15.7",
    short: "Drag-and-drop lists for mouse and touch, without jQuery or a framework.",
    about: "Turn any list into one you can rearrange. Items can move between lists, be copied, or only be grabbed by a handle, and it all works with a finger as well as a mouse.",
    inside: ["Sortable.js and a minified version, ready to use", "Module builds and the full source", "Plugins for auto-scroll, multi-drag, swap and spill", "A demo page with an example for each option", "The original licence file"],
    credit: mit("The Sortable contributors", "https://github.com/SortableJS/Sortable"), source: github("SortableJS/Sortable", "1.15.7"),
    demoUrl: "https://sortablejs.github.io/Sortable/",
    tags: ["drag and drop", "lists", "touch", "javascript", "no dependencies"], software: web,
    reviews: [[5, "Three lines of code and our to-do list could be rearranged."], [4, "Works very well on phones. Nested lists need some care."]],
  },
  {
    key: "dayjs", name: "Day.js", category: 5, seller: 4, hue: 8, price: 1700, version: "1.11.23",
    short: "Read, add up and format dates with one tiny library.",
    about: "“Three months from now”, “the start of this week”, “the same time in New York”. Day.js turns the awkward parts of dates into short, readable lines and never changes the date you gave it.",
    inside: ["The full source of this release, with tests and types", "More than 30 plugins, including time zones and relative time", "Over 140 languages", "For a ready build, run: npm install dayjs", "The original licence file"],
    credit: mit("iamkun", "https://github.com/iamkun/dayjs"), source: github("iamkun/dayjs", "v1.11.23"),
    demoUrl: "https://day.js.org/",
    tags: ["dates", "time zones", "javascript", "small", "i18n"], software: ["JavaScript", "Node.js", "Any browser"],
    reviews: [[5, "Replaced a much bigger date library in an hour."], [4, "Small and clear. Remember to switch on the time zone plugin."]],
  },

  // Presentations
  {
    key: "reveal", name: "reveal.js", category: 6, seller: 0, hue: 266, price: 2900, sale: 2200, version: "6.0.2",
    short: "Slides that live in the browser, with 14 themes and speaker notes.",
    about: "Write your slides in HTML or Markdown and present them from any browser. Slides can sit next to each other or stack downwards, code can be highlighted line by line, and your notes open in a window only you can see.",
    inside: ["The ready build with 14 themes", "Plugins for code, Markdown, maths, notes, search and zoom", "Example decks to start from", "Full source and the original licence file"],
    credit: mit("Hakim El Hattab", "https://github.com/hakimel/reveal.js"), source: github("hakimel/reveal.js", "6.0.2"),
    demoUrl: "https://revealjs.com/demo/",
    tags: ["slides", "html", "markdown", "speaker notes", "talks"], software: web,
    reviews: [[5, "Gave my conference talk from a browser tab. No surprises."], [5, "Code that lights up line by line keeps the audience with you."], [4, "Best if you're fine with a bit of HTML."]],
  },
  {
    key: "impress", name: "impress.js", category: 6, seller: 0, hue: 220, price: 2300, version: "2.0.0",
    short: "Presentations that zoom, turn and fly across one endless canvas.",
    about: "Place your slides anywhere: far away, upside down or very small. impress.js moves the camera between them, so the talk itself becomes a little journey.",
    inside: ["impress.js as one ready file", "Example decks: 2D, 3D, a cube, classic slides and Markdown", "Documentation and extras", "The original licence file"],
    credit: mit("Bartek Szopka and the impress.js contributors", "https://github.com/impress/impress.js"), source: github("impress/impress.js", "v2.0.0"),
    demoUrl: "https://impress.js.org/",
    tags: ["slides", "3d", "html", "zoom", "talks"], software: web,
    reviews: [[5, "Nobody looked at their phone during my talk."], [4, "Plan the route between your slides on paper first."]],
  },
  {
    key: "webslides", name: "WebSlides", category: 6, seller: 0, hue: 236, price: 2100, version: "1.5.0",
    short: "Calm, well-spaced HTML slides that also work as landing pages.",
    about: "Each slide is one section of a web page, and the spacing is already right. Use WebSlides for a pitch, a portfolio or a long story that people can read at their own pace.",
    inside: ["The stylesheet and script, ready to link", "Demo decks: keynote, portfolio, landing pages, long stories and components", "Full source and the original licence file"],
    credit: mit("José Luis Antúnez", "https://github.com/webslides/WebSlides"), source: github("webslides/WebSlides", "1.5.0"),
    demoUrl: "https://webslides.tv/",
    tags: ["slides", "html", "landing page", "pitch", "minimal"], software: web,
    reviews: [[5, "Our pitch deck is now simply a link."], [4, "The spacing is excellent. Bring your own pictures."]],
  },
];
