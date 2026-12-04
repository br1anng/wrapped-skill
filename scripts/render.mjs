#!/usr/bin/env node
// Render a Wrapped-style year in review from a JSON file.
//   node scripts/render.mjs examples/wrapped.json [--out out] [--only cards,share,video] [--keep-build]
// Writes: <out>/cards/NN.png, share-4x5.png, share-16x9.png, wrapped.mp4, contact-sheet.jpg, check.md
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, readdirSync, existsSync } from "node:fs";
import { dirname, join, resolve, basename, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const HF = ["--yes", "hyperframes@0.10.11"];
const MASTER = "lowpass=f=15500:poles=2,lowpass=f=15500:poles=2,aresample=192000,volume=6.6dB,alimiter=limit=0.76:attack=1:release=60:level=false,aresample=48000";

// ---------- args ----------
const argv = process.argv.slice(2);
const opt = { out: "out", only: "cards,share,video", keepBuild: false };
const pos = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === "--out") opt.out = argv[++i];
  else if (a === "--only") opt.only = argv[++i];
  else if (a === "--keep-build") opt.keepBuild = true;
  else if (a === "-h" || a === "--help") { console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 5).join("\n")); process.exit(0); }
  else pos.push(a);
}
const jsonPath = resolve(pos[0] || "wrapped.json");
const OUT = resolve(opt.out);
const only = new Set(opt.only.split(","));
if (!existsSync(jsonPath)) die(`No such file: ${jsonPath}`);
const data = JSON.parse(readFileSync(jsonPath, "utf8"));

function die(msg) { console.error(`wrapped: ${msg}`); process.exit(1); }
function run(cmd, args, o = {}) {
  const r = spawnSync(cmd, args, { stdio: o.quiet ? ["ignore", "pipe", "pipe"] : "inherit", encoding: "utf8", ...o });
  if (r.error) die(`${cmd} failed to start (${r.error.message}). Is it installed?`);
  if (r.status !== 0) die(`${cmd} ${args.join(" ")} exited with ${r.status}\n${o.quiet ? (r.stdout || "") + (r.stderr || "") : ""}`);
  return r;
}

// ---------- defaults per type (v2 rhythm) ----------
const TYPES = ["intro", "statement", "big-stat", "multi-stat", "clock", "night", "streak-grid", "calendar-day", "percent-ring", "top-list", "genre", "share-grid"];
const BEATS = { intro: 4, "top-list": 4, "share-grid": 6 };
function defaultTransition(c) {
  if (c.type === "big-stat") return { dots: "cut", flower: "wipe-up", rings: "cover-top" }[c.style || "dots"] || "cut";
  return { intro: "cut", statement: "wipe-up", "multi-stat": "push-left", clock: "iris", night: "cut", "streak-grid": "blinds", "calendar-day": "diagonal", "percent-ring": "cut", "top-list": "doors", genre: "zoom-swap", "share-grid": "tiles" }[c.type];
}
const LEAD = { cut: 0, "wipe-up": 0.28, "push-left": 0.3, "cover-top": 0.32, iris: 0.34, blinds: 0.3, diagonal: 0.3, doors: 0.3, "zoom-swap": 0.3, tiles: 0.4 };
const SETTLE_LEAD = { ...LEAD, tiles: 0.41 };

// ---------- validate ----------
const errs = [];
if (!data.name && !data.brand) errs.push("set `name` (or `brand`)");
if (!data.year) errs.push("set `year`");
if (!Array.isArray(data.cards) || !data.cards.length) errs.push("`cards` must be a non-empty list");
(data.cards || []).forEach((c, i) => {
  const at = `cards[${i}] (${c.type})`;
  if (!TYPES.includes(c.type)) errs.push(`${at}: unknown type; use one of ${TYPES.join(", ")}`);
  if (c.type === "big-stat" && c.style && !["dots", "flower", "rings"].includes(c.style)) errs.push(`${at}: style must be dots, flower or rings`);
  if (["big-stat", "clock", "night", "streak-grid", "calendar-day"].includes(c.type) && c.value == null) errs.push(`${at}: needs \`value\``);
  if (c.type === "multi-stat" && !Array.isArray(c.rows)) errs.push(`${at}: needs \`rows\``);
  if (c.type === "top-list" && !Array.isArray(c.items)) errs.push(`${at}: needs \`items\``);
  if (c.type === "percent-ring" && c.percent == null && c.value == null) errs.push(`${at}: needs \`percent\``);
  if (c.type === "calendar-day" && (c.month == null || c.day == null)) errs.push(`${at}: needs \`month\` and \`day\``);
  if (c.type === "share-grid" && !Array.isArray(c.stats)) errs.push(`${at}: needs \`stats\` (4 items)`);
  if (c.transition && !(c.transition in LEAD)) errs.push(`${at}: transition must be one of ${Object.keys(LEAD).join(", ")}`);
});
if (errs.length) die("wrapped.json problems:\n  - " + errs.join("\n  - "));

