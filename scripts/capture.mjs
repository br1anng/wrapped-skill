// Frame capture for the Wrapped template: headless Chrome (Puppeteer) seeks the paused GSAP
// timeline and screenshots it. Stills are PNG; video frames are JPEG piped into ffmpeg.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname, normalize, dirname, resolve } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".ttf": "font/ttf", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".json": "application/json" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Serve a project folder on localhost so fonts and scripts load like on the web.
function serve(dir) {
  return new Promise((res) => {
    const srv = createServer(async (req, rsp) => {
      const p = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, "");
      try {
        const body = await readFile(join(dir, p || "index.html"));
        rsp.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream" });
        rsp.end(body);
      } catch {
        rsp.writeHead(404);
        rsp.end();
      }
    });
    srv.listen(0, "127.0.0.1", () => res(srv));
  });
}

// "hardware" rasterises on the GPU (Metal / D3D11), as the reference renders did on a Mac.
// "software" uses SwiftShader: slower, but the same on every machine.
function chromeArgs(w, h, gpu) {
  const g = gpu === "hardware"
    ? { darwin: ["--use-gl=angle", "--use-angle=metal", "--enable-gpu-rasterization"], win32: ["--use-gl=angle", "--use-angle=d3d11", "--enable-gpu-rasterization"] }[process.platform] || ["--enable-gpu-rasterization"]
    : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu-compositing"];
  return [
    "--disable-dev-shm-usage", "--ignore-gpu-blocklist", ...g,
    "--font-render-hinting=none", "--disable-lcd-text", "--force-color-profile=srgb", "--force-device-scale-factor=1",
    `--window-size=${w},${h}`,
    "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding",
    "--disable-extensions", "--disable-component-update", "--no-pings", "--disable-partial-raster",
    "--disable-features=AudioServiceOutOfProcess,IsolateOrigins,site-per-process,Translate,BackForwardCache,IntensiveWakeUpThrottling",
    ...(process.platform === "linux" ? ["--no-sandbox"] : []),
  ];
}

// Puppeteer pins chrome-headless-shell 158.0.8127.88. npm 11 skips its postinstall download unless
// install scripts are allowed, so fetch it on first use if the launch can't find it.
async function launch(w, h, gpu) {
  const opts = { headless: "shell", args: chromeArgs(w, h, gpu), defaultViewport: { width: w, height: h, deviceScaleFactor: 1 } };
  try {
    return await puppeteer.launch(opts);
  } catch (e) {
    if (!/could not find|not found|no such file/i.test(e.message)) throw e;
    console.log("wrapped: downloading headless Chrome (one time) ...");
    const r = spawnSync("npx", ["--no-install", "puppeteer", "browsers", "install", "chrome-headless-shell"], { stdio: "inherit", cwd: ROOT });
    if (r.status !== 0) throw new Error("could not install headless Chrome; run: npx puppeteer browsers install chrome-headless-shell");
    return await puppeteer.launch(opts);
  }
}

// Open one project page. Returns { seek(t), shot(fmt), close() }.
export async function openPage(dir, w, h, { gpu = "hardware" } = {}) {
  const srv = await serve(dir);
  const browser = await launch(w, h, gpu);
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`, { waitUntil: "load", timeout: 120000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images).map((i) => (i.complete ? null : i.decode().catch(() => null))));
  });
  if (errors.length) throw new Error("page error: " + errors.join("; "));
  const cdp = await page.createCDPSession();
  const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  return {
    // Seek the paused timeline and show only the clips whose window holds t.
    async seek(t) {
      await page.evaluate((t) => {
        document.querySelectorAll(".clip[data-start]").forEach((el) => {
          const s = +el.dataset.start, d = +el.dataset.duration;
          el.style.visibility = t >= s && t < s + d ? "visible" : "hidden";
        });
        const tl = window.__timelines && window.__timelines.main;
        if (tl) tl.totalTime(t, false);
      }, t);
      await frame();
    },
    async shot(fmt = "png") {
      if (fmt === "png") return Buffer.from(await page.screenshot({ type: "png", omitBackground: true }));
      const r = await cdp.send("Page.captureScreenshot", {
        format: "jpeg", quality: 80, optimizeForSpeed: true,
        fromSurface: true, captureBeyondViewport: false, clip: { x: 0, y: 0, width: w, height: h, scale: 1 },
      });
      return Buffer.from(r.data, "base64");
    },
    async close() {
      await browser.close();
      srv.close();
    },
  };
}

// x264 settings and colour conversion of the reference renders (crf 15, preset fast, no B-frames, BT.709).
export function encoderArgs(fps, out) {
  const conv = "scale=in_color_matrix=bt601:in_range=pc:flags=neighbor+accurate_rnd,format=gbrp,scale=out_color_matrix=bt709:out_range=tv:flags=neighbor,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv";
  return [
    "-hide_banner", "-loglevel", "error",
    "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-",
    "-r", String(fps), "-c:v", "libx264", "-preset", "fast", "-threads", String(cpus().length), "-crf", "15", "-bf", "0",
    "-x264-params", "aq-mode=3:aq-strength=0.8:deblock=1,1:colorprim=bt709:transfer=bt709:colormatrix=bt709",
    "-colorspace:v", "bt709", "-color_primaries:v", "bt709", "-color_trc:v", "bt709", "-color_range", "tv",
    "-vf", conv, "-video_track_timescale", "90000", "-pix_fmt", "yuv420p", "-avoid_negative_ts", "make_zero",
    "-y", out,
  ];
}

// Render every frame of [0, duration) at fps into an H.264 file (no audio).
// Several browsers capture frames in parallel; frames reach ffmpeg in order.
export async function renderVideo(dir, w, h, duration, fps, out, opts = {}) {
  const n = Math.floor(duration * fps + 1e-9);
  const workers = Math.max(1, Math.min(opts.workers ?? Math.min(4, Math.floor(cpus().length / 2)), n));
  const pages = await Promise.all(Array.from({ length: workers }, () => openPage(dir, w, h, opts)));
  const ff = spawn("ffmpeg", encoderArgs(fps, out), { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((res, rej) => ff.on("close", (c) => (c === 0 ? res() : rej(new Error("ffmpeg exited " + c)))));
  ff.stdin.on("error", () => {});
  const ready = new Map();
  let next = 0, failed = null;
  const writer = (async () => {
    while (next < n && !failed) {
      if (!ready.has(next)) { await sleep(2); continue; }
      const buf = ready.get(next);
      ready.delete(next);
      next++;
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
      if (opts.onFrame) opts.onFrame(next, n);
    }
  })();
  try {
    await Promise.all(pages.map(async (pg, wi) => {
      for (let k = wi; k < n && !failed; k += workers) {
        while (k - next > workers * 4) await sleep(2); // bound memory
        try {
          await pg.seek(k / fps);
          ready.set(k, await pg.shot("jpeg"));
        } catch (e) {
          failed = e;
        }
      }
    }));
    await writer;
    if (failed) throw failed;
  } finally {
    ff.stdin.end();
    await Promise.all(pages.map((p) => p.close()));
  }
  await done;
  return n;
}

// PNG stills at the given times.
export async function stills(dir, w, h, times, opts = {}) {
  const pg = await openPage(dir, w, h, opts);
  const out = [];
  try {
    for (const t of times) {
      await pg.seek(t);
      out.push(await pg.shot("png"));
    }
  } finally {
    await pg.close();
  }
  return out;
}
