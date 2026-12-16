// npm run build: bundle the extension into build/ (load that folder unpacked in chrome://extensions).
// npm run zip:   the same, plus rivkit-extension.zip for the Chrome Web Store / Edge Add-ons.
// The UI comes straight from ../client/src, so the extension always matches the React package.
import * as esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "build");
const fromHere = (p) => path.join(here, p);

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, "icons"), { recursive: true });

await esbuild.build({
  entryPoints: { content: fromHere("src/content.jsx"), background: fromHere("src/background.js"), options: fromHere("src/options.js") },
  outdir: out,
  bundle: true,
  format: "iife",
  jsx: "automatic",
  minify: true,
  target: "chrome110",
  define: { "process.env.NODE_ENV": '"production"' },
  // One React for everything, even though ../client has its own copy in node_modules.
  alias: { react: fromHere("node_modules/react"), "react-dom": fromHere("node_modules/react-dom") },
  logLevel: "warning",
});

for (const file of fs.readdirSync(fromHere("static"))) fs.copyFileSync(fromHere(`static/${file}`), path.join(out, file));

// ---- Icons: a black rounded square with a white island pill and a green dot, drawn as PNGs. ----
function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    for (let x = 0; x < size; x++) raw.set(pixel((x + 0.5) / size, (y + 0.5) / size), y * (size * 4 + 1) + 1 + x * 4);
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(Buffer.concat([Buffer.from(type), data])));
    return Buffer.concat([len, Buffer.from(type), data, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4);
  header[8] = 8; header[9] = 6; // 8-bit RGBA
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
// Signed distance to a rounded rectangle centred at (cx, cy).
const roundRect = (x, y, cx, cy, hw, hh, r) => {
  const dx = Math.max(Math.abs(x - cx) - hw + r, 0), dy = Math.max(Math.abs(y - cy) - hh + r, 0);
  return Math.hypot(dx, dy) - r + Math.min(Math.max(Math.abs(x - cx) - hw + r, Math.abs(y - cy) - hh + r), 0);
};
for (const size of [16, 32, 48, 128]) {
  const aa = 1.2 / size; // anti-aliasing width
  const cover = (d) => Math.min(1, Math.max(0, 0.5 - d / aa));
  fs.writeFileSync(path.join(out, "icons", `${size}.png`), png(size, (x, y) => {
    const bg = cover(roundRect(x, y, 0.5, 0.5, 0.5, 0.5, 0.22));
    const pill = cover(roundRect(x, y, 0.5, 0.5, 0.36, 0.13, 0.13));
    const dot = cover(Math.hypot(x - 0.66, y - 0.5) - 0.065);
    const [r, g, b] = dot > 0 ? [52, 211, 153].map((c) => c * dot + 255 * (1 - dot)) : [255, 255, 255];
    const rgb = [r, g, b].map((c) => Math.round(c * pill)); // pill over black
    return [...rgb, Math.round(255 * bg)];
  }));
}

console.log(`Built ${path.relative(process.cwd(), out) || "."}`);

// ---- Zip (stored + deflated entries, no extra dependency). ----
if (process.argv.includes("--zip")) {
  const files = [];
  const walk = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) e.isDirectory() ? walk(path.join(dir, e.name)) : files.push(path.join(dir, e.name)); };
  walk(out);
  const parts = [], central = [];
  let offset = 0;
  for (const file of files) {
    const name = Buffer.from(path.relative(out, file).split(path.sep).join("/"));
    const data = fs.readFileSync(file), packed = zlib.deflateRawSync(data), crc = zlib.crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(packed.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(20, 4); entry.writeUInt16LE(20, 6); entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(crc, 16); entry.writeUInt32LE(packed.length, 20); entry.writeUInt32LE(data.length, 24); entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(offset, 42);
    parts.push(local, name, packed);
    central.push(entry, name);
    offset += local.length + name.length + packed.length;
  }
  const dir = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
  const zip = fromHere("rivkit-extension.zip");
  fs.writeFileSync(zip, Buffer.concat([...parts, dir, end]));
  console.log(`Zipped ${files.length} files into ${path.relative(process.cwd(), zip)}`);
}
