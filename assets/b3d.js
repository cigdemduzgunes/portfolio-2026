/* Portfolio v2 · real-time building model as a scroll chapter.
   Desktop: pinned; scroll moves the camera block → aerial → street, sweeps the floor bands, then opens the unit plans.
   Phone / reduced motion: no pin; view buttons, tap a floor, unit tabs. Viewer: /assets/js/building3d/viewer.js */
import { lerpView } from "./js/building3d/tween.js";

const sec = document.querySelector("[data-b3d]");
if (sec) init();

function init() {
  const { gsap, ScrollTrigger } = window;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $$ = (s) => [...sec.querySelectorAll(s)];
  const steps = $$(".b3d-steps li"), tabs = $$(".b3d-tabs button"), figs = $$(".b3d-u");
  let api = null, p = 0, scripted = false, unit = -1, plateOn = false;

  function setUnit(i) {
    if (i === unit) return; unit = i;
    tabs.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    figs.forEach((f, k) => f.classList.toggle("is-on", k === i));
  }
  tabs.forEach((b, k) => b.addEventListener("click", () => setUnit(k)));
  setUnit(0);
  sec.addEventListener("b3d:floor", (e) => sec.classList.toggle("has-floor", e.detail >= 0));

  // Stage B: the approach is pre-rendered in Unreal (121 frames). Its last frame is the model's street view, pixel for pixel,
  // so the floors and unit plans stay on that render: a floor ID map (floors.png, from the web model's own camera) gives the
  // highlight and the hit test. The real-time model only shows once someone drags to turn the building (or, on a phone, picks a view).
  const seqC = sec.querySelector(".b3d-seq"), seqImg = [];
  let seqN = seqC ? +seqC.dataset.n : 0, box = [0, 0, 1600, 900], manual = false;
  const fText = sec.querySelector(".b3d-floor");
  let seqOn = false, seqT = 0, seqShift = 0, seqFloor = -1, turned = false, ids = null, idW = 0, idH = 0;
  const hl = new Map();
  function seqLoad(small) {
    if (!seqC || seqImg.length) return;
    // phones get 61 frames cropped to the 4:5 middle of the frame (3 MB instead of 15); box = that crop in 1600x900 space
    const ds = seqC.dataset, base = small ? ds.seqPhone : ds.seq, pad = (i) => String(i).padStart(3, "0");
    if (small) { seqN = +ds.nPhone; box = ds.boxPhone.split(" ").map(Number); }
    const order = [seqN - 1, 0]; for (let s = 32; s >= 1; s >>= 1) for (let i = 0; i < seqN; i += s) order.push(i); // coarse to fine
    const seen = new Set();
    order.forEach((i) => { if (seen.has(i)) return; seen.add(i); const im = new Image(); im.decoding = "async"; im.src = base + pad(i) + ".webp"; im.onload = () => { if (!seqOn) { seqOn = true; sec.classList.add("has-seq"); if (api && !turned) api.pick(false); } seqDraw(true); }; seqImg[i] = im; });
    const m = new Image(); m.src = seqC.dataset.seq.replace(/a$/, "floors.png");
    m.onload = () => { const c = document.createElement("canvas"); idW = c.width = m.naturalWidth; idH = c.height = m.naturalHeight; const g = c.getContext("2d"); g.drawImage(m, 0, 0); const d = g.getImageData(0, 0, idW, idH).data; ids = new Uint8Array(idW * idH); for (let k = 0; k < ids.length; k++) ids[k] = Math.round(d[k * 4] / 20); seqDraw(true); };
  }
  function highlight(f) { // offscreen canvas: floor f tinted --mark, same size as the ID map
    if (hl.has(f)) return hl.get(f);
    const c = document.createElement("canvas"); c.width = idW; c.height = idH; const g = c.getContext("2d"), im = g.createImageData(idW, idH), d = im.data;
    for (let k = 0; k < ids.length; k++) if (ids[k] === f + 1) { d[k * 4] = 0x9c; d[k * 4 + 1] = 0x4a; d[k * 4 + 2] = 0x2f; d[k * 4 + 3] = 135; }
    g.putImageData(im, 0, 0); hl.set(f, c); return c;
  }
  function fit() { // cover transform of a 16:9 frame into the canvas, shifted left by seqShift of the width (unit plate)
    // seqShift 0..1 slides the building (centre x = 835 in the end frame) to the middle of the 42% the unit sheet leaves free
    const W = seqC.width, H = seqC.height, s = Math.max(W / 1600, H / 900), x0 = (W - 1600 * s) / 2;
    return { s, x: x0 + (Math.min(0, 0.21 * W - 835 * s) - x0) * seqShift, y: (H - 900 * s) / 2 };
  }
  let last = "";
  function seqDraw(force) {
    if (!seqC || !seqImg.length) return;
    const i = Math.round(seqT * (seqN - 1));
    let j = -1; for (let d = 0; d < seqN && j < 0; d++) for (const k of [i - d, i + d]) { const im = seqImg[k]; if (im && im.complete && im.naturalWidth) { j = k; break; } }
    if (j < 0) return;
    const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(seqC.clientWidth * dpr), h = Math.round(seqC.clientHeight * dpr);
    if (!w || !h) return;
    const key = [j, w, h, seqShift.toFixed(4), seqFloor, !!ids].join();
    if (key === last && !force) return; last = key;
    if (seqC.width !== w || seqC.height !== h) { seqC.width = w; seqC.height = h; }
    const g = seqC.getContext("2d"), t = fit();
    g.fillStyle = "#11100f"; g.fillRect(0, 0, w, h);
    g.drawImage(seqImg[j], t.x + box[0] * t.s, t.y + box[1] * t.s, box[2] * t.s, box[3] * t.s);
    if (seqFloor >= 0 && ids && j === seqN - 1) g.drawImage(highlight(seqFloor), t.x, t.y, 1600 * t.s, 900 * t.s);
  }
  function floorAt(cx, cy) {
    if (!ids || seqT < 1) return -1;
    const r = seqC.getBoundingClientRect(), dpr = seqC.width / r.width, t = fit();
    const x = Math.floor(((cx - r.left) * dpr - t.x) / t.s), y = Math.floor(((cy - r.top) * dpr - t.y) / t.s);
    return x < 0 || y < 0 || x >= idW || y >= idH ? -1 : ids[y * idW + x] - 1;
  }
  function setFloor(f) { // the render's floor; the model gets it too, for its label and event
    if (f === seqFloor) return; seqFloor = f; seqDraw();
    if (api) api.floor(f);
    else { if (fText) fText.textContent = f < 0 ? "" : "FLOOR " + String(f).padStart(2, "0"); sec.dispatchEvent(new CustomEvent("b3d:floor", { detail: f })); }
  }
  function turn(on) {
    if (on === turned || (on && !api)) return; turned = on;
    sec.classList.toggle("is-turned", on);
    if (api) { api.pick(on || !seqOn); if (!on) { api.setView(api.views.street); api.floor(seqFloor); } }
  }
  addEventListener("resize", () => seqDraw(true));
  if (seqC) {
    const stage = sec.querySelector(".b3d-stage");
    let down = null;
    // capture phase, before the viewer's own handlers: while the render is on top, the model must not pick floors
    const syncPick = () => { if (api) api.pick(turned || !seqOn); };
    stage.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY }; syncPick(); }, true);
    stage.addEventListener("pointermove", syncPick, true);
    stage.addEventListener("pointermove", (e) => {
      if (turned || !seqOn) return;
      const dx = down ? Math.abs(e.clientX - down.x) : 0, dy = down ? Math.abs(e.clientY - down.y) : 0;
      if (down && e.buttons && dx > 10 && dx > 2 * dy && seqT >= 1) { turn(true); return; }
      if (e.pointerType === "mouse" && !e.buttons && (!scripted || p >= C)) setFloor(floorAt(e.clientX, e.clientY));
    });
    stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && !turned && seqOn && (!scripted || p >= C)) setFloor(-1); });
    stage.addEventListener("pointerup", (e) => {
      const tap = down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8; down = null;
      if (tap && !turned && seqOn && e.pointerType !== "mouse") setFloor(floorAt(e.clientX, e.clientY));
    });
    // view buttons (phone): Block, Aerial and Street are frames of the render (0, the 4 s key = views.aerial, the end),
    // so the buttons play the sequence to that frame; the model opens only by dragging sideways
    const vb = [...sec.querySelectorAll(".b3d-views button")], AT = { block: 0, aerial: 0.5, street: 1 };
    const tw = { t: 0 };
    vb.forEach((b) => b.addEventListener("click", (e) => {
      if (!seqOn || !(b.dataset.view in AT)) return;
      e.stopImmediatePropagation(); manual = true;
      if (turned) turn(false);   // the buttons always bring the render back
      vb.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      if (seqFloor >= 0) setFloor(-1);
      tw.t = seqT; gsap.killTweensOf(tw);
      gsap.to(tw, { t: AT[b.dataset.view], duration: reduce ? 0 : 1.4, ease: "power2.inOut", onUpdate: () => { seqT = tw.t; seqDraw(); } });
    }, true));
  }

  // opening frame: steeper and tighter than the model's "block" camera, so the ground plane's edge stays out of frame
  const FAR = { position: [70, 95, 63], target: [0, 6, 0], fov: 30, shiftY: 0 };
  // segment edges on the pinned timeline
  const A = 0.22, B = 0.45, C = 0.70;
  const seg = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  function apply() {
    const k = p < 0.18 ? 0 : p < B ? 1 : p < C ? 2 : 3;
    steps.forEach((s, j) => s.classList.toggle("is-on", j === k));
    sec.classList.toggle("is-plate", p >= C);
    // the unit sheet: a paper page that slides in from the right with the scroll while the building moves aside
    const e = seg(p, C - 0.03, C + 0.06), sheet = e * e * (3 - 2 * e);
    sec.style.setProperty("--sheet", sheet.toFixed(4)); sec.classList.toggle("has-sheet", sheet > 0);
    if (p >= C) setUnit(Math.min(3, Math.floor(seg(p, C + 0.06, 0.99) * 4)));
    if (seqC) {
      seqT = seg(p, 0, B - 0.04); seqShift = sheet;
      if (turned && p < B - 0.04) turn(false);
      seqDraw();
    }
    if (p >= B && p < C) setFloor(Math.min(11, Math.floor(seg(p, B + 0.01, C - 0.03) * 12)));
    else if (!plateOn || p < B) setFloor(-1);
    if (!api) { plateOn = p >= C; return; }
    const v = api.views;
    if (turned) { /* the visitor holds the model */ }
    else if (seqOn) api.setView(v.street);
    else api.setView(p < A ? lerpView(FAR, v.aerial, seg(p, 0, A)) : lerpView(v.aerial, v.street, seg(p, A, B)));
    api.pick(turned || (!seqOn && p >= C));
    api.shiftX(0.31 * sheet);
    plateOn = p >= C;
  }

  function build() {
    if (build.done) return; build.done = true;
    const mm = gsap.matchMedia();
    mm.add({ desk: "(min-width: 821px) and (prefers-reduced-motion: no-preference)", free: "(max-width: 820px), (prefers-reduced-motion: reduce)" }, (c) => {
      if (c.conditions.desk) {
        scripted = true; sec.classList.remove("is-free");
        const st = ScrollTrigger.create({
          trigger: sec, start: "top top", end: () => "+=" + innerHeight * 4.5, pin: ".b3d-pin", scrub: 0.6,
          onUpdate: (s) => { p = s.progress; apply(); },
        });
        p = st.progress; apply();
        return () => { scripted = false; };
      }
      scripted = false; sec.classList.add("is-free"); sec.classList.remove("is-plate");
      seqShift = 0;
      if (api) { api.shiftX(0); api.pick(turned || !seqOn); api.floor(-1); }
      seqT = reduce ? 1 : 0; seqDraw(true);
      if (!reduce && seqC) {
        const st2 = ScrollTrigger.create({ trigger: ".b3d-stage", start: "top 85%", end: "center 45%", scrub: 0.4, onUpdate: (s) => { if (manual) return; seqT = s.progress; if (seqT < 1 && seqFloor >= 0) setFloor(-1); seqDraw(); } });
        seqT = st2.progress; seqDraw(true);
        return () => st2.kill();
      }
    });
  }
  window.__b3dBuild = build;
  if (window.__ready) { build(); ScrollTrigger.sort(); ScrollTrigger.refresh(); }

  // load the viewer when the chapter comes near
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return; io.disconnect();
    seqLoad(matchMedia("(max-width: 820px)").matches);
    // public copy: no downloadable model, so no turning; the render, the floors and the unit plans work without it
    if (sec.dataset.model === "off") { sec.classList.add("no-model"); if (scripted) apply(); return; }
    import("./js/building3d/viewer.js").then((m) => m.mount(sec)).then((h) => {
      if (!h.api) return;
      api = h.api;
      if (scripted) apply(); else api.pick(turned || !seqOn);
    }).catch(() => {
      sec.classList.add("b3d--static");
      const s = sec.querySelector(".b3d-status"); if (s) s.textContent = "3D model unavailable. Showing a still.";
    });
  }, { rootMargin: "150% 0px" });
  io.observe(sec);
  if (reduce) sec.classList.add("is-free");
}
