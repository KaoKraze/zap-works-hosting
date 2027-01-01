// =========================================================================
// Zap Works — motion layer
// GSAP 3 (ScrollTrigger + SplitText) and Lenis smooth scrolling.
// Progressive enhancement: everything is readable without this file.
//  - html.motion is set in <head> only when prefers-reduced-motion is off
//  - Lenis runs only for fine pointers (mouse/trackpad); touch keeps native scroll
//  - Lenis is driven by GSAP's ticker, and ScrollTrigger listens to Lenis,
//    so both share one animation loop and never fight over the scroll position
// =========================================================================
(function () {
  "use strict";

  var root = document.documentElement;
  var gsap = window.gsap;
  var motionOK = root.classList.contains("motion");

  function bail() {
    root.classList.remove("motion");
    window.__zapMotion = true;
  }

  function init() {
    if (!motionOK) { window.__zapMotion = true; return; }
    if (!gsap || !window.ScrollTrigger) { bail(); return; }
    var ScrollTrigger = window.ScrollTrigger;
    var SplitText = window.SplitText;
    gsap.registerPlugin(ScrollTrigger);
    if (SplitText) gsap.registerPlugin(SplitText);
    window.__zapMotion = true;
    gsap.defaults({ ease: "power3.out", duration: 0.9 });

    // ------------------------------------------------------------- Lenis
    var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (window.Lenis && finePointer) {
      var lenis = new window.Lenis({
        lerp: 0.11,
        wheelMultiplier: 1,
        smoothWheel: true,
        anchors: { offset: -88 }
      });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
      window.__zapLenis = lenis;
      // a hash in the URL on arrival (e.g. /about#acquisition)
      if (location.hash) {
        var target = document.querySelector(location.hash);
        if (target) setTimeout(function () { lenis.scrollTo(target, { offset: -88, immediate: true }); }, 50);
      }
    }

    // ------------------------------------------------------ reveal helpers
    var heroEls = gsap.utils.toArray(".hero [data-reveal], .page-hero [data-reveal], .notfound [data-reveal]");
    var restEls = gsap.utils.toArray("[data-reveal]").filter(function (el) { return heroEls.indexOf(el) === -1; });

    if (restEls.length) gsap.set(restEls, { opacity: 0, y: 28 });
    if (restEls.length) ScrollTrigger.batch(restEls, {
      start: "top 90%",
      once: true,
      onEnter: function (batch) {
        gsap.to(batch, { opacity: 1, y: 0, duration: 1, stagger: 0.08, overwrite: true, clearProps: "transform" });
      }
    });

    // keyboard users: anything that receives focus is revealed immediately
    document.addEventListener("focusin", function (e) {
      var el = e.target.closest && e.target.closest("[data-reveal], .gcard, .rank");
      if (el && parseFloat(getComputedStyle(el).opacity) < 1) gsap.to(el, { opacity: 1, y: 0, x: 0, duration: 0.3, overwrite: true });
    });

    // split headings: line-by-line rise from a mask
    function splitHeading(el, delay, immediate) {
      if (!SplitText) { el.classList.add("split-ready"); return null; }
      var tween;
      SplitText.create(el, {
        type: "lines",
        mask: "lines",
        linesClass: "split-line",
        autoSplit: true,
        onSplit: function (self) {
          el.classList.add("split-ready");
          if (tween) { tween.progress(1); return; } // re-split on resize: no replay
          tween = gsap.from(self.lines, {
            yPercent: 112,
            duration: 1.15,
            ease: "expo.out",
            stagger: 0.09,
            delay: delay || 0,
            scrollTrigger: immediate ? null : { trigger: el, start: "top 88%", once: true }
          });
          return tween;
        }
      });
      return tween;
    }

    var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    fontsReady.then(function () {
      // intro sequence for whatever hero is on this page
      var heroTitle = document.querySelector(".hero [data-split], .page-hero [data-split], .notfound [data-split]");
      if (heroTitle) splitHeading(heroTitle, 0.12, true);
      if (heroEls.length) gsap.set(heroEls, { opacity: 0, y: 22 });
      if (heroEls.length) gsap.to(heroEls, { opacity: 1, y: 0, duration: 1.1, stagger: 0.09, delay: 0.32, ease: "expo.out", clearProps: "transform" });

      gsap.utils.toArray("[data-split]").forEach(function (el) {
        if (el !== heroTitle) splitHeading(el, 0, false);
      });
      ScrollTrigger.refresh();
    });

    // ------------------------------------------------------ scroll effects
    var mm = gsap.matchMedia();
    mm.add("(min-width: 761px)", function () {
      var wall = document.getElementById("heroWall");
      if (wall) {
        gsap.to(wall, {
          yPercent: -10,
          ease: "none",
          scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
        });
      }
      gsap.utils.toArray(".hero .hero__inner").forEach(function (el) {
        gsap.to(el, {
          yPercent: -14,
          opacity: 0.2,
          ease: "none",
          scrollTrigger: { trigger: ".hero", start: "15% top", end: "bottom top", scrub: true }
        });
      });
      var mark = document.querySelector(".footer-mark");
      if (mark) {
        gsap.from(mark, {
          yPercent: 55,
          ease: "none",
          scrollTrigger: { trigger: ".site-footer", start: "top bottom", end: "bottom bottom", scrub: true }
        });
      }
    });

    // capability rows: underline draws in as each row enters
    gsap.utils.toArray(".cap, .role").forEach(function (row) {
      ScrollTrigger.create({
        trigger: row,
        start: "top 85%",
        once: true,
        onEnter: function () { row.classList.add("is-in"); }
      });
    });

    // ------------------------------------------- live-data driven moments
    document.addEventListener("zap:feature", function () {
      var img = document.querySelector("#featureCard .feature__media img");
      if (img) gsap.fromTo(img, { opacity: 0.2, scale: 1.05 }, { opacity: 1, scale: 1, duration: 0.7, ease: "expo.out", clearProps: "transform" });
    });

    var gridShown = false;
    document.addEventListener("zap:grid", function () {
      var cards = gsap.utils.toArray("#experiencesGrid .gcard:not([hidden]), #experiencesList .gcard:not([hidden])");
      if (!cards.length) return;
      if (!gridShown) {
        gridShown = true;
        gsap.set(cards, { opacity: 0, y: 24 });
        ScrollTrigger.batch(cards, {
          start: "top 95%",
          once: true,
          onEnter: function (b) { gsap.to(b, { opacity: 1, y: 0, stagger: 0.05, duration: 0.8, overwrite: true, clearProps: "transform" }); }
        });
      } else {
        // re-sorted: animate every card that is on screen, leave the others simply in place
        var seen = cards.filter(function (c) {
          var r = c.getBoundingClientRect();
          return r.bottom > 0 && r.top < window.innerHeight;
        });
        gsap.set(cards, { opacity: 1, y: 0, overwrite: true, clearProps: "transform" });
        if (seen.length) gsap.fromTo(seen, { opacity: 0, y: 12 }, { opacity: 1, y: 0, stagger: { amount: 0.25 }, duration: 0.5, overwrite: true, clearProps: "transform" });
      }
      ScrollTrigger.refresh();
    });

    // ---------------------------------- "+N more games": open and close
    // One progress value p (0 = closed, 1 = open) drives everything, so closing is the
    // exact reverse of opening:
    //  - the list's height grows, and each card fades in as the edge reaches it
    //  - cards that change place (the list fills column by column) glide to their new spot
    //  - the big card shrinks into the "Show top 10" bar
    //  - on close, the page scrolls with the list so the bar stays under the pointer
    var running = null;
    function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
    function smooth(v) { v = clamp01(v); return v * v * (3 - 2 * v); }
    function mix(a, b, t) { return a + (b - a) * t; }

    window.__zapToggleGames = function (flip) {
      if (running) { running.again = running.again ? null : flip; running.tween.timeScale(2.5); return; }
      var list = document.getElementById("experiencesList");
      var bar = document.getElementById("gamesRest");
      var go = bar.querySelector(".games-rest__go");
      var body = bar.querySelector(".games-rest__body");
      var arts = Array.prototype.slice.call(bar.querySelectorAll(".games-rest__art"));
      var opening = !bar.classList.contains("is-open");

      function measure() {
        var L = list.getBoundingClientRect(), B = bar.getBoundingClientRect(), G = go.getBoundingClientRect(), T = body.getBoundingClientRect();
        var pos = new Map();
        list.querySelectorAll(".gcard:not([hidden])").forEach(function (c) {
          var r = c.getBoundingClientRect();
          pos.set(c, { x: r.left - L.left, y: r.top - L.top, w: r.width, h: r.height });
        });
        return {
          pos: pos, listH: L.height, listTop: L.top + window.scrollY, barTop: B.top, barH: B.height, gap: B.top - L.bottom,
          goY: G.top + G.height / 2 - (B.top + B.height / 2),
          bodyY: T.height ? T.top + T.height / 2 - (B.top + B.height / 2) : 0,
          art: arts.map(function (a) { return parseFloat(getComputedStyle(a).opacity); })
        };
      }

      gsap.killTweensOf(list.querySelectorAll(".gcard"));
      gsap.set(list.querySelectorAll(".gcard"), { clearProps: "opacity,transform" });
      root.style.overflowAnchor = "none";
      var before = measure();
      flip();
      gsap.set(list.querySelectorAll(".gcard"), { clearProps: "opacity,transform" });
      var after = measure();
      var closed = opening ? before : after, open = opening ? after : before;

      // who stays (top ten) and who comes and goes
      var stay = [], extra = [], rowH = 1;
      open.pos.forEach(function (o, c) {
        rowH = Math.max(rowH, o.h);
        var k = closed.pos.get(c);
        if (k) stay.push({ el: c, dx: o.x - k.x, dy: o.y - k.y });
        else extra.push({ el: c, o: o, under: o.y < closed.listH - 1 });
      });
      if (!opening) extra.forEach(function (it) {
        // already out of the layout: pin them where they were until the list has closed over them
        it.el.hidden = false;
        it.el.style.cssText = "position:absolute;left:" + it.o.x + "px;top:" + it.o.y + "px;width:" + it.o.w + "px;height:" + it.o.h + "px";
      });
      stay.forEach(function (it) { if (it.dx || it.dy) it.el.style.zIndex = "2"; });
      list.classList.add("is-morph");
      bar.classList.add("is-morph");

      // where the page should rest once closed: the whole card in view, near where the bar was
      var scroll = null;
      if (!opening) {
        var vh = window.innerHeight, docEnd = document.documentElement.scrollHeight - vh;
        var cardTop = closed.listTop + closed.listH + closed.gap;
        var want = Math.max(150, Math.min(before.barTop, vh - closed.barH - 90));
        var endY = Math.max(0, Math.min(cardTop - want, docEnd));
        scroll = { from: before.barTop, to: cardTop - endY };
      }
      var lenis = window.__zapLenis;

      var fade = rowH * 2.2;
      function render(p) {
        var h = mix(closed.listH, open.listH, p);
        list.style.height = h + "px";
        bar.style.height = mix(closed.barH, open.barH, p) + "px";
        var edge = mix(closed.listH, open.listH + fade, p);
        extra.forEach(function (it) {
          // "under" cards sit where a top-ten card is while closed, so they swap instead
          var o = it.under ? smooth((p - 0.16) / 0.24) : smooth((edge - it.o.y) / fade);
          if (o === it.last) return;
          it.last = o;
          it.el.style.opacity = o;
          it.el.style.transform = o < 1 ? "translateY(" + ((1 - o) * 22).toFixed(2) + "px) scale(" + (0.97 + 0.03 * o).toFixed(4) + ")" : "none";
        });
        var m = smooth(p / 0.45);
        stay.forEach(function (it) {
          if (!it.dx && !it.dy) return;
          var k = opening ? m - 1 : m;
          it.el.style.transform = "translate(" + (it.dx * k).toFixed(2) + "px," + (it.dy * k).toFixed(2) + "px)";
        });
        var show = 1 - smooth(p / 0.3);
        body.style.opacity = show;
        body.style.transform = "translateY(" + (closed.bodyY - (1 - show) * 14).toFixed(2) + "px)";
        go.style.transform = "translateY(" + mix(closed.goY, 0, smooth((p - 0.25) / 0.3)).toFixed(2) + "px)";
        arts.forEach(function (a, i) { a.style.opacity = closed.art[i] * show; });
        if (scroll) {
          var y = Math.max(0, closed.listTop + h + closed.gap - mix(scroll.to, scroll.from, p));
          if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
          else window.scrollTo(0, y);
        }
      }
      function done() {
        var again = running && running.again;
        running = null;
        list.classList.remove("is-morph");
        list.style.height = "";
        extra.forEach(function (it) { it.el.style.cssText = ""; if (!opening) it.el.hidden = true; });
        stay.forEach(function (it) { it.el.style.transform = ""; it.el.style.zIndex = ""; });
        [bar, body, go].concat(arts).forEach(function (e) { e.style.height = e.style.opacity = e.style.transform = ""; });
        bar.classList.remove("is-morph");
        root.style.overflowAnchor = "";
        if (lenis) lenis.resize();
        ScrollTrigger.refresh();
        if (again) window.__zapToggleGames(again);
      }
      var state = { p: opening ? 0 : 1 };
      render(state.p);
      running = {
        again: null,
        done: done,
        tween: gsap.to(state, {
          p: opening ? 1 : 0,
          duration: opening ? 1.15 : 1,
          ease: "power2.inOut",
          onUpdate: function () { render(state.p); },
          onComplete: done
        })
      };
    };
    window.__zapToggleGames.finish = function () {
      if (!running) return;
      running.again = null;
      running.tween.kill();
      running.done();
    };

    var showcase = document.getElementById("rankList");
    if (showcase && "MutationObserver" in window) {
      var firstFill = true;
      new MutationObserver(function () {
        if (!firstFill) return;
        firstFill = false;
        var rows = showcase.querySelectorAll(".rank");
        if (!rows.length) return;
        gsap.from(rows, {
          opacity: 0, x: 18, stagger: 0.06, duration: 0.8, clearProps: "transform",
          scrollTrigger: { trigger: showcase, start: "top 88%", once: true }
        });
        ScrollTrigger.refresh();
      }).observe(showcase, { childList: true });
    }

    // menu link stagger
    document.addEventListener("zap:menu", function (e) {
      if (!e.detail.open) return;
      gsap.fromTo("#mobileMenu nav a", { y: 28, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.05, duration: 0.7, ease: "expo.out", delay: 0.05 });
    });

    window.addEventListener("load", function () { ScrollTrigger.refresh(); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
