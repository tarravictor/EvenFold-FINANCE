(function () {
  var root = document.documentElement;
  root.classList.add("js");

  // Light / dark toggle (light is the default)
  var btn = document.querySelector(".theme-btn");
  if (btn) btn.addEventListener("click", function () {
    var next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("ef-theme", next); } catch (e) {}
  });

  // Reveal on scroll
  var items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add("in"); });
  }

  // Scroll-linked motion
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var stage = document.querySelector(".hero-stage");
  var risers = [].slice.call(document.querySelectorAll("[data-rise]"));
  var ticking = false;
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function update() {
    ticking = false;
    var vh = window.innerHeight;
    if (stage) stage.style.setProperty("--p", clamp(window.scrollY / (vh * 0.8)).toFixed(3));
    for (var i = 0; i < risers.length; i++) {
      var r = risers[i].parentElement.getBoundingClientRect();
      // 0 when the block's top enters the bottom of the screen, 1 when it reaches 35% from the top
      var t = clamp((vh - r.top) / (vh * 0.65));
      risers[i].style.setProperty("--t", t.toFixed(3));
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  update();
})();
