/* Wrapped-style story video: builds every card from window.WRAPPED (written by scripts/render.mjs).
   Layouts, graphics and motion are the v2 design. Change the data, not this file, unless you are restyling. */
(function () {
  // 2D transforms only: keeps every frame rasterised the same way (no GPU layer per moving element).
  gsap.config({ force3D: false });
  const W = window.WRAPPED;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const C = { red: "#ff4632", lemon: "#f4ff46", pink: "#f573c8", green: "#19e068", violet: "#6a00c4", sky: "#a8e6ee", orange: "#ff8a1f", black: "#121212", off: "#f2f0ea", white: "#ffffff" };
  const SPARK = "M50 0 C54 34 66 46 100 50 C66 54 54 66 50 100 C46 66 34 54 0 50 C34 46 46 34 50 0Z";
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const txt = (s) => esc(s).replace(/\n/g, "<br />");

  // colour: palette name or hex -> { css, hex }
  function col(v, dflt) {
    const x = v ?? dflt;
    if (C[x]) return { css: x === "white" ? "#fff" : `var(--${x})`, hex: C[x] };
    return { css: x, hex: x };
  }
  function lum(hex) {
    const h = hex.replace("#", "");
    const f = (i) => { const c = parseInt(h.length === 3 ? h[i] + h[i] : h.slice(i * 2, i * 2 + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(0) + 0.7152 * f(1) + 0.0722 * f(2);
  }
  const inkFor = (hex) => (lum(hex) < 0.15 ? "white" : "black");

  // ---------- shape helpers (built once, deterministic) ----------
  function burst(cx, cy, n, R, r, rot = 0) {
    const p = [];
    for (let k = 0; k < n * 2; k++) {
      const a = rot + (k * Math.PI) / n, rr = k % 2 ? r : R;
      p.push((cx + rr * Math.cos(a)).toFixed(1) + "," + (cy + rr * Math.sin(a)).toFixed(1));
    }
    return p.join(" ");
  }
  function ellBurst(cx, cy, n, Rx, Ry, k) {
    const p = [];
    for (let i = 0; i < n * 2; i++) {
      const a = (i * Math.PI) / n, f = i % 2 ? k : 1;
      p.push((cx + Rx * f * Math.cos(a)).toFixed(1) + "," + (cy + Ry * f * Math.sin(a)).toFixed(1));
    }
    return p.join(" ");
  }
  // op-art: concentric rings + inverted columns (mask)
  function opart(id, cx, cy, step, maxR, a, b, colW, clip) {
    let ringsA = "", ringsB = "";
    for (let r = maxR, k = 0; r > 0; r -= step, k++) {
      ringsA += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${k % 2 ? a : b}" />`;
      ringsB += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${k % 2 ? b : a}" />`;
    }
    let cols = "";
    for (let x = -1200; x < 2300; x += colW * 2) cols += `<rect x="${x}" y="-1400" width="${colW}" height="4800" fill="#fff" />`;
    return `<defs><mask id="${id}-m" maskUnits="userSpaceOnUse" x="-1400" y="-1400" width="4000" height="4800"><g id="${id}-cols">${cols}</g></mask>${clip ? `<clipPath id="${id}-c"><rect ${clip} /></clipPath>` : ""}</defs>
          <g ${clip ? `clip-path="url(#${id}-c)"` : ""}><g id="${id}-ra">${ringsA}</g><g mask="url(#${id}-m)"><g id="${id}-rb">${ringsB}</g></g></g>`;
  }
  function flower(cls, cx, cy, d, r, fill) {
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) =>
      `<circle class="${cls}-pet" cx="${cx + sx * d}" cy="${cy + sy * d}" r="${r}" fill="${fill}" />`).join("");
  }
  const ICON = {
    plug: `<svg viewBox="0 0 120 120"><rect x="38" y="10" width="12" height="30" rx="5" fill="#121212"/><rect x="70" y="10" width="12" height="30" rx="5" fill="#121212"/><path d="M24 38 H96 V62 A36 36 0 0 1 60 98 A36 36 0 0 1 24 62 Z" fill="#121212"/><rect x="52" y="94" width="16" height="22" rx="4" fill="#121212"/><circle cx="60" cy="62" r="11" fill="#f4ff46"/></svg>`,
    terminal: `<svg viewBox="0 0 120 120"><rect x="4" y="14" width="112" height="92" rx="16" fill="#121212"/><path d="M26 42 L48 60 L26 78" stroke="#19e068" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="56" y="74" width="34" height="10" rx="4" fill="#19e068"/></svg>`,
    play: `<svg viewBox="0 0 120 120"><rect x="10" y="14" width="100" height="92" rx="16" fill="#121212"/><path d="M48 38 L84 60 L48 82 Z" fill="#ff8a1f"/></svg>`,
    nodes: `<svg viewBox="0 0 120 120"><path d="M28 32 L92 60 L28 88" stroke="#121212" stroke-width="9" fill="none"/><circle cx="28" cy="32" r="18" fill="#121212"/><circle cx="92" cy="60" r="18" fill="#f573c8" stroke="#121212" stroke-width="8"/><circle cx="28" cy="88" r="18" fill="#121212"/></svg>`,
    leaf: `<svg viewBox="0 0 120 120"><path d="M20 100 C20 40 60 14 104 14 C104 62 80 100 20 100 Z" fill="#121212"/><path d="M28 92 L78 42" stroke="#19e068" stroke-width="9" stroke-linecap="round"/></svg>`,
    star: `<svg viewBox="0 0 120 120"><path d="M60 8 L74 44 L112 46 L82 70 L92 108 L60 86 L28 108 L38 70 L8 46 L46 44 Z" fill="#121212"/><circle cx="60" cy="62" r="11" fill="#f4ff46"/></svg>`,
    heart: `<svg viewBox="0 0 120 120"><path d="M60 104 C20 76 8 56 8 38 C8 22 21 12 35 12 C47 12 55 19 60 28 C65 19 73 12 85 12 C99 12 112 22 112 38 C112 56 100 76 60 104 Z" fill="#121212"/><circle cx="38" cy="38" r="9" fill="#f573c8"/></svg>`,
    music: `<svg viewBox="0 0 120 120"><path d="M44 22 L100 10 V82" stroke="#121212" stroke-width="10" fill="none" stroke-linejoin="round"/><path d="M44 22 V92" stroke="#121212" stroke-width="10"/><circle cx="30" cy="94" r="17" fill="#121212"/><circle cx="86" cy="84" r="17" fill="#121212"/><rect x="48" y="24" width="48" height="10" fill="#ff8a1f"/></svg>`,
    camera: `<svg viewBox="0 0 120 120"><path d="M8 36 H34 L44 20 H76 L86 36 H112 V100 H8 Z" fill="#121212"/><circle cx="60" cy="66" r="22" fill="#a8e6ee"/><circle cx="60" cy="66" r="10" fill="#121212"/></svg>`,
    book: `<svg viewBox="0 0 120 120"><path d="M10 20 H52 C58 20 60 24 60 30 V104 C60 98 56 94 50 94 H10 Z" fill="#121212"/><path d="M110 20 H68 C62 20 60 24 60 30 V104 C60 98 64 94 70 94 H110 Z" fill="#121212"/><rect x="72" y="38" width="26" height="8" fill="#f4ff46"/><rect x="72" y="54" width="20" height="8" fill="#f4ff46"/></svg>`,
    chart: `<svg viewBox="0 0 120 120"><rect x="10" y="64" width="22" height="44" rx="4" fill="#121212"/><rect x="48" y="38" width="22" height="70" rx="4" fill="#121212"/><rect x="86" y="12" width="22" height="96" rx="4" fill="#121212"/><circle cx="97" cy="28" r="7" fill="#19e068"/></svg>`,
    cup: `<svg viewBox="0 0 120 120"><path d="M14 30 H88 V74 A30 30 0 0 1 58 104 H44 A30 30 0 0 1 14 74 Z" fill="#121212"/><path d="M88 42 H98 A14 14 0 0 1 98 70 H88" stroke="#121212" stroke-width="10" fill="none"/><path d="M34 22 C30 14 40 10 36 2 M58 22 C54 14 64 10 60 2" stroke="#121212" stroke-width="6" fill="none" stroke-linecap="round"/><rect x="26" y="44" width="50" height="8" rx="4" fill="#ff8a1f"/></svg>`,
  };
  const icon = (k) => ICON[k] || ICON.star;

  // ---------- number count-up: animates the first number in a string, keeps prefix/suffix ----------
  function numSpec(str, mode) {
    const s = String(str);
    if (mode === "time") {
      const m = s.match(/^(\d+:)(\d\d)(.*)$/s);
      if (m) return { from: 0, to: +m[2], fmt: (v) => m[1] + String(Math.round(v)).padStart(2, "0") + m[3] };
    }
    const m = s.match(/^(.*?)(\d[\d,]*(?:\.\d+)?)(.*)$/s);
    if (!m) return null;
    const raw = m[2], dec = (raw.split(".")[1] || "").length, commas = raw.includes(",");
    const to = parseFloat(raw.replace(/,/g, ""));
    return { from: 0, to, fmt: (v) => m[1] + (dec ? v.toFixed(dec) : commas ? Math.round(v).toLocaleString("en-US") : String(Math.round(v))) + m[3] };
  }

  // ---------- card types ----------
  // Each type: defaults (colours), css(S, k), html(c, S, k), art(c, S, k), anim(c, S, T, k)
  const TYPES = {};

  /* intro: op-art + giant year + title box + role tag */
  TYPES.intro = {
    colors: { bg: "off", accent: "red", ink: "black" }, fg: "dark",
    css: (S, k) => `
      #${S} .bg { background: ${k.bg.css}; }
      #${S}-lab { position: absolute; left: 80px; top: 285px; width: 920px; display: flex; flex-direction: column; align-items: center; z-index: 6; }
      #${S}-box { background: ${k.ink.css}; color: #fff; padding: 26px 40px 30px; border-radius: 28px; text-align: center; }
      #${S}-title { font-size: 92px; }
      #${S}-kick { font-size: 40px; margin-top: 14px; color: var(--off); }
      #${S}-tag { margin-top: -18px; background: ${k.accent.css}; color: ${k.ink.css}; font: 900 44px/1 "Figtree"; padding: 18px 34px; border-radius: 999px; border: 5px solid ${k.ink.css}; }
      #${S}-top { position: absolute; left: 0; top: 0; width: 1080px; height: 150px; background: ${k.bg.css}; }`,
    html: (c, S) => `
          <svg class="full" id="${S}-art" viewBox="0 0 1080 1920"></svg>
          <div id="${S}-top"></div>
          <div id="${S}-lab">
            <div id="${S}-box"><div class="t9" id="${S}-title">${txt(c.title ?? W.title)}</div>${(c.kicker ?? W.tagline) ? `<div class="t7" id="${S}-kick">${txt(c.kicker ?? W.tagline)}</div>` : ""}</div>
            ${(c.tag ?? W.role) ? `<div id="${S}-tag">${txt(c.tag ?? W.role)}</div>` : ""}
          </div>`,
    art: (c, S, k) => {
      const y = String(c.year ?? W.year), h = Math.ceil(y.length / 2), y1 = y.slice(0, h), y2 = y.slice(h);
      $(`#${S}-art`).innerHTML =
        opart(`${S}a`, 540, 40, 74, 1500, k.ink.hex, k.bg.hex, 150, 'x="0" y="0" width="1080" height="980"') +
        opart(`${S}b`, 540, 1900, 74, 1500, k.ink.hex, k.bg.hex, 150, 'x="0" y="980" width="1080" height="940"') +
        `<g id="${S}-year" font-family="Figtree" font-weight="900" fill="${k.accent.hex}" stroke="${k.ink.hex}" stroke-width="5" paint-order="stroke" letter-spacing="-40">
           <text id="${S}-20" x="-30" y="1180" font-size="640" transform="rotate(-7 300 1000)">${esc(y1)}</text>
           <text id="${S}-26" x="330" y="1700" font-size="640" transform="rotate(-7 700 1500)">${esc(y2)}</text>
         </g>
         <path id="${S}-line" d="M-40 980 C 200 760, 520 1120, 640 860 S 980 700, 1120 820 M 1100 1380 C 860 1500, 640 1200, 420 1460 S 120 1700, -40 1560" fill="none" stroke="${k.ink.hex}" stroke-width="4" stroke-linecap="round" />
         <g id="${S}-mark"><circle cx="540" cy="1260" r="150" fill="${k.ink.hex}" /><path d="${SPARK}" transform="translate(470 1190) scale(1.4)" fill="${k.bg.hex}" /></g>`;
    },
    anim: (c, S, T, { tl, spring }) => {
      tl.fromTo([`#${S}a-cols`, `#${S}b-cols`], { rotation: 0, svgOrigin: "540 960" }, { rotation: (i) => (i ? -9 : 9), svgOrigin: "540 960", duration: 1.9, ease: "sine.inOut" }, T);
      tl.fromTo([`#${S}a-ra`, `#${S}a-rb`, `#${S}b-ra`, `#${S}b-rb`], { scale: 1.25, svgOrigin: "540 960" }, { scale: 1, svgOrigin: "540 960", duration: 0.9, ease: "power3.out" }, T);
      tl.fromTo(`#${S}-20`, { x: -700 }, { x: 0, duration: 0.5, ease: "back.out(1.6)" }, T + 0.05);
      tl.fromTo(`#${S}-26`, { x: 800 }, { x: 0, duration: 0.5, ease: "back.out(1.6)" }, T + 0.15);
      tl.fromTo(`#${S}-line`, { attr: { "stroke-dasharray": "0 4000" } }, { attr: { "stroke-dasharray": "4000 0" }, duration: 0.9, ease: "power2.inOut" }, T + 0.3);
      spring(`#${S}-mark`, T + 0.35, { s: 0, r: -90, svgO: "540 1260" });
      spring(`#${S}-box`, T + 0.55, { s: 0.3, y: 40 });
      spring(`#${S}-tag`, T + 0.8, { s: 0, r: -20, r2: -4 });
    },
  };

  /* big-stat: one big number. style "dots" (day dots), "flower" (flower + badge), "rings" (op-art rings + sub stat + pips) */
  const BIG = {};
  BIG.dots = {
    colors: { bg: "red", ink: "black" }, fg: "light",
    css: (S, k, c) => {
      const total = c.dots?.total ?? 0;
      const cell = total > 372 ? 18 : 22, gap = total > 372 ? 5 : 6;
      return `
      #${S} .bg { background: ${k.bg.css}; }
      #${S} .safe { color: ${k.ink.css}; }
      #${S}-pre { font-size: 58px; margin-top: 40px; }
      #${S}-num { font-size: 250px; margin-top: 26px; }
      #${S}-unit { font-size: 104px; margin-top: 6px; }
      #${S}-kick { font-size: 52px; margin-top: 40px; }
      #${S}-dots { display: grid; grid-template-columns: repeat(${total > 372 ? 38 : 31}, ${cell}px); gap: ${gap}px ${gap}px; margin-top: 40px; }
      #${S}-dots i { width: ${cell}px; height: ${cell}px; border-radius: 50%; background: ${k.ink.css}; display: block; }
      #${S}-dots i.off { background: transparent; box-shadow: inset 0 0 0 3px ${k.ink.css}; }`;
    },
    html: (c, S) => `
          <div class="safe c">
            ${c.label ? `<div class="t8" id="${S}-pre">${txt(c.label)}</div>` : ""}
            <div class="t9 fit" id="${S}-num"><span class="cnt">${esc(c.value)}</span></div>
            ${c.unit ? `<div class="t9 fit" id="${S}-unit">${txt(c.unit)}</div>` : ""}
            ${c.note ? `<div class="t8" id="${S}-kick">${txt(c.note)}</div>` : ""}
            ${c.dots ? `<div id="${S}-dots"></div>` : ""}
          </div>`,
    art: (c, S) => {
      if (!c.dots) return;
      const total = c.dots.total, offN = Math.max(0, total - c.dots.on), off = new Set();
      for (let k = 0; k < offN; k++) off.add(Math.round((k + 0.5) * total / offN));
      $(`#${S}-dots`).innerHTML = Array.from({ length: total }, (_, i) => `<i class="${off.has(i) ? "off" : ""}"></i>`).join("");
    },
    anim: (c, S, T, { tl, spring, count, ex }) => {
      spring(ex([`#${S}-pre`, `#${S}-num`, `#${S}-unit`, `#${S}-kick`]), T, { s: 0.7, y: 90, o: 0, st: 0.07, d: 0.45 });
      count(`#${S}-num .cnt`, c.value, T + 0.07, 0.75);
      if (c.dots) tl.fromTo(`#${S}-dots i`, { scale: 0 }, { scale: 1, duration: 0.2, ease: "back.out(3)", stagger: { each: Math.min(0.0026, 0.65 / c.dots.total) } }, T + 0.3);
    },
  };
  BIG.flower = {
    colors: { bg: "pink", accent: "lemon", ink: "black" }, fg: "light",
    css: (S, k) => `
      #${S} .bg { background: ${k.bg.css}; }
      #${S} .safe { color: ${k.ink.css}; }
      #${S}-lab { font-size: 56px; margin-top: 150px; }
      #${S}-num { font-size: 300px; margin-top: 14px; }
      #${S}-unit { font-size: 96px; margin-top: 4px; }
      #${S}-burst { position: absolute; left: 230px; top: 690px; width: 460px; height: 300px; }
      #${S}-burst svg { position: absolute; inset: 0; overflow: visible; }
      #${S}-burst .in { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
      #${S}-burst .n { font-size: 92px; }
      #${S}-burst .k { font-size: 36px; }`,
    html: (c, S) => `
          <svg class="full" id="${S}-art" viewBox="0 0 1080 1920"></svg>
          <div class="safe c">
            ${c.label ? `<div class="t8" id="${S}-lab">${txt(c.label)}</div>` : ""}
            <div class="t9 fit" id="${S}-num"><span class="cnt">${esc(c.value)}</span></div>
            ${c.unit ? `<div class="t9 fit" id="${S}-unit">${txt(c.unit)}</div>` : ""}
            ${c.badge ? `<div id="${S}-burst"><svg viewBox="0 0 460 300"></svg><div class="in"><div class="t9 n">${esc(c.badge.value)}</div><div class="t8 k">${txt(c.badge.label)}</div></div></div>` : ""}
          </div>`,
    art: (c, S, k) => {
      $(`#${S}-art`).innerHTML = `<g id="${S}-fl">${flower(S, 540, 820, 300, 360, k.accent.hex)}</g><polygon id="${S}-core" points="${burst(540, 1250, 14, 46, 26)}" fill="${k.bg.hex}" />`;
      if (c.badge) $(`#${S}-burst svg`).innerHTML = `<polygon points="${ellBurst(230, 150, 18, 235, 155, 0.8)}" fill="${k.bg.hex}" stroke="${k.ink.hex}" stroke-width="5" />`;
    },
    anim: (c, S, T, { tl, spring, count, ex }) => {
      tl.fromTo(`.${S}-pet`, { attr: { r: 0 }, x: (i) => [300, -300, -300, 300][i], y: (i) => [300, 300, -300, -300][i] }, { attr: { r: 360 }, x: 0, y: 0, duration: 0.6, ease: "back.out(1.5)", stagger: 0.05 }, T - 0.2);
      spring(`#${S}-core`, T + 0.2, { s: 0, r: -180, svgO: "540 1250" });
      spring(ex([`#${S}-lab`, `#${S}-num`, `#${S}-unit`]), T - 0.05, { s: 0.5, st: 0.07 });
      count(`#${S}-num .cnt`, c.value, T, 0.7);
      if (c.badge) spring(`#${S}-burst`, T + 0.45, { s: 0, r: 30, r2: -6, e: "back.out(3)" });
    },
  };
  BIG.rings = {
    colors: { bg: "lemon", ink: "black" }, fg: "dark",
    css: (S, k, c) => {
      const n = c.pips ?? 0, big = n > 36, cols = big ? Math.ceil(n / 3) : 12, sz = big ? Math.floor((920 - (cols - 1) * 10) / cols) : 54, gap = big ? 10 : 16;
      return `
      #${S} .bg { background: ${k.bg.css}; }
      #${S} .safe { color: ${k.ink.css}; }
      #${S}-lab { font-size: 56px; margin-top: 30px; }
      #${S}-num { font-size: 280px; margin-top: 20px; }
      #${S}-unit { font-size: 92px; margin-top: 4px; }
      #${S}-sub { display: flex; align-items: center; gap: 28px; margin-top: 50px; }
      #${S}-23 { font-size: 170px; }
      #${S}-sub .k { font-size: 56px; text-align: left; }
      #${S}-pips { display: grid; grid-template-columns: repeat(${cols}, ${sz}px); gap: ${gap}px; margin-top: 30px; }
      #${S}-pips i { width: ${sz}px; height: ${sz}px; border-radius: 50%; background: ${k.ink.css}; display: block; position: relative; }
      #${S}-pips i::after { content: ""; position: absolute; left: ${(sz * 17) / 54}px; top: ${(sz * 17) / 54}px; width: ${(sz * 20) / 54}px; height: ${(sz * 20) / 54}px; background: ${k.bg.css}; clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%); }`;
    },
    html: (c, S) => `
          <svg class="full" id="${S}-art" viewBox="0 0 1080 1920"></svg>
          <div class="safe">
            ${c.label ? `<div class="t8" id="${S}-lab">${txt(c.label)}</div>` : ""}
            <div class="t9 fit" id="${S}-num"><span class="cnt">${esc(c.value)}</span></div>
            ${c.unit ? `<div class="t9 fit" id="${S}-unit">${txt(c.unit)}</div>` : ""}
            ${c.sub ? `<div id="${S}-sub"><div class="t9" id="${S}-23"><span class="cnt">${esc(c.sub.value)}</span></div><div class="t8 k">${txt(c.sub.label)}</div></div>` : ""}
            ${c.pips ? `<div id="${S}-pips"></div>` : ""}
          </div>`,
    art: (c, S, k) => {
      $(`#${S}-art`).innerHTML = opart(`${S}o`, 540, 2000, 64, 800, k.ink.hex, k.bg.hex, 120, 'x="0" y="1290" width="1080" height="630"');
      if (c.pips) $(`#${S}-pips`).innerHTML = Array.from({ length: c.pips }, () => "<i></i>").join("");
    },
    anim: (c, S, T, { tl, rise, spring, count, ex }) => {
      tl.fromTo(`#${S}o-ra, #${S}o-rb`, { y: 500 }, { y: 0, duration: 0.6, ease: "back.out(1.3)" }, T);
      tl.fromTo(`#${S}o-cols`, { rotation: -12, svgOrigin: "540 2000" }, { rotation: 12, svgOrigin: "540 2000", duration: 1.4, ease: "none" }, T - 0.3);
      if (c.label) rise(`#${S}-lab`, T, { y: 40 });
      tl.fromTo(`#${S}-num`, { y: -300, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, ease: "bounce.out" }, T);
      count(`#${S}-num .cnt`, c.value, T, 0.7);
      if (c.unit) rise(`#${S}-unit`, T + 0.12, { y: 50 });
      if (c.sub) { spring(`#${S}-sub`, T + 0.25, { s: 0.4, tO: "0% 50%" }); count(`#${S}-23 .cnt`, c.sub.value, T + 0.25, 0.55); }
      if (c.pips) tl.fromTo(`#${S}-pips i`, { scale: 0 }, { scale: 1, duration: 0.24, ease: "back.out(3.5)", stagger: Math.min(0.02, 0.5 / c.pips) }, T + 0.35);
    },
  };
  TYPES["big-stat"] = {
    variant: (c) => BIG[c.style] || BIG.dots,
  };

  /* multi-stat: up to 4 stacked numbers on spikes */
  TYPES["multi-stat"] = {
    colors: { bg: "violet", accent: "black", ink: "white" }, fg: "light",
    css: (S, k, c) => `
      #${S} .bg { background: ${k.bg.css}; }
      #${S} .safe { color: ${k.ink.css}; }
      #${S}-lab { font-size: 56px; margin-top: 30px; color: ${k.ink.css}; }
      #${S} .c4-row { margin-top: 34px; }
      #${S} .c4-row .n { font-size: ${(c.rows || []).length > 3 ? 150 : 200}px; }
      #${S} .c4-row .u { font-size: 56px; margin-top: 4px; }`,
    html: (c, S) => `
          <svg class="full" id="${S}-art" viewBox="0 0 1080 1920"></svg>
          <div class="safe">
            ${c.label ? `<div class="t8" id="${S}-lab">${txt(c.label)}</div>` : ""}
            ${(c.rows || []).map((r, i) => `<div class="c4-row" id="${S}-r${i + 1}"><div class="t9 n fit"><span class="cnt">${esc(r.value)}</span></div><div class="t8 u">${txt(r.unit)}</div></div>`).join("\n            ")}
          </div>`,
    art: (c, S, k) => {
      $(`#${S}-art`).innerHTML = `<polygon id="${S}-sp" fill="${k.accent.hex}" points="0,520 520,620 120,700 760,820 180,900 900,1060 240,1100 820,1300 160,1330 700,1560 60,1560 480,1800 0,1760" />
        <use href="#spark" x="840" y="300" width="110" height="110" fill="${C.green}" class="${S}-spk"/><use href="#spark" x="900" y="1450" width="80" height="80" fill="${C.pink}" class="${S}-spk"/>`;
    },
    anim: (c, S, T, { tl, rise, spring, count, ex }) => {
      tl.fromTo(`#${S}-sp`, { x: -900 }, { x: 0, duration: 0.5, ease: "back.out(1.4)" }, T - 0.05);
      spring(`.${S}-spk`, T + 0.2, { s: 0, r: -120, st: 0.1 });
      rise(ex([`#${S}-lab`, `#${S} .c4-row`]), T - 0.05, { y: 120, st: 0.1, e: "back.out(1.8)", d: 0.42 });
      const durs = [0.7, 0.65, 0.6, 0.55];
      (c.rows || []).forEach((r, i) => count(`#${S}-r${i + 1} .cnt`, r.value, T + 0.1 * i, durs[i] ?? 0.55));
    },
  };

  /* clock: clock face with the peak hour, week row with the favourite day */
  const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  function hourOf(c) {
    if (typeof c.hour === "number") return c.hour;
    const m = String(c.value).match(/(\d+)\s*(AM|PM)?/i);
    if (!m) return 0;
    let h = +m[1] % 12;
    if (m[2] && m[2].toUpperCase() === "PM") h += 12;
    return h;
  }
  TYPES.clock = {
    colors: { bg: "sky", accent: "red", ink: "black" }, fg: "dark",
    css: (S, k) => `
      #${S} .bg { background: ${k.bg.css}; }
      #${S} .safe { color: ${k.ink.css}; }
      #${S}-lab { font-size: 56px; margin-top: 30px; }
      #${S}-clock { position: absolute; left: 520px; top: 0px; width: 400px; height: 400px; }
      #${S}-peak { font-size: 56px; margin-top: 260px; }
      #${S}-10 { font-size: 230px; margin-top: 14px; }
      #${S}-week { display: flex; gap: 14px; margin-top: 50px; }
      #${S}-week span { width: 104px; height: 104px; border-radius: 50%; background: ${k.ink.css}; color: ${k.bg.css}; display: flex; align-items: center; justify-content: center; font: 900 52px/1 "Figtree"; }
      #${S}-week span.on { background: ${k.accent.css}; color: ${k.ink.css}; }
      #${S}-fav { font-size: 56px; margin-top: 36px; }`,
    html: (c, S, k) => {
      const h = hourOf(c) % 12, a0 = (h * 30 * Math.PI) / 180, a1 = ((h + 1) * 30 * Math.PI) / 180;
      const p = (a) => `${+(200 + 160 * Math.sin(a)).toFixed(1)} ${+(200 - 160 * Math.cos(a)).toFixed(1)}`;
      const day = typeof c.day === "number" ? c.day : DAYS.indexOf(String(c.day || "").slice(0, 3).toLowerCase());
      const L = c.dayLetters || ["M", "T", "W", "T", "F", "S", "S"];
      return `
          <div class="safe">
            ${c.label ? `<div class="t8" id="${S}-lab">${txt(c.label)}</div>` : ""}
            <svg id="${S}-clock" viewBox="0 0 400 400">
              <circle cx="200" cy="200" r="190" fill="${k.ink.hex}" />
              <circle cx="200" cy="200" r="160" fill="#f2f0ea" />
              <path id="${S}-wedge" d="M200 200 L${p(a0)} A160 160 0 0 1 ${p(a1)} Z" fill="${k.accent.hex}" />
              <g id="${S}-ticks" fill="${k.ink.hex}"></g>
              <g id="${S}-hand"><rect x="190" y="90" width="20" height="120" rx="10" fill="${k.ink.hex}" /></g>
              <rect x="194" y="62" width="12" height="148" rx="6" fill="${k.ink.hex}" />
              <circle cx="200" cy="200" r="20" fill="${k.ink.hex}" />
            </svg>
            <div class="t8" id="${S}-peak">${txt(c.sublabel ?? "Peak hour")}</div>
            <div class="t9 fit" id="${S}-10"><span class="cnt">${esc(c.value)}</span></div>
            <div id="${S}-week">${L.map((d, i) => `<span${i === day ? ' class="on"' : ""}>${esc(d)}</span>`).join("")}</div>
            ${c.note ? `<div class="t8" id="${S}-fav">${txt(c.note)}</div>` : ""}
          </div>`;
    },
    art: (c, S) => {
      $(`#${S}-ticks`).innerHTML = Array.from({ length: 12 }, (_, i) => `<rect x="196" y="48" width="8" height="${i % 3 ? 18 : 30}" rx="4" transform="rotate(${i * 30} 200 200)" />`).join("");
    },
    anim: (c, S, T, { tl, rise, spring, count }) => {
      const rot = (((hourOf(c) % 12) * 30 + 180) % 360) - 180;
      if (c.label) rise(`#${S}-lab`, T - 0.1, { y: 30 });
      tl.fromTo(`#${S}-clock`, { scale: 0, rotation: -200 }, { scale: 1, rotation: 0, duration: 0.55, ease: "back.out(1.6)" }, T - 0.15);
      tl.fromTo(`#${S}-hand`, { rotation: -200, svgOrigin: "200 200" }, { rotation: rot, svgOrigin: "200 200", duration: 0.8, ease: "back.out(1.4)" }, T);
      tl.fromTo(`#${S}-wedge`, { opacity: 0 }, { opacity: 1, duration: 0.1 }, T + 0.6);
      rise(`#${S}-peak`, T, { y: 40 });
      count(`#${S}-10 .cnt`, c.value, T + 0.05, 0.6, 1);
      spring(`#${S}-10`, T + 0.05, { s: 0.4, tO: "0% 60%" });
      spring(`#${S}-week span`, T + 0.3, { s: 0, st: 0.045, d: 0.35 });
      if (document.querySelector(`#${S}-week span.on`)) tl.fromTo(`#${S}-week span.on`, { scale: 1 }, { scale: 1.25, duration: 0.12, yoyo: true, repeat: 1, ease: "power2.out", immediateRender: false }, T + 0.75);
      if (c.note) rise(`#${S}-fav`, T + 0.55, { y: 30 });
    },
  };

  /* night: moon + stars, a late time, a row of dots with the lit ones at the end */
  TYPES.night = {
    colors: { bg: "black", accent: "lemon", ink: "white" }, fg: "light",
    css: (S, k, c) => {
      const n = c.ratio?.total ?? 0, sz = n > 15 ? Math.max(14, Math.floor((920 - (n - 1) * 8) / n)) : 50, gap = n > 15 ? 8 : 10;
      return `
      #${S} .bg { background: ${k.bg.css}; }
      #${S} .safe { color: ${k.ink.css}; }
      #${S}-moon { position: absolute; left: 620px; top: 330px; width: 300px; height: 300px; }
      #${S}-lab { font-size: 56px; margin-top: 30px; }
      #${S}-latest { font-size: 56px; margin-top: 300px; }
      #${S}-time { font-size: 210px; margin-top: 14px; white-space: nowrap; }
      #${S}-sq { display: flex; gap: ${gap}px; margin-top: 70px; }
      #${S}-sq i { width: ${sz}px; height: ${sz}px; border-radius: 50%; display: block; background: #3a3a3a; }
      #${S}-sq i.on { background: ${k.accent.css}; }
      #${S}-kick { font-size: 52px; margin-top: 30px; }`;
    },
    html: (c, S, k) => `
          <div id="${S}-stars"></div>
          <svg id="${S}-moon" viewBox="0 0 300 300"><path d="M210 30 A130 130 0 1 0 270 220 A110 110 0 1 1 210 30 Z" fill="${k.accent.hex}" /></svg>
          <div class="safe">
            ${c.label ? `<div class="t8" id="${S}-lab">${txt(c.label)}</div>` : ""}
            <div class="t8" id="${S}-latest">${txt(c.sublabel ?? "")}</div>
            <div class="t9 fit" id="${S}-time"><span class="cnt">${esc(c.value)}</span></div>
            ${c.ratio ? `<div id="${S}-sq"></div>` : ""}
            ${c.note ? `<div class="t8" id="${S}-kick">${txt(c.note)}</div>` : ""}
          </div>`,
    art: (c, S, k) => {
      seed = 7;
      let h = "";
      for (let i = 0; i < 26; i++) {
        const top = i < 8, x = top ? 560 + rnd() * 460 : rnd() * 1020, y = top ? 170 + rnd() * 120 : 1290 + rnd() * 580, z = 18 + rnd() * 34;
        h += `<svg class="st" viewBox="0 0 100 100" style="position:absolute;left:${x}px;top:${y}px;width:${z}px;height:${z}px;fill:${i % 5 ? "#fff" : k.accent.hex}"><path d="${SPARK}"/></svg>`;
      }
      $(`#${S}-stars`).innerHTML = h;
      if (c.ratio) { const n = c.ratio.total, on = c.ratio.on; $(`#${S}-sq`).innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i >= n - on ? "on" : ""}"></i>`).join(""); }
    },
    anim: (c, S, T, { tl, rise, spring, count, ex }) => {
      tl.fromTo(`#${S}-moon`, { rotation: -70, scale: 0.3, transformOrigin: "50% 50%" }, { rotation: 0, scale: 1, duration: 0.6, ease: "back.out(2)" }, T);
      tl.fromTo(`#${S}-stars .st`, { scale: 0, rotation: -90 }, { scale: 1, rotation: 0, duration: 0.3, ease: "back.out(3)", stagger: 0.02 }, T);
      rise(ex([`#${S}-lab`, `#${S}-latest`]), T, { y: 40 });
      spring(`#${S}-time`, T + 0.1, { s: 0.5, tO: "0% 60%" });
      count(`#${S}-time .cnt`, c.value, T + 0.1, 0.7, 0, "time");
      if (c.ratio) spring(`#${S}-sq i`, T + 0.3, { s: 0, st: Math.min(0.025, 0.4 / c.ratio.total), d: 0.22 });
      if (c.note) rise(`#${S}-kick`, T + 0.55, { y: 30 });
    },
  };

  /* streak-grid: checker frame, big number, one dot per day */
  TYPES["streak-grid"] = {
    colors: { bg: "black", accent: "green", ink: "black" }, fg: "light", face: "accent", transition: "blinds",
    css: (S, k, c) => {
      const n = c.cells ?? (parseInt(String(c.value).replace(/[^\d]/g, ""), 10) || 0), cols = Math.ceil(n / 7);
      const sz = cols > 21 ? Math.floor(920 / cols) - 4 : 34, gap = cols > 21 ? 4 : 8;
      return `
      #${S} .bg { background: ${k.bg.css}; }
      #${S}-frame { position: absolute; left: -240px; right: 0; bottom: 0; top: 150px; background: repeating-conic-gradient(${k.bg.css} 0 25%, var(--off) 0 50%) 0 0 / 80px 80px; }
      #${S}-inner { position: absolute; left: 60px; top: 160px; right: 60px; bottom: 60px; background: ${k.accent.css}; border-radius: 0; }
      #${S} .safe { color: ${k.ink.css}; }
      #${S}-lab { font-size: 56px; margin-top: 30px; }
      #${S}-num { font-size: 330px; margin-top: 10px; }
      #${S}-unit { font-size: 100px; margin-top: 0; }
      #${S}-cal { display: grid; grid-template-rows: repeat(7, ${sz}px); grid-auto-flow: column; grid-auto-columns: ${sz}px; gap: ${gap}px; margin-top: 50px; }
      #${S}-cal i { display: block; border-radius: 50%; background: ${k.ink.css}; }`;
    },
    html: (c, S) => `
          <div id="${S}-frame"></div>
          <div id="${S}-inner"></div>
          <div class="safe">
            ${c.label ? `<div class="t8" id="${S}-lab">${txt(c.label)}</div>` : ""}
            <div class="t9 fit" id="${S}-num" data-max="880"><span class="cnt">${esc(c.value)}</span></div>
            ${c.unit ? `<div class="t9 fit" id="${S}-unit" data-max="880">${txt(c.unit)}</div>` : ""}
            <div id="${S}-cal"></div>
          </div>`,
    art: (c, S) => {
      const n = c.cells ?? (parseInt(String(c.value).replace(/[^\d]/g, ""), 10) || 0);
      $(`#${S}-cal`).innerHTML = Array.from({ length: n }, () => "<i></i>").join("");
    },
    anim: (c, S, T, { tl, rise, count }) => {
      const n = c.cells ?? (parseInt(String(c.value).replace(/[^\d]/g, ""), 10) || 0);
      tl.fromTo(`#${S}-frame`, { x: 0, y: 0 }, { x: 80, y: 80, duration: 1.4, ease: "none" }, T);
      if (c.label) rise(`#${S}-lab`, T, { y: 30 });
      tl.fromTo(`#${S}-num`, { scale: 2.2, opacity: 0, transformOrigin: "0% 50%" }, { scale: 1, opacity: 1, duration: 0.4, ease: "power4.out" }, T + 0.02);
      count(`#${S}-num .cnt`, c.value, T + 0.02, 0.75);
      if (c.unit) rise(`#${S}-unit`, T + 0.15, { y: 40 });
      tl.fromTo(`#${S}-cal i`, { scale: 0 }, { scale: 1, duration: 0.16, ease: "back.out(3)", stagger: Math.min(0.0048, 0.6 / Math.max(1, n)) }, T + 0.22);
    },
  };

  /* calendar-day: a calendar page (month + day), a flower, the number for that day */
  TYPES["calendar-day"] = {
    colors: { bg: "orange", accent: "pink", ink: "black" }, fg: "dark",
    css: (S, k) => `
      #${S} .bg { background: ${k.bg.css}; }
      #${S} .safe { color: ${k.ink.css}; }
      #${S}-lab { font-size: 56px; margin-top: 30px; }
      #${S}-page { width: 330px; height: 370px; margin-top: 36px; background: ${k.ink.css}; border-radius: 30px; color: #fff; display: flex; flex-direction: column; align-items: center; overflow: hidden; }
      #${S}-page .m { font: 900 64px/1 "Figtree"; margin-top: 34px; letter-spacing: .02em; }
      #${S}-day { font: 900 230px/1 "Figtree"; letter-spacing: -0.05em; margin-top: 10px; }
      #${S}-num { font-size: 230px; margin-top: 46px; }
      #${S}-unit { font-size: 92px; margin-top: 0; }
      #${S}-kick { font-size: 52px; margin-top: 16px; }`,
    html: (c, S) => `
          <svg class="full" id="${S}-art" viewBox="0 0 1080 1920"></svg>
          <div class="safe">
            ${c.label ? `<div class="t8" id="${S}-lab">${txt(c.label)}</div>` : ""}
            <div id="${S}-page"><div class="m">${esc(c.month)}</div><div id="${S}-day"><span class="cnt">${esc(c.day)}</span></div></div>
            <div class="t9 fit" id="${S}-num"><span class="cnt">${esc(c.value)}</span></div>
            ${c.unit ? `<div class="t9 fit" id="${S}-unit">${txt(c.unit)}</div>` : ""}
            ${c.note ? `<div class="t8" id="${S}-kick">${txt(c.note)}</div>` : ""}
          </div>`,
    art: (c, S, k) => {
      $(`#${S}-art`).innerHTML = `<g id="${S}-fl">${flower(S, 830, 1560, 190, 230, k.accent.hex)}</g><polygon id="${S}-core" points="${burst(830, 1560, 12, 70, 38)}" fill="${k.ink.hex}" />`;
    },
    anim: (c, S, T, { tl, rise, spring, count, ex }) => {
      if (c.label) rise(`#${S}-lab`, T - 0.1, { y: 30 });
      tl.fromTo(`#${S}-page`, { rotationX: -90, transformPerspective: 900, transformOrigin: "50% 0%" }, { rotationX: 0, rotation: -4, duration: 0.5, ease: "back.out(1.8)" }, T - 0.05);
      count(`#${S}-day .cnt`, c.day, T, 0.4, 1);
      tl.fromTo(`.${S}-pet`, { attr: { r: 0 } }, { attr: { r: 230 }, duration: 0.5, ease: "back.out(1.7)", stagger: 0.06 }, T + 0.05);
      spring(`#${S}-core`, T + 0.3, { s: 0, r: 180, svgO: "830 1560" });
      tl.fromTo(`#${S}-num`, { x: 500, opacity: 0 }, { x: 0, opacity: 1, duration: 0.4, ease: "back.out(1.6)" }, T + 0.15);
      count(`#${S}-num .cnt`, c.value, T + 0.15, 0.65);
      rise(ex([`#${S}-unit`, `#${S}-kick`]), T + 0.3, { y: 40 });
    },
  };

  /* percent-ring: op-art rings, a disc with an arc for the percent */
  TYPES["percent-ring"] = {
    colors: { bg: "pink", ink: "black" }, fg: "dark",
    css: (S, k) => `
      #${S} .bg { background: ${k.bg.css}; }
      #${S}-top { position: absolute; left: 0; top: 0; width: 1080px; height: 150px; background: ${k.bg.css}; }
      #${S} .safe { color: ${k.ink.css}; }
      #${S}-lab { font-size: 56px; margin-top: 30px; background: ${k.ink.css}; color: #fff; padding: 12px 26px; border-radius: 999px; }
      #${S}-disc { position: absolute; left: 190px; top: 170px; width: 540px; height: 540px; }
      #${S}-disc svg { position: absolute; inset: 0; }
      #${S}-16 { position: absolute; left: 0; right: 0; top: 168px; text-align: center; font-size: 210px; color: ${k.ink.css}; }
      #${S}-kick { position: absolute; left: 0; right: 0; top: 760px; display: flex; justify-content: center; }
      #${S}-kick div { background: ${k.ink.css}; color: #fff; font-size: 54px; padding: 22px 34px; border-radius: 28px; text-align: center; }`,
    html: (c, S, k) => `
          <svg class="full" id="${S}-art" viewBox="0 0 1080 1920"></svg>
          <div id="${S}-top"></div>
          <div class="safe">
            ${c.label ? `<div class="t8" id="${S}-lab">${txt(c.label)}</div>` : ""}
            <div id="${S}-disc">
              <svg viewBox="0 0 540 540">
                <circle cx="270" cy="270" r="262" fill="${k.ink.hex}" />
                <circle cx="270" cy="270" r="250" fill="#f2f0ea" />
                <circle id="${S}-arc" cx="270" cy="270" r="214" fill="none" stroke="${k.ink.hex}" stroke-width="44" transform="rotate(-90 270 270)" stroke-dasharray="${k.dash} 1344.6" />
              </svg>
              <div class="t9" id="${S}-16"><span class="cnt">${esc(k.pct)}</span></div>
            </div>
            ${c.note ? `<div id="${S}-kick"><div class="t8">${txt(c.note)}</div></div>` : ""}
          </div>`,
    art: (c, S, k) => {
      $(`#${S}-art`).innerHTML = opart(`${S}o`, 540, 740, 60, 1400, k.ink.hex, k.bg.hex, 140, null);
    },
    anim: (c, S, T, { tl, rise, spring, count, k }) => {
      tl.fromTo(`#${S}o-cols`, { rotation: 0, svgOrigin: "540 740" }, { rotation: 24, svgOrigin: "540 740", duration: 1.45, ease: "none" }, T);
      tl.fromTo(`#${S}o-ra, #${S}o-rb`, { scale: 0.6, svgOrigin: "540 740" }, { scale: 1, svgOrigin: "540 740", duration: 0.5, ease: "back.out(1.5)" }, T);
      if (c.label) rise(`#${S}-lab`, T, { y: 30 });
      spring(`#${S}-disc`, T + 0.05, { s: 0, r: -60 });
      tl.fromTo(`#${S}-arc`, { attr: { "stroke-dasharray": "0 1344.6" } }, { attr: { "stroke-dasharray": `${k.dash} 1344.6` }, duration: 0.6, ease: "power2.out" }, T + 0.25);
      count(`#${S}-16 .cnt`, k.pct, T + 0.15, 0.65);
      if (c.note) spring(`#${S}-kick div`, T + 0.35, { s: 0.3, y: 40 });
    },
  };

  /* top-list: spiky frame with item 1's icon, tiles for items 2-4, numbered colour stripes */
  TYPES["top-list"] = {
    colors: { bg: "violet", accent: "black", ink: "lemon" }, fg: "light", foot: true,
    css: (S, k) => `
      #${S} .bg { background: ${k.bg.css}; }
      #${S}-title { position: absolute; left: 0; right: 0; top: 290px; text-align: center; color: ${k.ink.css}; font-size: 96px; z-index: 3; }
      #${S}-frame { position: absolute; left: 70px; top: 420px; width: 560px; height: 560px; }
      #${S}-frame svg { position: absolute; inset: 0; overflow: visible; }
      #${S} .tile { position: absolute; width: 214px; height: 214px; border: 12px solid; background: var(--off); display: flex; align-items: center; justify-content: center; }
      #${S} .tile svg { width: 120px; height: 120px; }
      #${S} .tile.tl2 { left: 714px; top: 420px; border-color: var(--green); }
      #${S} .tile.tl3 { left: 736px; top: 620px; border-color: var(--orange); }
      #${S} .tile.tl4 { left: 712px; top: 820px; border-color: var(--lemon); }
      #${S}-list { position: absolute; left: 80px; top: 996px; width: 640px; }
      #${S} .row { height: 58px; display: flex; align-items: center; color: var(--black); }
      #${S} .row .n { width: 70px; font: 900 72px/1 "Figtree"; letter-spacing: -0.04em; padding-left: 14px; margin-top: 6px; }
      #${S} .row .nm { font: 800 40px/1 "Figtree"; letter-spacing: -0.01em; white-space: nowrap; }
      #${S} .row.r1 { background: var(--pink); } #${S} .row.r2 { background: var(--green); } #${S} .row.r3 { background: var(--orange); } #${S} .row.r4 { background: var(--lemon); }
      #${S} .row.r5 { background: var(--black); color: #fff; }`,
    html: (c, S) => {
      const items = (c.items || []).slice(0, 5);
      return `
          <svg class="full" id="${S}-art" viewBox="0 0 1080 1920"></svg>
          <div class="t9" id="${S}-title">${txt(c.title)}</div>
          <div id="${S}-frame"><svg viewBox="0 0 560 560"></svg></div>
          ${items.slice(1, 4).map((_, i) => `<div class="tile tl${i + 2}" id="${S}-tl${i + 2}"></div>`).join("\n          ")}
          <div id="${S}-list">
            ${items.map((it, i) => `<div class="row r${i + 1}" id="${S}-r${i + 1}"><div class="n">${i + 1}</div><div class="nm fit" data-max="560">${esc(it.name ?? it)}</div></div>`).join("\n            ")}
          </div>`;
    },
    art: (c, S, k) => {
      const items = (c.items || []).slice(0, 5);
      $(`#${S}-art`).innerHTML = `<polygon id="${S}-sp" fill="${k.accent.hex}" points="1080,0 430,0 760,120 40,60 720,250 0,380 700,420 60,640 760,560 360,820 840,700 700,1080 900,880 940,1500 1000,1040 1080,1300" />`;
      const cx = 280, cy = 280, n = 18, R = 270, r = 205;
      let d = "";
      const pts = [];
      for (let q = 0; q < n; q++) {
        const a = -Math.PI / 2 + (q * 2 * Math.PI) / n;
        const sq = Math.pow(Math.pow(Math.abs(Math.cos(a)), 5) + Math.pow(Math.abs(Math.sin(a)), 5), -1 / 5);
        pts.push([cx + R * sq * Math.cos(a), cy + R * sq * Math.sin(a), a, sq]);
      }
      pts.forEach(([x, y, a, sq], q) => {
        const nx = pts[(q + 1) % n];
        const am = a + Math.PI / n, sqm = (sq + nx[3]) / 2;
        const qx = cx + r * sqm * Math.cos(am), qy = cy + r * sqm * Math.sin(am);
        d += (q === 0 ? `M${x.toFixed(1)} ${y.toFixed(1)} ` : "") + `Q${qx.toFixed(1)} ${qy.toFixed(1)} ${nx[0].toFixed(1)} ${nx[1].toFixed(1)} `;
      });
      const first = icon(items[0]?.icon);
      $(`#${S}-frame svg`).innerHTML = `<path d="${d}Z" fill="${C.off}" stroke="${C.pink}" stroke-width="12" stroke-linejoin="round" />
          <g transform="translate(150 150) scale(2.15)">${first.replace('<svg viewBox="0 0 120 120">', "").replace("</svg>", "")}</g>
          <use href="#spark" x="40" y="-10" width="70" height="70" fill="${C.green}" class="${S}-spk"/><use href="#spark" x="430" y="-20" width="80" height="80" fill="${C.pink}" class="${S}-spk"/>
          <use href="#spark" x="500" y="250" width="60" height="60" fill="${C.lemon}" class="${S}-spk"/><use href="#spark" x="60" y="480" width="70" height="70" fill="${C.lemon}" class="${S}-spk"/><use href="#spark" x="420" y="490" width="60" height="60" fill="${C.green}" class="${S}-spk"/>`;
      items.slice(1, 4).forEach((it, i) => { $(`#${S}-tl${i + 2}`).innerHTML = icon(it.icon); });
    },
    anim: (c, S, T, { tl, spring, B }) => {
      const nItems = Math.min(5, (c.items || []).length);
      tl.fromTo(`#${S}-sp`, { x: 700, opacity: 1 }, { x: 0, duration: 0.45, ease: "back.out(1.3)" }, T - 0.2);
      tl.fromTo(`#${S}-title`, { y: -120, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "back.out(2)" }, T - 0.05);
      spring(`#${S}-frame`, T + 0.05, { s: 0, r: -25, e: "back.out(1.8)" });
      spring(`.${S}-spk`, T + 0.3, { s: 0, r: 90, st: 0.05, d: 0.3 });
      if (nItems > 1) tl.fromTo(`#${S} .tile`, { x: 400, rotation: (i) => [30, -30, 30][i], opacity: 0 }, { x: 0, rotation: (i) => [4, -5, 3][i], opacity: 1, duration: 0.4, ease: "back.out(1.7)", stagger: 0.09 }, T + 0.15);
      if (nItems) tl.fromTo(`#${S} .row`, { x: -760 }, { x: 0, duration: 0.32, ease: "expo.out", stagger: nItems > 4 ? 0.17 : B * 0.5 }, T + 0.35);
    },
  };

  /* genre / statement: flat colour, big centred lines that snap in word by word */
  function linesOf(c) {
    if (Array.isArray(c.lines)) return c.lines;
    return String(c.value ?? "").split("\n");
  }
  const centred = (dflt) => ({
    colors: dflt, fg: "dark",
    css: (S, k, c) => `
      #${S} .bg { background: ${k.bg.css}; }
      #${S} .safe { color: ${k.ink.css}; justify-content: center; }
      #${S}-pre { font-size: 64px; }
      #${S}-g { font-size: ${c.size ?? 170}px; margin-top: 30px; }
      #${S}-g .w { display: inline-block; }`,
    html: (c, S) => `
          <div class="safe c">
            ${(c.label ?? c.pre) ? `<div class="t8" id="${S}-pre">${txt(c.label ?? c.pre)}</div>` : ""}
            <div class="t9" id="${S}-g">${linesOf(c).map((l) => `<span class="w">${esc(l)}</span>`).join("<br />")}</div>
          </div>`,
    art: () => {},
    anim: (c, S, T, { rise, spring, B }) => {
      if (c.label ?? c.pre) rise(`#${S}-pre`, T - 0.05, { y: 40 });
      spring(`#${S}-g .w`, T + 0.05, { s: 0, st: B * 0.5, e: "back.out(3)", d: 0.4 });
    },
  });
  TYPES.genre = centred({ bg: "sky", ink: "black" });
  TYPES.statement = centred({ bg: "green", ink: "black" });
  TYPES.statement.css = ((base) => (S, k, c) => base(S, k, { ...c, size: c.size ?? 130 }))(TYPES.statement.css);

  /* share-grid: title, role tag, 2x2 stat tiles */
  TYPES["share-grid"] = {
    colors: { bg: "black", ink: "white" }, fg: "light", foot: true, face: "bg", transition: "tiles",
    css: (S, k) => `
      #${S} .bg { background: ${k.bg.css}; }
      #${S} .safe { color: ${k.ink.css}; }
      #${S}-head { display: flex; align-items: flex-start; justify-content: space-between; width: 920px; }
      #${S}-title { font-size: 104px; }
      #${S}-logo { width: 116px; height: 116px; border-radius: 28px; display: block; }
      #${S}-logo.mk { background: var(--lemon); display: flex; align-items: center; justify-content: center; }
      #${S}-logo.mk svg { width: 72px; height: 72px; fill: var(--black); }
      #${S}-tag { margin-top: 30px; background: var(--lemon); color: var(--black); font: 900 44px/1 "Figtree"; padding: 18px 32px; border-radius: 999px; }
      #${S}-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; width: 920px; margin-top: 44px; }
      #${S} .stat { height: 300px; border-radius: 34px; padding: 30px 32px 28px; display: flex; flex-direction: column; justify-content: flex-end; color: var(--black); position: relative; overflow: hidden; }
      #${S} .stat .v { font: 900 110px/.9 "Figtree"; letter-spacing: -0.045em; white-space: nowrap; position: relative; }
      #${S} .stat .k { font: 800 44px/1 "Figtree"; margin-top: 12px; position: relative; }
      #${S} .stat svg { position: absolute; right: -40px; top: -40px; width: 200px; height: 200px; }
      #${S} .stat.s1 { background: var(--red); } #${S} .stat.s2 { background: var(--lemon); } #${S} .stat.s3 { background: var(--pink); } #${S} .stat.s4 { background: var(--green); }
      #${S}-tiles { position: absolute; inset: 0; z-index: 30; display: grid; grid-template-columns: repeat(6, 1fr); grid-template-rows: repeat(10, 1fr); }
      #${S}-tiles b { background: ${k.bg.css}; display: block; }`,
    html: (c, S) => `
          <svg class="full" id="${S}-art" viewBox="0 0 1080 1920"></svg>
          <div class="safe">
            <div id="${S}-head"><div class="t9" id="${S}-title">${txt(c.title ?? W.shareTitle)}</div>${W.logo ? `<img id="${S}-logo" src="assets/${esc(W.logo)}" alt="" />` : `<div id="${S}-logo" class="mk"><svg viewBox="0 0 100 100"><path d="${SPARK}"/></svg></div>`}</div>
            ${(c.tag ?? W.role) ? `<div id="${S}-tag">${txt(c.tag ?? W.role)}</div>` : ""}
            <div id="${S}-grid">
              ${(c.stats || []).slice(0, 4).map((s, i) => `<div class="stat s${i + 1}" id="${S}-s${i + 1}"><div class="v fit" data-max="418">${esc(s.value)}</div><div class="k">${txt(s.label)}</div></div>`).join("\n              ")}
            </div>
          </div>`,
    art: (c, S) => {
      (c.stats || []).slice(0, 4).forEach((_, i) => {
        const el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        el.setAttribute("viewBox", "0 0 200 200");
        el.innerHTML = `<polygon points="${burst(100, 100, 12, 96, 62, i * 0.3)}" fill="${[C.lemon, C.pink, C.orange, C.black][i]}" />`;
        $(`#${S}-s${i + 1}`).prepend(el);
      });
      $(`#${S}-art`).innerHTML = `<g id="${S}-fl">${flower(S, 170, 1440, 140, 170, C.pink)}</g><polygon id="${S}-core" points="${burst(170, 1440, 12, 56, 30)}" fill="${C.lemon}" /><use href="#spark" x="880" y="1400" width="110" height="110" fill="${C.lemon}" id="${S}-spk"/>`;
    },
    anim: (c, S, T, { tl, rise, spring, END }) => {
      rise([`#${S}-title`, `#${S}-logo`], T, { y: 50 });
      if (c.tag ?? W.role) spring(`#${S}-tag`, T + 0.1, { s: 0, r: -15, r2: -3 });
      spring(`#${S} .stat`, T + 0.15, { s: 0, r: -8, st: 0.1, e: "back.out(1.9)", d: 0.45 });
      tl.fromTo(`.${S}-pet`, { attr: { r: 0 } }, { attr: { r: 170 }, duration: 0.5, ease: "back.out(1.7)", stagger: 0.06 }, T + 0.3);
      spring(`#${S}-core`, T + 0.5, { s: 0, r: 180, svgO: "170 1440" });
      spring(`#${S}-spk`, T + 0.6, { s: 0, r: -90, svgO: "935 1455" });
      tl.fromTo(`#${S} .stat svg`, { rotation: 0 }, { rotation: 90, duration: END - T, ease: "none" }, T);
    },
  };

  // ---------- transitions (the incoming card's entry) ----------
  const TRANS = {
    cut: () => {},
    "wipe-up": (S, P, T, { tl }) => tl.fromTo(`#${S} > .cv`, { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.28, ease: "power3.inOut" }, T - 0.28),
    "push-left": (S, P, T, { tl }) => {
      tl.fromTo(`#${P} > .cv`, { x: 0 }, { x: -1080, duration: 0.3, ease: "expo.inOut" }, T - 0.3);
      tl.fromTo(`#${S} > .cv`, { x: 1080 }, { x: 0, duration: 0.3, ease: "expo.inOut" }, T - 0.3);
    },
    "cover-top": (S, P, T, { tl }) => tl.fromTo(`#${S} > .cv`, { y: -1920 }, { y: 0, duration: 0.32, ease: "power3.in" }, T - 0.32),
    iris: (S, P, T, { tl }) => tl.fromTo(`#${S} > .cv`, { clipPath: "circle(0% at 70% 25%)" }, { clipPath: "circle(130% at 70% 25%)", duration: 0.34, ease: "power2.in" }, T - 0.34),
    blinds: (S, P, T, { tl }) => {
      tl.fromTo(`#${S}-cv`, { opacity: 0 }, { opacity: 0, duration: 0.001 }, T - 0.31);
      tl.fromTo(`#${S}-blinds b`, { scaleY: 0, transformOrigin: "50% 0%" }, { scaleY: 1, duration: 0.24, ease: "power2.in", stagger: 0.006 }, T - 0.3);
      tl.fromTo(`#${S}-cv`, { opacity: 1 }, { opacity: 1, duration: 0.001, immediateRender: false }, T);
      tl.fromTo(`#${S}-blinds b`, { scaleY: 1, transformOrigin: "50% 100%" }, { scaleY: 0, transformOrigin: "50% 100%", duration: 0.2, ease: "power2.out", stagger: 0.008, immediateRender: false }, T);
    },
    diagonal: (S, P, T, { tl }) => tl.fromTo(`#${S} > .cv`, { clipPath: "polygon(0% 0%, 0% 0%, -40% 100%, -40% 100%)" }, { clipPath: "polygon(0% 0%, 140% 0%, 100% 100%, -40% 100%)", duration: 0.3, ease: "power3.inOut" }, T - 0.3),
    doors: (S, P, T, { tl }) => tl.fromTo(`#${S} > .cv`, { clipPath: "inset(0% 50% 0% 50%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.3, ease: "power3.inOut" }, T - 0.3),
    "zoom-swap": (S, P, T, { tl }) => {
      tl.fromTo(`#${P} > .cv`, { scale: 1 }, { scale: 0.7, duration: 0.3, ease: "power3.in" }, T - 0.3);
      tl.fromTo(`#${S} > .cv`, { scale: 0.15, rotation: -14 }, { scale: 1, rotation: 0, duration: 0.3, ease: "back.out(1.4)" }, T - 0.3);
    },
    tiles: (S, P, T, { tl }) => {
      tl.fromTo(`#${S} > .cv`, { opacity: 0 }, { opacity: 0, duration: 0.001 }, T - 0.41);
      tl.fromTo(`#${S}-tiles b`, { scale: 0 }, { scale: 1.02, duration: 0.14, ease: "power2.out", stagger: { amount: 0.24, grid: [10, 6], from: "center" } }, T - 0.4);
      tl.fromTo(`#${S} > .cv`, { opacity: 1 }, { opacity: 1, duration: 0.001, immediateRender: false }, T);
      tl.fromTo(`#${S}-tiles`, { opacity: 1 }, { opacity: 0, duration: 0.001, immediateRender: false }, T);
    },
  };

  // ---------- build ----------
  const cards = W.cards;
  const N = cards.length;
  let css = "";
  const ctxs = [];
  cards.forEach((c, idx) => {
    const S = `c${idx + 1}`;
    const sec = document.getElementById(S);
    let def = TYPES[c.type];
    if (!def) throw new Error(`unknown card type: ${c.type}`);
    if (def.variant) def = def.variant(c);
    const cc = c.colors || {};
    const bg = col(cc.bg, def.colors.bg);
    const k = {
      bg,
      accent: col(cc.accent, def.colors.accent || "black"),
      ink: col(cc.ink ?? (cc.bg ? inkFor(bg.hex) : def.colors.ink)),
    };
    if (c.type === "percent-ring") {
      const p = typeof c.percent === "number" ? c.percent : parseFloat(String(c.value));
      k.pct = c.value ?? `${p}%`;
      k.dash = ((p / 100) * 1344.6).toFixed(2);
    }
    const fgMode = c.chrome || (cc.bg ? (lum(bg.hex) < 0.37 ? "light" : "dark") : def.fg);
    const fg = fgMode === "dark" ? "#121212" : "#ffffff";
    css += def.css(S, k, c);
    const trans = c.transition || W.transitions[idx];
    let overlay = "";
    const face = def.face === "accent" ? k.accent.css : k.bg.css;
    if (trans === "blinds") {
      css += `\n      #${S}-blinds { position: absolute; inset: 0; z-index: 30; }\n      #${S}-blinds b { position: absolute; left: 0; width: 1080px; height: 193px; background: ${face}; display: block; }`;
      overlay = `<div id="${S}-blinds">${Array.from({ length: 10 }, (_, i) => `<b style="top:${i * 192}px"></b>`).join("")}</div>`;
    }
    if (trans === "tiles") {
      if (c.type !== "share-grid") css += `\n      #${S}-tiles { position: absolute; inset: 0; z-index: 30; display: grid; grid-template-columns: repeat(6, 1fr); grid-template-rows: repeat(10, 1fr); }\n      #${S}-tiles b { background: ${face}; display: block; }`;
      overlay = `<div id="${S}-tiles">${Array.from({ length: 60 }, () => "<b></b>").join("")}</div>`;
    }
    sec.innerHTML = `<div class="cv" id="${S}-cv"><div class="bg"></div>${def.html(c, S, k)}</div>${overlay}`;
    ctxs.push({ c, S, def, k, fg, trans, foot: c.footer ?? def.foot });
  });
  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  ctxs.forEach(({ c, S, def, k }) => def.art(c, S, k));

  // ---------- story chrome on every card ----------
  const brand = esc(W.brand);
  ctxs.forEach(({ S, fg, foot }, idx) => {
    const sec = document.getElementById(S);
    const i = idx + 1;
    const fgi = fg === "#ffffff" ? C.black : C.off;
    const barbg = fg === "#ffffff" ? "rgba(255,255,255,.38)" : "rgba(18,18,18,.25)";
    let bars = "";
    for (let q = 1; q <= N; q++) bars += `<i><b class="${q === i ? "cur" : ""}" style="${q > i ? "transform:scaleX(0)" : ""}"></b></i>`;
    const ch = document.createElement("div");
    ch.className = "chrome";
    ch.style.cssText = `--fg:${fg};--fgi:${fgi};--barbg:${barbg}`;
    ch.innerHTML = `<div class="bars">${bars}</div>
          <div class="wm"><span class="mark"><svg viewBox="0 0 100 100"><path d="${SPARK}"/></svg></span>${brand}</div>
          <div class="icons"><span><svg viewBox="0 0 24 24"><rect x="5" y="4" width="4.5" height="16" rx="1"/><rect x="14.5" y="4" width="4.5" height="16" rx="1"/></svg></span>
          <span><svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M16 8.5c1.5 1.8 1.5 5.2 0 7" fill="none" stroke-width="2.2" stroke-linecap="round"/><path d="M19 6c2.8 3.2 2.8 8.8 0 12" fill="none" stroke-width="2.2" stroke-linecap="round"/></svg></span>
          <span><svg viewBox="0 0 24 24"><path d="M5 5L19 19M19 5L5 19" stroke-width="2.6" stroke-linecap="round" fill="none"/></svg></span></div>`;
    sec.appendChild(ch);
    if (foot) {
      const f = document.createElement("div");
      f.className = "foot";
      f.innerHTML = `<div class="wm"><span class="mark"><svg viewBox="0 0 100 100"><path d="${SPARK}"/></svg></span>${brand}</div>${W.url ? `<div class="url">${esc(W.url)}</div>` : ""}`;
      sec.querySelector(".cv").appendChild(f);
    }
  });

  // ---------- shrink text that would overflow its column (never grows; no-op when it fits) ----------
  function fitAll() {
    $$(".fit").forEach((el) => {
      if (!el.dataset.fs) el.dataset.fs = getComputedStyle(el).fontSize;
      el.style.fontSize = "";
      el.style.whiteSpace = "nowrap";
      const max = +el.dataset.max || 920;
      let fs = parseFloat(el.dataset.fs);
      let guard = 0;
      while (el.scrollWidth > max && el.offsetWidth >= 0 && guard++ < 60) { fs *= 0.96; el.style.fontSize = fs + "px"; }
    });
  }
  // measure the natural width: fit elements must not stretch to their column
  const fitCss = document.createElement("style");
  fitCss.textContent = ".fit { width: max-content; }";
  document.head.appendChild(fitCss);
  fitAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);

  // ---------- timeline ----------
  const B = W.timing.B;
  const T = W.timing.T;
  const END = W.timing.END;
  const NEXT = [...T.slice(1), END];
  const tl = gsap.timeline({ paused: true });
  const setText = (sel, s) => $$(sel).forEach((e) => (e.textContent = s));
  const ex = (arr) => arr.filter((s) => document.querySelector(s));
  function count(sel, value, at, dur, from = 0, mode) {
    if (!document.querySelector(sel)) return;
    const sp = numSpec(value, mode);
    if (!sp) return;
    const fmt = sp.fmt, to = sp.to;
    from = sp.from || from;
    const o = { v: from };
    tl.fromTo(o, { v: from }, { v: from, duration: 0.001, onUpdate: () => setText(sel, fmt(o.v)) }, at - 0.3);
    tl.fromTo(o, { v: from }, { v: to, duration: dur || 0.7, ease: "power2.out", onUpdate: () => setText(sel, fmt(o.v)), onComplete: () => setText(sel, fmt(to)) }, at);
  }
  const spring = (sel, at, o = {}) => {
    const org = o.svgO ? { svgOrigin: o.svgO } : { transformOrigin: o.tO ?? "50% 50%" };
    return tl.fromTo(sel, { scale: o.s ?? 0, rotation: o.r ?? 0, y: o.y ?? 0, x: o.x ?? 0, opacity: o.o ?? 1, ...org }, { scale: 1, rotation: o.r2 ?? 0, y: 0, x: 0, opacity: 1, ...org, duration: o.d ?? 0.5, ease: o.e ?? "back.out(2.4)", stagger: o.st ?? 0 }, at);
  };
  const rise = (sel, at, o = {}) => tl.fromTo(sel, { y: o.y ?? 70, x: o.x ?? 0, opacity: 0 }, { y: 0, x: 0, opacity: 1, duration: o.d ?? 0.34, ease: o.e ?? "power3.out", stagger: o.st ?? 0.07 }, at);

  // progress bar: current segment fills across its card
  ctxs.forEach(({ S }, idx) => {
    tl.fromTo(`#${S} .bars b.cur`, { scaleX: 0 }, { scaleX: 1, duration: NEXT[idx] - T[idx], ease: "none" }, T[idx]);
  });

  ctxs.forEach(({ c, S, def, k, trans }, idx) => {
    if (idx > 0) (TRANS[trans] || TRANS.cut)(S, `c${idx}`, T[idx], { tl });
    def.anim(c, S, T[idx], { tl, spring, rise, count, ex, B, END, k });
  });

  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
  tl.seek(0);
})();
