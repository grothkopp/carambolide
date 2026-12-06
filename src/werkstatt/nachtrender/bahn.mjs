// Renders one course's pictures in both screen formats and lays them into the game: the course's data from the
// running game (`export.mjs`), the scene in Blender (`szene.py`), tiles of at most 2048 px and the notes
// `nachtkarte.ts` reads. Needs Blender 5.3, ImageMagick, cwebp and the game's dev server.
// bun examples/restwert/werkstatt/nachtrender/bahn.mjs <dev server origin> <course id> <scratch dir> [quer|hoch]
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [origin, bahn, ablage, nur] = process.argv.slice(2);
if (!ablage) throw new Error("bahn.mjs <dev server origin> <course id> <scratch dir> [quer|hoch]");
const hier = dirname(fileURLToPath(import.meta.url)),
  studie = join(hier, "..", "..", "assets", "studie"),
  blender = process.env.BLENDER ?? "/Applications/Blender.app/Contents/MacOS/Blender",
  // A tile's step: 2048 px less the 4 px each tile reaches into the next, so no seam shows.
  SCHRITT = 2040,
  RAND = 4;

/** @param {string} befehl @param {string[]} args */
function lauf(befehl, args, wo = ablage) {
  const r = spawnSync(befehl, args, { cwd: wo, stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" });
  if (r.status !== 0) throw new Error(`${befehl} ${args.join(" ")} failed (${r.status})`);
  return r.stdout;
}

for (const format of nur ? [nur] : ["quer", "hoch"]) {
  const daten = join(ablage, `${bahn}-${format}.json`),
    karte = join(ablage, `${bahn}-${format}.png`),
    ziel = join(studie, `${bahn}-nacht-${format}`);
  lauf("bun", [join(hier, "export.mjs"), origin, bahn, daten, ...(format === "hoch" ? ["hoch"] : [])]);
  lauf(blender, ["-b", "--factory-startup", "-P", join(hier, "szene.py"), "--", daten, karte, "4", "96"]);
  const [w, h] = lauf("magick", ["identify", "-format", "%w %h", karte]).split(" ").map(Number);
  const notiz = JSON.parse(readFileSync(karte.replace(".png", "-vorn.json"), "utf8")),
    // A day picture's snow is fine grain all over: at 90 it weighed 4 to 5 MB a format, at 80 half that, alike to
    // the eye. The night's dark pictures stay at 90.
    guete = notiz.licht === "tag" ? "80" : "90";
  const spalten = Math.ceil(w / SCHRITT),
    zeilen = Math.ceil(h / SCHRITT),
    schritt = [Math.ceil(w / spalten), Math.ceil(h / zeilen)];
  for (let i = 0; i < spalten * zeilen; i++) {
    const x = (i % spalten) * schritt[0],
      y = Math.floor(i / spalten) * schritt[1],
      kachel = join(ablage, `${bahn}-${format}-${i}.png`);
    lauf("magick", [
      karte,
      "-crop",
      `${schritt[0] + RAND}x${schritt[1] + RAND}+${x}+${y}`,
      "+repage",
      kachel,
    ]);
    lauf("cwebp", ["-quiet", "-q", guete, "-m", "6", kachel, "-o", `${ziel}-${i}.webp`]);
  }
  lauf("cwebp", [
    "-quiet",
    "-q",
    "90",
    "-alpha_q",
    "100",
    "-m",
    "6",
    karte.replace(".png", "-vorn.png"),
    "-o",
    `${ziel}-vorn.webp`,
  ]);
  notiz.karte = { ...notiz.karte, schritt, spalten, zeilen };
  writeFileSync(`${ziel}.json`, JSON.stringify(notiz));
  lauf(join(hier, "..", "..", "..", "..", "node_modules", ".bin", "prettier"), ["--write", `${ziel}.json`]);
  console.log(bahn, format, `${w} × ${h} px`, `${spalten} × ${zeilen} tiles`, `${notiz.vorn.length} pieces`);
}
