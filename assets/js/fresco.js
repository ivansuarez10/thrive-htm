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

/* Movimiento de la landing (28 dic 2026). Sin animation-timeline, para que corra en cualquier Safari de iPhone:
   IntersectionObserver para lo que pasa una vez y un solo rAF para lo que sigue al scroll.
   Sin JS, sin IO o con Reducir movimiento no se oculta ni se mueve nada. */
(function () {
  "use strict";
  var root = document.documentElement;
  if (!root.classList.contains("eje")) return;
  /* iOS solo aplica :active si hay un escucha de toque */
  document.addEventListener("touchstart", function () {}, { passive: true });
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var $ = function (q) { return [].slice.call(document.querySelectorAll(q)); };

  /* Una vez */
  $(".semana").forEach(function (s) {
    [].forEach.call(s.querySelectorAll(".si"), function (d, i) { d.style.setProperty("--i", i); });
  });
  $(".arranque-fecha b").forEach(function (b) {
    var s = document.createElement("span");
    while (b.firstChild) s.appendChild(b.firstChild);
    b.appendChild(s);
  });
  root.classList.add("mov");
  function unaVez(sel, clase, margen) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add(clase); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -" + margen + "% 0px", threshold: 0.2 });
    $(sel).forEach(function (el) { io.observe(el); });
  }
  unaVez(".semana", "lleno", 14);
  unaVez(".arranque-fecha b", "sube", 6);
  unaVez(".resenas", "lleno", 18);

  /* Ligado al scroll */
  var pasos = $(".camino li");
  var banda = document.querySelector(".duda");
  var sala = document.querySelector(".sala-cine");
  var coach = document.querySelector(".coach-foto");
  var sello = document.querySelector("#invitacion .seal");
  var cuadro = 0;
  function tramo(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  /* 0 cuando el borde de arriba entra por abajo, 1 tras recorrer `largo` de pantalla */
  function avance(el, largo) { return tramo((innerHeight - el.getBoundingClientRect().top) / (innerHeight * largo)); }
  function abrir(el, largo, lado, radio) {
    if (!el) return;
    var q = 1 - avance(el, largo);
    el.style.clipPath = q > 0.001 ? "inset(0 " + (q * lado).toFixed(1) + "px round " + (q * radio).toFixed(1) + "px)" : "";
  }
  function pintar() {
    cuadro = 0;
    var linea = innerHeight * 0.74;
    pasos.forEach(function (li) {
      var r = li.getBoundingClientRect(), d = linea - r.top - 12;
      li.classList.toggle("on", d > 0);
      li.style.setProperty("--t", tramo(d / r.height).toFixed(3));
    });
    abrir(banda, 0.5, 18, 26);   /* la banda teal se abre hasta los bordes (el texto tiene 22 px de margen) */
    abrir(sala, 0.62, 22, 24);   /* el video del estudio, igual */
    if (coach) coach.style.scale = (0.8 + 0.2 * avance(coach, 0.55)).toFixed(3);
    if (sello) sello.style.rotate = (-60 * (1 - avance(sello, 0.6))).toFixed(1) + "deg";
  }
  function pedir() { if (!cuadro) cuadro = requestAnimationFrame(pintar); }
  document.addEventListener("scroll", pedir, { passive: true, capture: true });
  addEventListener("resize", pedir);
  addEventListener("load", pedir);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { cuadro = 0; pedir(); } });
  pintar();
})();

/* Selector de nivel (28 dic 2026): Foundations / Intermediate. Sin este script los dos niveles se leen completos. */
(function () {
  "use strict";
  var tabs = document.querySelector(".niv-tabs");
  if (!tabs) return;
  var botones = [].slice.call(tabs.querySelectorAll('[role="tab"]'));
  var paneles = botones.map(function (b) { return document.getElementById(b.getAttribute("aria-controls")); });
  if (paneles.some(function (p) { return !p; })) return;
  document.documentElement.classList.add("niv");
  tabs.hidden = false;
  var actual = 0;
  function elegir(n, porUsuario) {
    if (n === actual && porUsuario) return;
    var dir = n > actual ? 1 : -1;
    actual = n;
    botones.forEach(function (b, i) {
      b.setAttribute("aria-selected", i === n ? "true" : "false");
      b.tabIndex = i === n ? 0 : -1;
      paneles[i].hidden = i !== n;
    });
    tabs.setAttribute("data-sel", n ? "i" : "f");
    if (!porUsuario) return;
    var p = paneles[n];
    p.style.setProperty("--dir", dir);
    p.classList.remove("entra"); void p.offsetWidth; p.classList.add("entra");
    /* la semana vuelve a llenarse con los días del nivel elegido */
    [].forEach.call(p.querySelectorAll(".semana"), function (s) { s.classList.remove("lleno"); void s.offsetWidth; s.classList.add("lleno"); });
    /* si el selector ya está pegado arriba, el contenido nuevo arranca debajo de él */
    if (tabs.getBoundingClientRect().top <= 1) {
      var y = p.getBoundingClientRect().top + scrollY - tabs.offsetHeight;
      scrollTo({ top: y, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
    dispatchEvent(new Event("resize"));
  }
  botones.forEach(function (b, i) {
    b.addEventListener("click", function () { elegir(i, true); });
    b.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      var n = (i + (e.key === "ArrowRight" ? 1 : botones.length - 1)) % botones.length;
      elegir(n, true); botones[n].focus();
    });
  });
  /* el fondo del selector aparece solo cuando queda pegado arriba */
  function pegado() { tabs.classList.toggle("pegado", tabs.getBoundingClientRect().top <= 0); }
  document.addEventListener("scroll", pegado, { passive: true });
  elegir(0, false); pegado();
})();

/* Clase de prueba: cada fecha se quita sola cuando su hora ya pasó (Denisse, 28 dic 2026).
   data-hasta trae el inicio con su desfase de Honduras, así que no depende del reloj local. */
(function () {
  var lista = document.querySelector(".prueba-fechas");
  if (!lista) return;
  function barrer() {
    var ahora = Date.now(), quedan = 0;
    [].forEach.call(lista.children, function (li) {
      var t = Date.parse(li.getAttribute("data-hasta"));
      var paso = !isNaN(t) && t <= ahora;
      li.hidden = paso;
      if (!paso) quedan++;
    });
    lista.hidden = quedan === 0;
    var primero = lista.querySelector("li:not([hidden])");
    [].forEach.call(lista.children, function (li) { li.style.borderTop = li === primero ? "" : "0"; });
  }
  barrer();
  setInterval(barrer, 60000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) barrer(); });
})();

/* El botón fijo del celular baja a las tarjetas de precio (Denisse, 28 dic 2026). Sin JS el ancla salta igual. */
(function () {
  var a = document.querySelector('.d-barra a[href="#grupos"]'), d = document.getElementById("grupos");
  if (!a || !d) return;
  a.addEventListener("click", function (e) {
    e.preventDefault();
    var suave = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    d.scrollIntoView({ behavior: suave ? "smooth" : "auto", block: "start" });
  });
})();
