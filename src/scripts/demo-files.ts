import { slugify } from "../lib/ids.js";
import type { Artwork, DemoProduct } from "./demo-products.js";
import { zip } from "./zip.js";

/** The description of a demo product always says whose work it is and that the shop is only a demo. */
export const describe = ({ about, inside, credit }: DemoProduct) =>
  [
    about,
    ...(inside.length ? [["What's inside", ...inside.map((line) => `• ${line}`)].join("\n")] : []),
    `Credits: ${credit.by}. Licence: ${credit.licence}. You can also get the original for free at ${credit.url}`,
    "This is a demo listing. The price, the sales and the reviews are made up to show how Martique works.",
  ].join("\n\n");

async function download(url: string): Promise<Buffer> {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`${url} answered with ${response.status}.`);
  return Buffer.from(await response.arrayBuffer());
}

const CC0 = "These works are free of copyright (CC0 1.0). You may use them for anything, without asking.\nhttps://creativecommons.org/publicdomain/zero/1.0/\n";
const artworkFile = ([title, artist]: Artwork) => `${slugify(`${artist.split(" (")[0]} ${title}`)}.jpg`;

/** Gets the real file behind a demo product from where its author published it. */
export async function getFile({ name, source, credit }: DemoProduct): Promise<Buffer> {
  if (source.kind === "zip" || source.kind === "epub") {
    const body = await download(source.url);
    if (body.subarray(0, 4).toString("latin1") !== "PK\x03\x04") throw new Error(`${name}: ${source.url} isn't a ${source.kind.toUpperCase()} file.`);
    return body;
  }

  const files: Record<string, Buffer | string> = {};
  const list: string[] = [];
  if (source.kind === "artworks") {
    for (const work of source.works) {
      const [title, artist, year, number] = work;
      files[artworkFile(work)] = await download(`https://openaccess-cdn.clevelandart.org/${number}/${number}_print.jpg`);
      list.push(`${artworkFile(work)}\n  ${title}, ${artist}, ${year}\n  https://clevelandart.org/art/${number}`);
    }
  } else {
    for (const drawing of source.names) files[`${drawing}.svg`] = await download(`${source.from}/${drawing}.svg`);
    list.push(source.names.map((drawing) => `${drawing}.svg`).join("\n"));
  }
  files["SOURCES.txt"] = `${name}\n${credit.by}\n${credit.url}\n\n${CC0}\n${list.join("\n\n")}\n`;
  return zip(files);
}
