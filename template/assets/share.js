/* Share grid stills (4:5 feed, 16:9 landscape) from window.WRAPPED. Same look as the last card of the video. */
(function () {
  const W = window.WRAPPED, SH = window.SHARE;
  const C = { lemon: "#f4ff46", pink: "#f573c8", orange: "#ff8a1f", black: "#121212" };
  const SPARK = "M50 0 C54 34 66 46 100 50 C66 54 54 66 50 100 C46 66 34 54 0 50 C34 46 46 34 50 0Z";
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const txt = (s) => esc(s).replace(/\n/g, "<br/>");
  function burst(cx, cy, n, R, r, rot = 0) {
    const p = [];
    for (let k = 0; k < n * 2; k++) {
      const a = rot + (k * Math.PI) / n, rr = k % 2 ? r : R;
      p.push((cx + rr * Math.cos(a)).toFixed(1) + "," + (cy + rr * Math.sin(a)).toFixed(1));
    }
    return p.join(" ");
  }
  const L = {
    "4x5": { w: 1080, h: 1350, fl: [990, 1090, 70, 90], max: 418, logoFirst: false,
      css: `.grid{position:absolute;left:80px;top:440px;width:920px} .stat{height:300px} #t{position:absolute;left:80px;top:80px} .tag{position:absolute;left:80px;top:316px} .logo{position:absolute;right:80px;top:80px;width:120px;height:120px} .fwm{left:80px;bottom:56px} .url{right:80px;bottom:68px}` },
    "16x9": { w: 1600, h: 900, fl: [600, 690, 50, 65], max: 363, logoFirst: true,
      css: `.grid{position:absolute;left:720px;top:70px;width:810px} .stat{height:330px} .stat .v{font-size:100px} #t{position:absolute;left:80px;top:220px;font-size:112px} .tag{position:absolute;left:80px;top:470px} .logo{position:absolute;left:80px;top:70px;width:110px;height:110px} .fwm{left:80px;bottom:60px} .url{right:70px;bottom:22px;font-size:30px}` },
  }[SH];
  const share = W.share;
  const st = document.createElement("style");
  st.textContent = L.css + ` .logo.mk{background:var(--lemon);display:flex;align-items:center;justify-content:center} .logo.mk svg{width:62%;height:62%;fill:var(--black)}`;
  document.head.appendChild(st);
  const [cx, cy, d, r] = L.fl;
  const circ = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => `<circle cx="${cx + sx * d}" cy="${cy + sy * d}" r="${r}"/>`).join("");
  const sc = +((0.9 * r) / 150).toFixed(2);
  const art = `<svg style="position:absolute;left:0;top:0" width="${L.w}" height="${L.h}" viewBox="0 0 ${L.w} ${L.h}"><g fill="#f573c8">${circ}</g><path d="${SPARK}" fill="#f4ff46" transform="translate(${cx - Math.trunc((45 * r) / 150)} ${cy - Math.trunc((45 * r) / 150)}) scale(${sc})"/></svg>`;
  const title = `<div class="title" id="t">${txt(share.title)}</div>`;
  const logo = W.logo ? `<img class="logo" src="assets/${esc(W.logo)}" alt=""/>` : `<div class="logo mk"><svg viewBox="0 0 100 100"><path d="${SPARK}"/></svg></div>`;
  const tag = share.tag ? `<div class="tag">${txt(share.tag)}</div>` : "";
  const stats = (share.stats || []).slice(0, 4).map((s, i) =>
    `<div class="stat" id="s${i + 1}"><svg viewBox="0 0 200 200"><polygon points="${burst(100, 100, 12, 96, 62, i * 0.3)}" fill="${[C.lemon, C.pink, C.orange, C.black][i]}"/></svg><div class="v">${esc(s.value)}</div><div class="k">${txt(s.label)}</div></div>`).join("\n");
  const foot = `<div class="fwm"><span class="mark"><svg viewBox="0 0 100 100"><path d="${SPARK}"/></svg></span>${esc(W.brand)}</div>${W.url ? `<div class="url">${esc(W.url)}</div>` : ""}`;
  document.getElementById("root").innerHTML = art + (L.logoFirst ? logo + title : title + logo) + tag + `<div class="grid">${stats}</div>` + foot;
  // shrink a stat value only if it would overflow its tile
  function fit() {
    document.querySelectorAll(".stat .v").forEach((el) => {
      el.style.fontSize = "";
      el.style.width = "max-content";
      let fs = parseFloat(getComputedStyle(el).fontSize), g = 0;
      while (el.scrollWidth > L.max && g++ < 60) { fs *= 0.96; el.style.fontSize = fs + "px"; }
      el.style.width = "";
    });
  }
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();