// ---------- resolve ----------
const name = data.name || "";
const year = String(data.year);
const bpm = data.bpm || 128;
const B = 60 / bpm;
const cards = data.cards;
const transitions = cards.map((c, i) => (i === 0 ? "cut" : c.transition || defaultTransition(c)));
const beats = cards.map((c) => c.beats || BEATS[c.type] || 3);
const startBeat = [];
beats.reduce((acc, b, i) => ((startBeat[i] = acc), acc + b), 0);
const totalBeats = beats.reduce((a, b) => a + b, 0);
const T = startBeat.map((b) => b * B);
const END = totalBeats * B;
const r6 = (x) => +x.toFixed(6);
const sections = cards.map((c, i) => {
  const start = r6(T[i] - LEAD[transitions[i]]);
  const end = i < cards.length - 1 ? T[i + 1] + 0.05 : END;
  return { start, dur: r6(end - start) };
});
const settle = cards.map((c, i) => +(i < cards.length - 1 ? T[i + 1] - SETTLE_LEAD[transitions[i + 1]] - 0.04 : END - 0.075).toFixed(3));
const shareCard = cards.find((c) => c.type === "share-grid");
const shareTitle = data.shareTitle || `${name}'s ${year}\nWrapped`;
const logoSrc = data.logo ? resolve(dirname(jsonPath), data.logo) : null;
if (logoSrc && !existsSync(logoSrc)) die(`logo not found: ${logoSrc}`);
const logo = logoSrc ? "logo" + extname(logoSrc) : null;
const W = {
  brand: data.brand || `${name}'s Wrapped`,
  title: data.title || `${name}'s ${year} Wrapped`,
  tagline: data.tagline || "",
  role: data.role || "",
  year,
  url: data.url || "",
  logo,
  shareTitle,
  share: data.share || { title: shareCard?.title ?? shareTitle, tag: shareCard?.tag ?? data.role, stats: shareCard?.stats || [] },
  cards,
  transitions,
  timing: { B, T, END },
};

// ---------- build projects ----------
const BUILD = join(OUT, ".build");
mkdirSync(BUILD, { recursive: true });
const t0 = Date.now();
function project(dir) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, "assets"), { recursive: true });
  cpSync(join(ROOT, "template/assets"), join(dir, "assets"), { recursive: true });
  cpSync(join(ROOT, "template/hyperframes.json"), join(dir, "hyperframes.json"));
  if (logoSrc) cpSync(logoSrc, join(dir, "assets", logo));
  writeFileSync(join(dir, "wrapped.data.js"), "window.WRAPPED = " + JSON.stringify(W, null, 2) + ";\n");
}
const VID = join(BUILD, "video");
project(VID);
const secHtml = cards.map((c, i) =>
  `      <section id="c${i + 1}" class="card clip" data-i="${i + 1}" data-start="${sections[i].start}" data-duration="${sections[i].dur}" data-track-index="1" style="z-index:${i + 1}"></section>`).join("\n");
writeFileSync(join(VID, "index.html"), readFileSync(join(ROOT, "template/index.html"), "utf8").replace("__SECTIONS__", secHtml).replaceAll("__DURATION__", String(r6(END))));

console.log(`wrapped: ${cards.length} cards, ${totalBeats} beats at ${bpm} BPM = ${END.toFixed(3)} s`);
mkdirSync(OUT, { recursive: true });

// music bed (always: the video needs it, and it is quick)
if (only.has("video")) {
  const raw = join(BUILD, "raw.wav");
  run("python3", [join(ROOT, "scripts/synth.py"), raw, "--beats", String(totalBeats), "--last", String(startBeat[cards.length - 1]), "--bpm", String(bpm)], { quiet: true });
  run("ffmpeg", ["-hide_banner", "-y", "-loglevel", "error", "-i", raw, "-af", MASTER, join(VID, "assets/music.wav")]);
}

