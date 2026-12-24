/* Portfolio v2 · motion. GSAP + ScrollTrigger + Lenis. */
(() => {
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);
  document.documentElement.classList.add("js");

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMobile = () => innerWidth <= 820;

  /* smooth scroll */
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
      const t = $(a.getAttribute("href")); if (!t) return;
      e.preventDefault(); lenis.scrollTo(t, { duration: 1.6 });
    }));
  }

  /* ── frame sequence on canvas ─────────────────── */
  class FrameSeq {
    constructor(canvas, dir, count) {
      this.c = canvas; this.ctx = canvas.getContext("2d"); this.dir = dir; this.n = count;
      this.imgs = new Array(count); this.cur = 0; this.started = false;
      this.resize(); addEventListener("resize", () => this.resize());
    }
    src(i) { return `${this.dir}/${String(i + 1).padStart(3, "0")}.webp`; }
    start() {
      if (this.started) return; this.started = true;
      const order = [0, ...Array.from({ length: this.n - 1 }, (_, i) => i + 1)];
      let k = 0; const next = () => {
        if (k >= order.length) return; const i = order[k++];
        const im = new Image(); im.decoding = "async"; im.src = this.src(i);
        im.onload = () => { this.imgs[i] = im; if (i === this.cur || i === 0) this.draw(this.cur); next(); };
        im.onerror = next;
      };
      for (let p = 0; p < 4; p++) next();
    }
    resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2); const r = this.c.getBoundingClientRect();
      this.c.width = Math.max(1, Math.round(r.width * dpr)); this.c.height = Math.max(1, Math.round(r.height * dpr));
      this.draw(this.cur);
    }
    draw(i) {
      this.cur = i; let im = this.imgs[i];
      if (!im) { for (let d = 1; d < this.n; d++) { im = this.imgs[i - d] || this.imgs[i + d]; if (im) break; } }
      if (!im) return;
      const cw = this.c.width, ch = this.c.height, s = Math.max(cw / im.naturalWidth, ch / im.naturalHeight);
      const w = im.naturalWidth * s, h = im.naturalHeight * s;
      this.ctx.drawImage(im, (cw - w) / 2, (ch - h) / 2, w, h);
    }
    seek(p) { const i = Math.min(this.n - 1, Math.max(0, Math.round(p * (this.n - 1)))); if (i !== this.cur || !this.imgs[i]) this.draw(i); }
  }

  /* ── 01 HERO ──────────────────────────────────── */
  const hero = $(".hero");
  const svg = $(".hero-mask"), g = $(".hm-type"), l1 = $(".hm-l1"), l2 = $(".hm-l2");
  const video = $(".hero-video");
  video.src = isMobile() ? video.dataset.srcM : video.dataset.srcD;
  video.play().catch(() => {});

  let heroTL = null, heroW = 0;
  const rot = $(".hm-rot");
  function layoutHero() {
    const SW = innerWidth, SH = hero.getBoundingClientRect().height;
    svg.setAttribute("viewBox", `0 0 ${SW} ${SH}`);
    const portrait = SH > SW * 1.15;
    // portrait: the name runs up the screen; lay out in rotated local space
    const W = portrait ? SH : SW, H = portrait ? SW : SH;
    rot.setAttribute("transform", portrait ? `translate(0 ${SH}) rotate(-90)` : "");
    const pad = Math.max(18, Math.min(48, SW * 0.032));
    // portrait: keep clear of the field list (bottom) and the nav (top)
    const padA = portrait ? 190 : pad, padB = portrait ? 96 : pad;
    [l1, l2].forEach((t) => { t.setAttribute("font-size", 100); t.setAttribute("x", 0); t.setAttribute("y", 0); });
    const w1 = l1.getComputedTextLength(), w2 = l2.getComputedTextLength();
    const fs = Math.min(((W - padA - padB) * 100) / Math.max(w1, w2), H * (portrait ? 0.5 : 0.36));
    const lh = fs * 0.84;
    const mid = portrait ? H * 0.47 : H * 0.53;
    l1.setAttribute("font-size", fs); l2.setAttribute("font-size", fs);
    l1.setAttribute("x", padA - fs * 0.04); l1.setAttribute("y", mid - lh * 0.12);
    l2.setAttribute("text-anchor", "end"); l2.setAttribute("x", W - padB + fs * 0.02); l2.setAttribute("y", mid + lh * 0.88);
    // zoom origin: inside the stem of the "D"
    const b = l2.getExtentOfChar(0), base = +l2.getAttribute("y");
    return { ox: b.x + fs * 0.125, oy: base - fs * 0.36, fs };
  }

  function buildHero() {
    if (heroTL) { heroTL.scrollTrigger.kill(); heroTL.kill(); gsap.set([g, ".hm-paper", video, ".hero-shade", ".hero-meta", ".hero-after > *"], { clearProps: "all" }); }
    heroW = innerWidth;
    const { ox, oy } = layoutHero();
    gsap.set(g, { scale: 1, svgOrigin: `${ox} ${oy}` });
    heroTL = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: hero, start: "top top", end: () => "+=" + innerHeight * 1.5, pin: true, scrub: 0.8, refreshPriority: 10,
        onLeave: () => document.body.classList.add("past-hero"),
        onEnterBack: () => document.body.classList.remove("past-hero"),
      },
    });
    heroTL
      .to(".hero-meta", { autoAlpha: 0, y: -10, duration: 0.12 }, 0)
      .to(g, { scale: 1.06, duration: 0.12 }, 0)
      .to(g, { scale: 40, duration: 0.6, ease: "power3.in" }, 0.12)
      .to(".hm-paper", { opacity: 0, duration: 0.14 }, 0.42)
      .fromTo(video, { scale: 1.18 }, { scale: 1, duration: 0.8, ease: "power1.out" }, 0)
      .to(".hero-shade", { opacity: 1, duration: 0.2 }, 0.62)
      .fromTo(".hero-after > *", { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.2, stagger: 0.06, ease: "power2.out" }, 0.72)
      .to({}, { duration: 0.1 });
  }

  /* ── 02 SEQUENCE ─────────────────────────────── */
  function buildSequence() {
    const sec = $(".seq"), stage = $(".seq-stage");
    const walk = new FrameSeq($(".seq-walk"), isMobile() ? "./media/seq/lrm" : "./media/seq/lr", 83);
    ScrollTrigger.create({ trigger: sec, start: "top 180%", once: true, onEnter: () => walk.start() });
    const words = $$(".seq-word"), notes = $$(".seq-note"), rail = $$(".seq-rail li"), num = $(".seq-n");
    const bounds = [0, 2.9, 4.6, 6.6, 10];
    let stageNow = 0;
    const setStage = (i) => {
      if (i === stageNow) return;
      words.forEach((w, k) => { w.classList.toggle("is-on", k === i); w.classList.toggle("is-out", k < i); });
      notes.forEach((n, k) => n.classList.toggle("is-on", k === i));
      num.textContent = "0" + (i + 1);
      sec.classList.toggle("is-dark", i >= 1);
      stageNow = i;
    };
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: sec, start: "top top", end: () => "+=" + innerHeight * 5.2, pin: stage, scrub: 0.7,
        onUpdate: (st) => {
          const t = st.progress * 10;
          const i = t < bounds[1] ? 0 : t < bounds[2] ? 1 : t < bounds[3] ? 2 : 3;
          setStage(i);
          rail.forEach((li, k) => {
            const p = Math.min(1, Math.max(0, (t - bounds[k]) / (bounds[k + 1] - bounds[k])));
            li.style.setProperty("--p", p.toFixed(3)); li.classList.toggle("is-on", k <= i);
          });
        },
      },
    });
    const walkState = { p: 0 };
    tl.to(".seq-plan img", { scale: 1.06, duration: 1 }, 0)
      .to(".seq-plan img", { scale: isMobile() ? 4 : 5.6, duration: 2, ease: "power2.in" }, 1)
      .fromTo(".seq-top", { clipPath: "circle(0% at 50% 52%)" }, { clipPath: "circle(80% at 50% 52%)", duration: 1, ease: "power2.inOut" }, 2.2)
      .fromTo(".seq-top img", { scale: 1.35, rotate: -6 }, { scale: 1.06, rotate: 0, duration: 2, ease: "power2.out" }, 2.2)
      .to(".seq-top img", { scale: 1.3, yPercent: -10, duration: 1.4, ease: "power1.in" }, 4.2)
      .fromTo(".seq-eye", { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.1, ease: "power2.inOut" }, 4.2)
      .fromTo(".seq-eye img", { scale: 1.14, yPercent: 6 }, { scale: 1, yPercent: 0, duration: 2, ease: "power2.out" }, 4.2)
      .to(".seq-walk", { opacity: 1, duration: 0.4 }, 6.25)
      .to(walkState, { p: 1, duration: 3.35, onUpdate: () => walk.seek(walkState.p) }, 6.65);
  }

  /* ── 03 INTERACTIVE ──────────────────────────── */
  function buildSales() {
    gsap.fromTo(".sales-bld", { yPercent: -5, scale: 1.08 }, { yPercent: 5, scale: 1, ease: "none", scrollTrigger: { trigger: ".sales-cover", start: "top bottom", end: "bottom top", scrub: true } });
    const steps = $$(".sales-step"), frames = $$(".ss-frame");
    let cur = 0;
    ScrollTrigger.create({
      trigger: ".sales-tour", start: "top top", end: () => "+=" + innerHeight * 2.2, pin: true, scrub: true,
      onUpdate: (st) => {
        const i = Math.min(2, Math.floor(st.progress * 3.2));
        if (i === cur) return; cur = i;
        steps.forEach((s, k) => s.classList.toggle("is-on", k === i));
        frames.forEach((f, k) => { f.classList.toggle("is-on", k === i); f.classList.toggle("is-past", k < i); });
      },
    });
  }

  function buildGrid() {
    const seq = new FrameSeq($(".grid-canvas"), isMobile() ? "./media/seq/gbm" : "./media/seq/gb", 134);
    ScrollTrigger.create({ trigger: ".p-grid", start: "top 200%", once: true, onEnter: () => seq.start() });
    const lis = $$(".grid-steps li"), at = lis.map((l) => +l.dataset.at), bar = $(".gt-bar");
    ScrollTrigger.create({
      trigger: ".grid-stage", start: "top top", end: () => "+=" + innerHeight * 4.5, pin: true, scrub: 0.5,
      onUpdate: (st) => {
        const p = st.progress; seq.seek(p); bar.style.setProperty("--p", p.toFixed(3));
        let k = 0; at.forEach((a, j) => { if (p >= a) k = j; });
        lis.forEach((l, j) => l.classList.toggle("is-on", j === k));
      },
    });
    lis[0].classList.add("is-on");
  }

  function buildLazzoni() {
    if ($(".p-lz") && !$(".p-lz").hidden) {
    gsap.fromTo(".lz-film", { clipPath: isMobile() ? "inset(8% 8% 8% 8%)" : "inset(0% 18% 0% 18%)" }, { clipPath: "inset(0% 0% 0% 0%)", ease: "none", scrollTrigger: { trigger: ".lz-film", start: "top 90%", end: "center 55%", scrub: true } });
    gsap.fromTo(".lz-film video", { scale: 1.12 }, { scale: 1, ease: "none", scrollTrigger: { trigger: ".lz-film", start: "top bottom", end: "bottom top", scrub: true } });
    $$(".lz-stills figure").forEach((f, i) => gsap.fromTo(f, { y: 60 + i * 30 }, { y: -(20 + i * 30), ease: "none", scrollTrigger: { trigger: f, start: "top bottom", end: "bottom top", scrub: true } }));
    }
    gsap.fromTo(".l3d-media video", { scale: 1.2 }, { scale: 1.02, ease: "none", scrollTrigger: { trigger: ".p-l3d", start: "top bottom", end: "bottom top", scrub: true } });
  }

  function buildVR() {
    const mm = gsap.matchMedia();
    mm.add("(min-width: 821px)", () => {
      const track = $(".vr-track");
      const dist = () => track.scrollWidth - innerWidth;
      const tw = gsap.to(track, { x: () => -dist(), ease: "none", scrollTrigger: { trigger: ".p-vr", start: "top top", end: () => "+=" + dist(), pin: true, scrub: 0.6, invalidateOnRefresh: true } });
      $$(".vr-panel").forEach((p) => {
        gsap.fromTo($(".vr-main img", p), { xPercent: -6, scale: 1.12 }, { xPercent: 6, scale: 1.12, ease: "none", scrollTrigger: { trigger: p, containerAnimation: tw, start: "left right", end: "right left", scrub: true } });
        gsap.fromTo([$(".vr-s1", p), $(".vr-s2", p)], { y: 50 }, { y: -50, ease: "none", stagger: 0.1, scrollTrigger: { trigger: p, containerAnimation: tw, start: "left right", end: "right left", scrub: true } });
      });
    });
  }

  /* 3.4 DexCook cover drift, 3.5 surface library */
  function buildKitchens() {
    gsap.fromTo(".dex-bg", { yPercent: -4, scale: 1.08 }, { yPercent: 4, scale: 1, ease: "none", scrollTrigger: { trigger: ".dex-cover", start: "top bottom", end: "bottom top", scrub: true } });
    const img = $(".mk-detail img"), name = $(".mk-name"), bs = $$(".mk-mats button");
    bs.forEach((b) => {
      const pre = new Image(); pre.src = `./media/img/mks-${b.dataset.m}.webp`;
      b.addEventListener("click", () => {
        bs.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        img.src = `./media/img/mks-${b.dataset.m}.webp`; img.alt = `Worktop detail, ${b.textContent}`; name.textContent = b.textContent;
      });
    });
  }

  /* 05 ArchViz: plan → model wipe; 06 Kayseri: day → night on scroll */
  function buildArchviz() {
    const model = $(".kp-model"), line = $(".kp-line"), state = $(".kp-state");
    const wipe = { p: 0 };
    const set = () => { const x = wipe.p * 100; model.style.clipPath = `inset(0 ${100 - x}% 0 0)`; line.style.left = x + "%"; line.style.opacity = x > 0.5 && x < 99.5 ? 1 : 0; const t = x < 50 ? "Site plan, 1/200" : "Site model"; if (state.textContent !== t) state.textContent = t; };
    set();
    gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: ".kp-stage", start: "top top", end: () => "+=" + innerHeight * 1.8, pin: true, scrub: 0.6 } })
      .to({}, { duration: 0.18 }).to(wipe, { p: 1, duration: 0.64, onUpdate: set }).to({}, { duration: 0.18 });
    gsap.fromTo(".my-cover img", { yPercent: -5, scale: 1.1 }, { yPercent: 5, scale: 1.02, ease: "none", scrollTrigger: { trigger: ".my-cover", start: "top bottom", end: "bottom top", scrub: true } });
  }
  function buildTwins() {
    const seq = new FrameSeq($(".ks-canvas"), isMobile() ? "./media/seq/ksm" : "./media/seq/ks", 73);
    ScrollTrigger.create({ trigger: ".p-ks", start: "top 200%", once: true, onEnter: () => seq.start() });
    const lis = $$(".ks-time li"), at = [0, 0.52, 0.76, 1]; // the lights come on at frame 56 of 73
    ScrollTrigger.create({
      trigger: ".ks-stage", start: "top top", end: () => "+=" + innerHeight * 3, pin: true, scrub: 0.5,
      onUpdate: (st) => { const p = st.progress; seq.seek(p); lis.forEach((l, k) => { l.style.setProperty("--p", Math.min(1, Math.max(0, (p - at[k]) / (at[k + 1] - at[k]))).toFixed(3)); l.classList.toggle("is-on", p >= at[k]); }); },
    });
  }

  /* split-line reveals */
  function buildReveals() {
    $$(".split").forEach((el) => {
      const spans = $$(":scope > span", el);
      spans.forEach((s) => { s.innerHTML = `<i>${s.innerHTML}</i>`; });
      gsap.fromTo($$(":scope > span > i", el), { yPercent: 105 }, { yPercent: 0, duration: 1.3, ease: "expo.out", stagger: 0.12, scrollTrigger: { trigger: el, start: "top 82%" } });
    });
    $$(".lede, .ia-index li, .sales-head > *, .lz-head > *, .l3d-text > *, .dex-head > *, .dex-text, .bs-text > *, .credit, .mypart--dark, .my-head > *, .fa-text > *, .kn-text > *").forEach((el) =>
      gsap.from(el, { y: 36, autoAlpha: 0, duration: 1.1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%" } }));
  }

  /* hide the nav while scrolling down past the hero, show it on the way up */
  let lastY = 0;
  addEventListener("scroll", () => {
    const y = scrollY, d = y - lastY;
    if (Math.abs(d) > 6) { document.body.classList.toggle("nav-away", d > 0 && y > innerHeight * 1.2); lastY = y; }
  }, { passive: true });

  /* autoplay videos in view */
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause();
  }), { rootMargin: "200px 0px" });
  $$("video.autoplay").forEach((v) => io.observe(v));

  /* player */
  const player = $(".player"), pv = $("video", player);
  $$(".play-btn").forEach((b) => b.addEventListener("click", () => {
    pv.src = b.dataset.video; player.hidden = false; pv.play().catch(() => {}); lenis && lenis.stop();
  }));
  const closeP = () => { pv.pause(); player.hidden = true; lenis && lenis.start(); };
  $(".player-close").addEventListener("click", closeP);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !player.hidden) closeP(); });

  /* boot */
  const ready = document.fonts
    ? Promise.all([document.fonts.load('600 100px "Inter Tight"', "ÇğüşDz"), document.fonts.load('300 100px "Source Serif 4"', "a"), document.fonts.load('italic 300 100px "Source Serif 4"', "a")]).then(() => document.fonts.ready)
    : Promise.resolve();
  ready.then(() => {
    buildHero(); buildSequence(); window.__b3dBuild && window.__b3dBuild(); buildSales(); buildGrid(); buildKitchens(); buildLazzoni(); buildVR(); buildArchviz(); buildTwins(); buildReveals();
    document.body.classList.remove("is-loading");
    gsap.from($$(".hm-type text"), { y: (i) => 160 + i * 60, duration: 1.6, ease: "expo.out", stagger: 0.1 });
    gsap.from(".hero-meta", { autoAlpha: 0, duration: 1.2, delay: 0.5 });
    ScrollTrigger.refresh();
    window.__ready = true;
  });

  /* late-loading images change layout: refresh trigger positions */
  let lT; const later = () => { clearTimeout(lT); lT = setTimeout(() => ScrollTrigger.refresh(), 250); };
  $$("img").forEach((im) => { if (!im.complete) im.addEventListener("load", later, { once: true }); });
  addEventListener("load", later);

  let rT;
  addEventListener("resize", () => {
    clearTimeout(rT);
    rT = setTimeout(() => { if (Math.abs(innerWidth - heroW) > 40) { buildHero(); ScrollTrigger.refresh(); } }, 200);
  });
})();
