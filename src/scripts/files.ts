import { crc32 } from "node:zlib";

/** Builds a real, uncompressed ZIP, so demo downloads open like any other file. */
export function zip(files: Record<string, Buffer | string>): Buffer {
  const parts: Buffer[] = [];
  const index: Buffer[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const [title, data] = [Buffer.from(name), Buffer.from(content)];
    const info = Buffer.alloc(26);
    info.writeUInt16LE(20, 0);
    info.writeUInt16LE(0x5c21, 8); // 1 January 2026
    info.writeUInt32LE(crc32(data), 10);
    info.writeUInt32LE(data.length, 14);
    info.writeUInt32LE(data.length, 18);
    info.writeUInt16LE(title.length, 22);
    const local = Buffer.concat([Buffer.from("PK\x03\x04", "latin1"), info, title, data]);
    const central = Buffer.concat([
      Buffer.from("PK\x01\x02\x14\x00", "latin1"),
      info,
      Buffer.alloc(10),
      Buffer.from(Uint32Array.of(offset).buffer),
      title,
    ]);
    parts.push(local);
    index.push(central);
    offset += local.length;
  }
  const directory = Buffer.concat(index);
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", "latin1");
  end.writeUInt16LE(index.length, 8);
  end.writeUInt16LE(index.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, directory, end]);
}

/** A simple text PDF, one page per entry. */
export function pdf(pages: string[][]): Buffer {
  const objects: string[] = [];
  const kids = pages.map((_, i) => `${4 + i * 2} 0 R`).join(" ");
  objects.push("<</Type/Catalog/Pages 2 0 R>>", `<</Type/Pages/Kids[${kids}]/Count ${pages.length}>>`);
  objects.push("<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>");
  pages.forEach((lines, i) => {
    const safe = (line: string) => line.replace(/[^\x20-\x7e]/g, "-").replace(/[\\()]/g, "\\$&");
    const body = `BT /F1 13 Tf 60 760 Td 20 TL ${lines.map((line) => `(${safe(line)}) Tj T*`).join(" ")} ET`;
    objects.push(
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents ${5 + i * 2} 0 R/Resources<</Font<</F1 3 0 R>>>>>>`,
      `<</Length ${body.length}>>stream\n${body}\nendstream`,
    );
  });
  let output = "%PDF-1.4\n";
  const offsets = objects.map((object, i) => {
    const at = output.length;
    output += `${i + 1} 0 obj${object}endobj\n`;
    return at;
  });
  const start = output.length;
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, "0")} 00000 n \n`).join("")}`;
  output += `trailer<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`;
  return Buffer.from(output, "latin1");
}
