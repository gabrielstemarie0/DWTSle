(() => {
  const C = window.CELEBS, POOL = window.POOL;
  const $ = (id) => document.getElementById(id);
  const input = $("guess"), list = $("options"), grid = $("grid"), statusEl = $("status");
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, "");

  const PH = window.PHOTOS || {};
  function avatar(n) {
    const src = PH[n];
    if (src) { const i = document.createElement("img"); i.className = "av"; i.src = src; i.alt = ""; i.loading = "lazy"; return i; }
    const s = document.createElement("span"); s.className = "av ini";
    s.textContent = n.split(" ").map((w) => w[0]).slice(0, 2).join(""); return s;
  }

  // ----- state -----
  const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const hash = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  let mode = "daily", answer, guesses = [], done = false, hints = { pro: false, ini: false };
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  function dailyAnswer() { return C[POOL[hash("ballroomdle-" + dayKey()) % POOL.length]]; }

  function start(m) {
    mode = m;
    guesses = []; done = false; hints = { pro: false, ini: false }; $("end").hidden = true;
    grid.querySelectorAll(".row:not(.head)").forEach((r) => r.remove());
    statusEl.textContent = "";
    if (m === "daily") {
      answer = dailyAnswer();
      const saved = store.get("bd-daily");
      if (saved && saved.day === dayKey()) { hints = Object.assign(hints, saved.hints || {}); saved.names.map((n) => C.find((c) => c.n === n)).filter(Boolean).forEach((c) => addGuess(c, false)); }
    } else {
      answer = C[POOL[Math.floor(Math.random() * POOL.length)]];
    }
    updateHints(); updateBar();
  }

  // ----- comparison -----
  // flip: for Finish, 1st place is the top of the list, so a lower answer number means "up"
  function num(g, a, close, flip) {
    const cls = g === a ? "g" : Math.abs(g - a) <= close ? "y" : "n";
    const up = flip ? g > a : g < a, down = flip ? g < a : g > a;
    return { cls, text: g + (up ? " ▲" : down ? " ▼" : ""), num: true, v: g, dir: up ? "up" : down ? "down" : "", flip: !!flip };
  }
  function compare(g) {
    const shared = g.p.filter((x) => answer.p.includes(x)).length;
    const same = g.p.length === answer.p.length && shared === g.p.length;
    return [
      { cls: g.n === answer.n ? "g" : "n", text: g.n, name: true },
      num(g.s, answer.s, 2),
      { cls: same ? "g" : shared ? "y" : "n", text: g.p.join(" / ") },
      { cls: g.g === answer.g ? "g" : "n", text: g.g },
      num(g.a, answer.a, 5),
      num(g.pl, answer.pl, 2, true),
      { cls: g.sn === answer.sn ? "g" : "n", text: g.sn },
    ];
  }
  function addGuess(g, animate = true) {
    guesses.push(g);
    updateHints(); updateBar();
    const row = document.createElement("div"); row.className = "row";
    compare(g).forEach((c, i) => {
      const d = document.createElement("div");
      d.className = c.cls + (c.name ? " name" : "") + (animate ? " flip" : "");
      d.style.setProperty("--i", i);
      if (c.name) { d.appendChild(avatar(g.n)); const t = document.createElement("span"); t.textContent = c.text; d.appendChild(t); }
      else d.textContent = c.text;
      row.appendChild(d);
    });
    grid.querySelector(".head").after(row);
    if (g === answer) finish(true);
  }
  function emoji(g) { return compare(g).slice(1).map((c) => ({ g: "🟩", y: "🟨", n: "⬜" })[c.cls]).join(""); }

  function finish(won) {
    done = true; $("end").hidden = false; updateHints();
    // daily streak, read by The Daily Station's Originals page (same site, same storage)
    if (mode === "daily") {
      const st = store.get("bd-stats") || { last: null, streak: 0 };
      if (st.last !== dayKey()) {
        const y = new Date(); y.setDate(y.getDate() - 1);
        const yKey = `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`;
        st.streak = st.last === yKey ? st.streak + 1 : 1; st.last = dayKey(); store.set("bd-stats", st);
      }
    }
    $("end-title").textContent = won ? "You found them!" : "";
    $("end-text").textContent = `${answer.n}: season ${answer.s}, finished ${answer.pl === 1 ? "1st (Mirrorball champion)" : "#" + answer.pl}. Solved in ${guesses.length} guess${guesses.length === 1 ? "" : "es"}.`;
    input.disabled = true;
  }

  // ----- answer bar: the best-known answer per category, built from every guess -----
  const BAR = [
    { i: 1, label: "Season", num: true }, { i: 2, label: "Known as" }, { i: 3, label: "Gender" },
    { i: 4, label: "Age", num: true }, { i: 5, label: "Finish", num: true }, { i: 6, label: "Premiere" },
  ];
  const RANK = { g: 3, y: 2, n: 1 };
  function chip(cls, text, extra) {
    const c = document.createElement("div"); c.className = "chip " + cls + (extra ? " " + extra : ""); c.textContent = text; return c;
  }
  function updateBar() {
    const box = $("bar-rows"); if (!box) return; box.innerHTML = "";
    const cmp = guesses.map(compare);
    BAR.forEach((b) => {
      const row = document.createElement("div"); row.className = "brow";
      const lab = document.createElement("div"); lab.className = "blabel"; lab.textContent = b.label; row.appendChild(lab);
      const val = document.createElement("div"); val.className = "bval"; row.appendChild(val);
      const cells = cmp.map((c) => c[b.i]);
      if (!cells.length) val.appendChild(chip("empty", "?"));
      else if (!b.num) {
        let best = cells[0]; cells.forEach((c) => { if (RANK[c.cls] >= RANK[best.cls]) best = c; });
        if (best.cls === "n") {   // nothing matched yet: list what is ruled out
          const out = [...new Set(cells.flatMap((c) => c.text.split(" / ")))];
          val.appendChild(chip("n", "Not " + out.slice(0, 3).join(", ") + (out.length > 3 ? " +" + (out.length - 3) : ""), "small"));
        } else val.appendChild(chip(best.cls, best.text));
      } else {
        const exact = cells.find((c) => c.cls === "g");
        if (exact) val.appendChild(chip("g", String(exact.v)));
        else if (cells.length === 1) val.appendChild(chip(cells[0].cls, cells[0].text));
        else {
          const flip = cells[0].flip;
          // guesses whose arrow points down sit above the answer, arrow up sit below it
          const above = cells.filter((c) => c.dir === "down").sort((x, y) => (flip ? y.v - x.v : x.v - y.v))[0];
          const below = cells.filter((c) => c.dir === "up").sort((x, y) => (flip ? x.v - y.v : y.v - x.v))[0];
          const f = document.createElement("div"); f.className = "frac";
          f.appendChild(above ? chip(above.cls, above.text) : chip("empty", "?"));
          const line = document.createElement("div"); line.className = "fline"; f.appendChild(line);
          f.appendChild(below ? chip(below.cls, below.text) : chip("empty", "?"));
          val.appendChild(f);
        }
      }
      box.appendChild(row);
    });
    const hb = $("bar-hints"); hb.innerHTML = "";
    const lines = [];
    if (hints.pro) lines.push(["Pro partner", answer.pro]);
    if (hints.ini) lines.push(["Initials", initials(answer.n)]);
    lines.forEach(([k, v]) => { const d = document.createElement("div"); d.className = "bh"; d.innerHTML = "<span></span><strong></strong>"; d.firstChild.textContent = k; d.lastChild.textContent = v; hb.appendChild(d); });
    hb.hidden = !lines.length;
  }

  // ----- hints -----
  const PRO_AT = 5, INI_AT = 10;
  function initials(n) {
    const words = n.replace(/"[^"]*"/g, " ").replace(/\./g, ". ").trim().split(/\s+/).filter(Boolean);
    return words.map((w) => Array.from(w)[0].toUpperCase() + ".").join(" ");
  }
  function saveDaily() { if (mode === "daily") store.set("bd-daily", { day: dayKey(), names: guesses.map((x) => x.n), hints, done }); }
  function paintHint(btn, shown, at, label, value) {
    const left = at - guesses.length;
    btn.classList.toggle("on", shown); btn.classList.toggle("ready", !shown && left <= 0 && !done);
    if (shown) { btn.disabled = true; btn.innerHTML = `<span>${label}</span><strong></strong>`; btn.querySelector("strong").textContent = value; }
    else if (left > 0) { btn.disabled = true; btn.innerHTML = `<span>${label} hint</span><small>unlocks in ${left} guess${left === 1 ? "" : "es"}</small>`; }
    else { btn.disabled = done; btn.innerHTML = `<span>${label} hint</span><small>${done ? "game over" : "tap to reveal"}</small>`; }
  }
  function updateHints() {
    if (typeof updateBar === "function") updateBar();
    paintHint($("hint-pro"), hints.pro, PRO_AT, "Pro partner", answer.pro);
    paintHint($("hint-ini"), hints.ini, INI_AT, "Initials", initials(answer.n));
  }
  $("hint-pro").addEventListener("click", () => { if (guesses.length >= PRO_AT && !done) { hints.pro = true; updateHints(); saveDaily(); } });
  $("hint-ini").addEventListener("click", () => { if (guesses.length >= INI_AT && !done) { hints.ini = true; updateHints(); saveDaily(); } });

  // ----- autocomplete -----
  let matches = [], sel = -1;
  function render() {
    const q = norm(input.value.trim());
    const used = new Set(guesses.map((g) => g.n));
    matches = q ? C.filter((c) => !used.has(c.n) && norm(c.n).includes(q))
      .sort((a, b) => (norm(a.n).startsWith(q) ? 0 : 1) - (norm(b.n).startsWith(q) ? 0 : 1) || a.n.localeCompare(b.n)).slice(0, 8) : [];
    list.innerHTML = ""; sel = matches.length ? 0 : -1;
    matches.forEach((m, i) => {
      const li = document.createElement("li"); li.setAttribute("role", "option"); li.setAttribute("aria-selected", i === sel);
      li.innerHTML = `<span class="who"><b></b></span><small>S${m.s}</small>`; li.querySelector(".who").prepend(avatar(m.n)); li.querySelector("b").textContent = m.n;
      li.addEventListener("mousedown", (e) => { e.preventDefault(); submit(m); });
      list.appendChild(li);
    });
    list.hidden = !matches.length; input.setAttribute("aria-expanded", !list.hidden);
  }
  function highlight(d) {
    if (!matches.length) return; sel = (sel + d + matches.length) % matches.length;
    [...list.children].forEach((li, i) => li.setAttribute("aria-selected", i === sel));
  }
  function submit(g) {
    if (done || !g) { if (!g) statusEl.textContent = "Pick a name from the list."; return; }
    input.value = ""; render(); statusEl.textContent = "";
    addGuess(g);
    if (mode === "daily") saveDaily();
  }
  input.addEventListener("input", render);
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); highlight(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); highlight(-1); }
    else if (e.key === "Escape") { list.hidden = true; }
  });
  input.addEventListener("blur", () => setTimeout(() => (list.hidden = true), 100));
  $("guess-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = norm(input.value.trim());
    const exact = C.find((c) => norm(c.n) === q && !guesses.includes(c));
    submit(exact || matches[sel]);
  });

  // ----- buttons -----
  $("share").addEventListener("click", async () => {
    const text = `DWTStardles ${mode === "daily" ? dayKey() : "(practice)"} ${guesses.length} guesses\n` + [...guesses].map(emoji).join("\n") + "\nthedailystation.com/dwtstardles";
    try { await navigator.clipboard.writeText(text); statusEl.textContent = "Copied!"; } catch { statusEl.textContent = text; }
  });

  // ----- logo mirror ball: curved facets, slowly turning (same drawing as the game card) -----
  // Mirror ball drawn from curved facets (option A, "Classic mirror"). Shared by the game logo and the game card.
  const MB_TAU = Math.PI * 2;
  function mbHash(i, j, s) { let h = (i * 374761393 + j * 668265263 + (s || 0) * 2147483647) >>> 0; h = (h ^ (h >>> 13)) * 1274126177 >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
  function mbHex(h) { return [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)); }
  function mbMix(a, b, t) { return a.map((v, i) => v + (b[i] - v) * t); }
  function mbRgb(c) { return "rgb(" + c.map((v) => Math.max(0, Math.min(255, v | 0))).join(",") + ")"; }
  function mbStar(ctx, x, y, r, color, glow) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = color; if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = r * 1.2; }
    ctx.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 - Math.PI / 2, rr = k % 2 ? r * 0.2 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function mbTile(i, j, d) {
    const n = mbHash(i, j, 0);
    let c = mbMix(mbHex("#5b6280"), mbHex("#f6f8ff"), Math.min(1, d * 1.15));
    c = mbMix(c, n > 0.5 ? mbHex("#9fb4ff") : mbHex("#ffe2a8"), 0.18 * n);
    return c.map((v) => v * (0.82 + 0.3 * mbHash(i, j, 3)));
  }
  // o: { rows, cols, rot, tilt, maxGlints }
  function mbBall(ctx, cx, cy, R, o) {
    const tilt = o.tilt == null ? 0.32 : o.tilt, rot = o.rot || 0, rows = o.rows, cols = o.cols;
    const Lv = [-0.55, 0.62, 0.56], Ln = Math.hypot(Lv[0], Lv[1], Lv[2]), L = Lv.map((x) => x / Ln);
    const P = (lat, lon) => {
      const x = Math.cos(lat) * Math.sin(lon), y = Math.sin(lat), z = Math.cos(lat) * Math.cos(lon);
      return [x, y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)];
    };
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, MB_TAU); ctx.clip();
    ctx.fillStyle = "#0a0a12"; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    const glints = [];
    for (let i = 0; i < rows; i++) {
      const la0 = -Math.PI / 2 + Math.PI * i / rows, la1 = -Math.PI / 2 + Math.PI * (i + 1) / rows;
      for (let j = 0; j < cols; j++) {
        const lo0 = MB_TAU * j / cols + rot, lo1 = MB_TAU * (j + 1) / cols + rot;
        const c = [P(la0, lo0), P(la0, lo1), P(la1, lo1), P(la1, lo0)];
        const m = P((la0 + la1) / 2, (lo0 + lo1) / 2); if (m[2] <= 0) continue;
        const dif = Math.max(0, m[0] * L[0] + m[1] * L[1] + m[2] * L[2]);
        ctx.beginPath();
        c.forEach((p, k) => { const x = m[0] + (p[0] - m[0]) * 0.9, y = m[1] + (p[1] - m[1]) * 0.9, X = cx + R * x, Y = cy - R * y; k ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
        ctx.closePath(); ctx.fillStyle = mbRgb(mbTile(i, j, dif)); ctx.fill();
        const spec = Math.pow(dif, 12);
        if (spec > 0.35 || (mbHash(i, j, 9) > 0.93 && dif > 0.35)) glints.push([cx + R * m[0], cy - R * m[1], spec]);
      }
    }
    const gr = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.05, cx, cy, R);
    gr.addColorStop(0, "rgba(255,255,255,.4)"); gr.addColorStop(0.35, "rgba(255,255,255,0)"); gr.addColorStop(0.8, "rgba(0,0,0,.08)"); gr.addColorStop(1, "rgba(0,0,0,.55)");
    ctx.fillStyle = gr; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R); ctx.restore();
    ctx.save(); ctx.lineWidth = Math.max(1, R * 0.025); ctx.strokeStyle = "rgba(255,255,255,.55)";
    ctx.beginPath(); ctx.arc(cx, cy, R - ctx.lineWidth / 2, Math.PI * 0.95, Math.PI * 1.55); ctx.stroke(); ctx.restore();
    glints.slice(0, o.maxGlints == null ? 9 : o.maxGlints).forEach(([x, y, s]) => mbStar(ctx, x, y, R * (0.07 + 0.1 * Math.min(1, s)), "#fff", "#fff"));
  }

  (function logoBall() {
    const el = document.querySelector(".logo .mball"); if (!el) return;
    const cv = document.createElement("canvas"); el.appendChild(cv);
    const ctx = cv.getContext("2d");
    const still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function size() { const w = el.getBoundingClientRect().width || 40, s = Math.ceil(w * Math.max(2, window.devicePixelRatio || 1)); if (cv.width !== s) { cv.width = cv.height = s; } }
    function draw(t) {
      size(); const s = cv.width; ctx.clearRect(0, 0, s, s);
      mbBall(ctx, s / 2, s / 2, s / 2 - 1, { rows: 10, cols: 16, rot: 0.2 + (still ? 0 : t / 22000 * MB_TAU), maxGlints: 2 });
    }
    draw(0);
    if (!still) { let last = 0; const loop = (t) => { if (t - last > 33) { last = t; draw(t); } requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
    if (window.ResizeObserver) new ResizeObserver(() => draw(performance.now())).observe(el);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => draw(performance.now()));
  })();

  // ----- marquee: a continuous string of bulbs around the guess bar -----
  const NS = "http://www.w3.org/2000/svg";
  function drawMarquee() {
    const form = $("guess-form"); if (!form) return;
    let svg = form.querySelector(".marquee");
    if (!svg) { svg = document.createElementNS(NS, "svg"); svg.setAttribute("class", "marquee"); svg.setAttribute("aria-hidden", "true"); svg.appendChild(document.createElementNS(NS, "rect")); form.prepend(svg); }
    const w = form.clientWidth, h = form.clientHeight, inset = 11, rw = w - inset * 2, rh = h - inset * 2, r = rh / 2;  // padding-box size: concentric with the pill-shaped frame
    const perimeter = 2 * (rw - rh) + Math.PI * rh, count = Math.max(8, Math.round(perimeter / 15));
    svg.setAttribute("width", w); svg.setAttribute("height", h); svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    const rect = svg.firstChild;
    rect.setAttribute("x", inset); rect.setAttribute("y", inset); rect.setAttribute("width", rw); rect.setAttribute("height", rh); rect.setAttribute("rx", r);
    rect.setAttribute("stroke-width", 9); rect.setAttribute("stroke-dasharray", `0 ${perimeter / count}`);
  }
  drawMarquee();
  if (window.ResizeObserver) new ResizeObserver(drawMarquee).observe($("guess-form")); else window.addEventListener("resize", drawMarquee);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawMarquee);

  start("daily"); updateHints();
})();