// cards: one still per card at its settled moment
if (only.has("cards")) {
  console.log("wrapped: snapshotting cards ...");
  const snap = join(BUILD, "snap-cards");
  rmSync(snap, { recursive: true, force: true });
  run("npx", [...HF, "snapshot", VID, "--at", settle.join(","), "--no-end", "-o", snap], { quiet: true });
  const frames = readdirSync(snap).filter((f) => /^frame-.*\.png$/.test(f)).sort();
  if (frames.length !== cards.length) die(`expected ${cards.length} card stills, got ${frames.length} in ${snap}`);
  rmSync(join(OUT, "cards"), { recursive: true, force: true });
  mkdirSync(join(OUT, "cards"), { recursive: true });
  frames.forEach((f, i) => cpSync(join(snap, f), join(OUT, "cards", String(i + 1).padStart(2, "0") + ".png")));
  const cols = Math.ceil(cards.length / 2);
  run("ffmpeg", ["-hide_banner", "-y", "-loglevel", "error", "-i", join(OUT, "cards/%02d.png"), "-vf", `scale=360:640,tile=${cols}x2:padding=12:margin=12:color=0x121212`, "-frames:v", "1", "-q:v", "2", join(OUT, "contact-sheet.jpg")]);
}

// share grid stills
if (only.has("share") && W.share.stats.length) {
  console.log("wrapped: snapshotting share images ...");
  for (const [k, w, h] of [["4x5", 1080, 1350], ["16x9", 1600, 900]]) {
    const dir = join(BUILD, "share-" + k);
    project(dir);
    writeFileSync(join(dir, "index.html"), readFileSync(join(ROOT, "template/share.html"), "utf8").replaceAll("__W__", w).replaceAll("__H__", h).replace("__SHARE__", k));
    const snap = join(BUILD, "snap-" + k);
    rmSync(snap, { recursive: true, force: true });
    run("npx", [...HF, "snapshot", dir, "--at", "0.5", "--no-end", "-o", snap], { quiet: true });
    const f = readdirSync(snap).find((x) => /^frame-.*\.png$/.test(x));
    cpSync(join(snap, f), join(OUT, `share-${k}.png`));
  }
}

// video
if (only.has("video")) {
  console.log("wrapped: rendering video (this is the slow part) ...");
  const raw = join(BUILD, "raw.mp4");
  run("npx", [...HF, "render", VID, "-q", "high", "-o", raw, "--quiet"]);
  run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", raw, "-i", join(VID, "assets/music.wav"), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-shortest", "-movflags", "+faststart", join(OUT, "wrapped.mp4")]);
}

// check list: every number and line that should be on each card
const lines = [`# Check every card against this list`, ``, `Source: ${basename(jsonPath)}. Open each PNG in cards/ and tick the values.`, ``];
cards.forEach((c, i) => {
  const vals = [];
  const walk = (o) => { for (const [k, v] of Object.entries(o)) { if (["type", "style", "colors", "transition", "beats", "chrome", "icon", "footer", "size"].includes(k)) continue; if (v && typeof v === "object") walk(v); else if (v != null && v !== "") vals.push(String(v).replace(/\n/g, " / ")); } };
  walk(c);
  if (c.type === "intro") vals.unshift(W.title, year, ...(c.kicker ?? W.tagline ? [c.kicker ?? W.tagline] : []), ...(c.tag ?? W.role ? [c.tag ?? W.role] : []));
  lines.push(`- [ ] cards/${String(i + 1).padStart(2, "0")}.png  ${c.type}${c.style ? ` (${c.style})` : ""}: ${[...new Set(vals)].join(" · ")}`);
});
if (W.share.stats.length) lines.push(`- [ ] share-4x5.png, share-16x9.png: ${W.share.stats.map((s) => `${s.value} ${s.label}`).join(" · ")}${W.share.tag ? " · " + W.share.tag : ""}`);
writeFileSync(join(OUT, "check.md"), lines.join("\n") + "\n");

if (!opt.keepBuild) for (const d of readdirSync(BUILD)) if (d.startsWith("snap-") || d.endsWith(".wav") || d.endsWith(".mp4")) rmSync(join(BUILD, d), { recursive: true, force: true });
console.log(`wrapped: done in ${((Date.now() - t0) / 1000).toFixed(0)} s -> ${OUT}`);
console.log(`wrapped: card stills taken at ${settle.join(", ")} s`);
