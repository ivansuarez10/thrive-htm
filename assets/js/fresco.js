/* Adaptado de React Bits SplitText — © David Haz, MIT + Commons Clause — https://github.com/DavidHDev/react-bits */
/* Titulares que entran palabra por palabra, cada una subiendo desde una máscara (overflow hidden), solo transform.
   SplitMask.init(nodos | selector, { step, max, now }) parte el texto (respeta <em>, <br>) en
   <span class="sm-w"><span class="sm-i">palabra</span></span>. El padre conserva el texto en aria-label y los spans van aria-hidden.
   Dispara con IntersectionObserver (now:true = al cargar, para el titular del hero).
   Seguridad: solo oculta (html.sm-js) si hay IO y no hay Reducir movimiento; sin JS o con RM el titular se ve final. Nunca toca opacity ni color: el contraste no cambia. */
(function () {
  "use strict";
  var root = document.documentElement;
  var rm = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var io = null;
  function split(el, max) {
    var n = 0, w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), list = [], t;
    while ((t = w.nextNode())) list.push(t);
    list.forEach(function (node) {
      var f = document.createDocumentFragment();
      node.nodeValue.split(/(\s+)/).forEach(function (p) {
        if (!p) return;
        if (/^\s+$/.test(p)) { f.appendChild(document.createTextNode(p)); return; }
        var o = document.createElement("span"), i = document.createElement("span");
        o.className = "sm-w"; o.setAttribute("aria-hidden", "true"); i.className = "sm-i"; i.textContent = p;
        i.style.setProperty("--i", Math.min(n++, max)); o.appendChild(i); f.appendChild(o);
      });
      node.parentNode.replaceChild(f, node);
    });
  }
  function init(t, o) {
    o = o || {};
    if (rm.matches || !("IntersectionObserver" in window)) return;
    var list = typeof t === "string" ? document.querySelectorAll(t) : (t && t.length != null ? t : [t]);
    root.classList.add("sm-js");
    if (!io) io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); e.target.classList.add("sm-on"); } });
    }, { rootMargin: "0px 0px -10% 0px" });
    [].forEach.call(list, function (el) {
      if (!el || el.__sm) return; el.__sm = 1;
      el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
      split(el, o.max || 14); el.classList.add("sm");
      if (o.step != null) el.style.setProperty("--sm-step", o.step + "ms");
      if (o.now) requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add("sm-on"); }); });
      else io.observe(el);
    });
  }
  window.SplitMask = { init: init };
})();

(function () {
  "use strict";
  var quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Titulares */
  SplitMask.init(document.querySelectorAll("section h2:not(.closing)"), { step: 110, max: 12 });

  /* Fotos que flotan. `translate` por WAAPI no pisa las animaciones de CSS que ya tienen. */
  if (!quieto && document.body.animate) {
    [].forEach.call(document.querySelectorAll(".shot, .coach-foto, .studio-mapa"), function (el, i) {
      el.animate({ translate: ["0 0", "0 -12px"] },
        { duration: 3600, delay: -i * 900, iterations: Infinity, direction: "alternate", easing: "ease-in-out" });
    });
  }

  /* Opiniones en loop: cinco copias y, al quedarse quieto, vuelve en silencio a la del medio */
  var l = document.querySelector(".resenas");
  if (!l) return;
  var base = [].slice.call(l.children), n = base.length, x0 = null, s0 = 0, espera;
  function copias() {
    var f = document.createDocumentFragment();
    for (var k = 0; k < 2; k++) base.forEach(function (li) { var c = li.cloneNode(true); c.setAttribute("aria-hidden", "true"); f.appendChild(c); });
    return f;
  }
  l.insertBefore(copias(), l.firstChild); l.appendChild(copias());
  function paso() { return l.children[1].offsetLeft - l.children[0].offsetLeft; }
  function enCentro(i) { var c = l.children[i]; return c.offsetLeft - l.children[0].offsetLeft + c.offsetWidth / 2 - l.clientWidth / 2 + parseFloat(getComputedStyle(l).paddingLeft); }
  function empezar() { l.scrollLeft = enCentro(2 * n); }
  function recentrar() {
    if (x0 !== null) return;
    var p = paso(), i = Math.round((l.scrollLeft - enCentro(0)) / p), medio = 2 * n + ((i % n) + n) % n;
    if (i !== medio) l.scrollLeft += (medio - i) * p;
  }
  l.addEventListener("scroll", function () { clearTimeout(espera); espera = setTimeout(recentrar, 140); }, { passive: true });
  var ancho = innerWidth;
  addEventListener("resize", function () { if (innerWidth !== ancho) { ancho = innerWidth; empezar(); } });
  addEventListener("load", empezar); empezar();

  /* Con mouse se arrastra; el dedo usa el scroll nativo */
  l.addEventListener("pointerdown", function (e) {
    if (e.pointerType !== "mouse" || e.button) return;
    recentrar(); x0 = e.clientX; s0 = l.scrollLeft; l.setPointerCapture(e.pointerId); l.classList.add("arrastrando");
  });
  l.addEventListener("pointermove", function (e) { if (x0 !== null) l.scrollLeft = s0 - (e.clientX - x0); });
  function soltar() {
    if (x0 === null) return; x0 = null;
    var p = paso(), d = (l.scrollLeft - s0) / p;
    var i = Math.round((s0 - enCentro(0)) / p) + (Math.abs(d) > .15 ? Math.sign(d) * Math.max(1, Math.round(Math.abs(d))) : 0);
    l.scrollTo({ left: enCentro(i), behavior: "smooth" });
    setTimeout(function () { l.classList.remove("arrastrando"); }, 500);
  }
  l.addEventListener("pointerup", soltar); l.addEventListener("pointercancel", soltar);
})();

/* Palabras bajo las fotos del estudio: siguen el scroll sin frenarlo */
(function () {
  var b = document.querySelector(".sala");
  if (!b) return;
  var s = b.querySelectorAll(".sala-palabras span"), cuadro = 0;
  function pintar() {
    cuadro = 0;
    var r = b.getBoundingClientRect(), p = (innerHeight - r.top) / (innerHeight + r.height);
    [].forEach.call(s, function (e, i) { e.classList.toggle("ver", p > .34 + i * .07); });
  }
  addEventListener("scroll", function () { if (!cuadro) cuadro = requestAnimationFrame(pintar); }, { passive: true });
  pintar();
})();

/* Quien pide menos movimiento ve el primer cuadro, quieto */
(function () {
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  [].forEach.call(document.querySelectorAll(".sala-cine video, .clase video"), function (v) { v.removeAttribute("autoplay"); v.pause(); v.load(); });
})();
