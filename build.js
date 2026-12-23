#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════
   THRIVE — generador de las landings

   Lee config.js y _template-landing.html, y escribe:
     index.html                  redirección de la raíz a /thrive/
     thrive/index.html           landing sin nombre (para redes)
     thrive/<slug>/index.html    una por clienta, con el nombre horneado

   Correr cada vez que cambien las referidas en config.js:
     node build.js

   Los assets se referencian desde la raíz del dominio (/assets/…),
   no en relativo. Por eso la profundidad de la carpeta ya no importa
   y no hace falta sustituir ninguna base. Requiere servir el sitio
   desde la raíz de un dominio — que es justo lo que hace
   healingthroughmovement.studio. Abrir los archivos con doble clic
   (file://) ya no funciona; usar el servidor local.
   ═══════════════════════════════════════════════════════════ */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const raiz = __dirname;
const tpl = fs.readFileSync(path.join(raiz, '_template-landing.html'), 'utf8');

/* config.js define window.THRIVE — se evalúa con un window de mentira */
const cfgSrc = fs.readFileSync(path.join(raiz, 'config.js'), 'utf8');
const sandbox = { window: {} };
new Function('window', cfgSrc)(sandbox.window);
const CFG = sandbox.window.THRIVE;

if (!CFG || !Array.isArray(CFG.referidas)) {
  console.error('✗ config.js no define window.THRIVE.referidas');
  process.exit(1);
}

/* Slugs que ya son rutas del sitio. Una clienta que se llamara así
   taparía el formulario o la confirmación de la clase. */
const RESERVADOS = new Set(['form', 'schedule', 'assets', 'invitacion']);

/* Escapa lo que se mete en un atributo HTML */
const attr = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/"/g, '&quot;')
  .replace(/</g, '&lt;').replace(/>/g, '&gt;');

function escribir(destino, referida) {
  const html = tpl.replace(/\{\{DATA_REFERIDA\}\}/g,
    referida ? ` data-referida="${attr(referida)}"` : '');
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, html);
  return html.length;
}

/* 1 · la raíz del dominio manda a la invitación.
   El día que HTM tenga home propia, este archivo se reemplaza. */
const redir = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta http-equiv="refresh" content="0; url=/thrive/">
<link rel="canonical" href="https://healingthroughmovement.studio/thrive/">
<meta name="robots" content="noindex, nofollow">
<title>Healing Through Movement</title>
</head>
<body>
<p>Ir a <a href="/thrive/">THRIVE</a>.</p>
<script>location.replace('/thrive/');</script>
</body>
</html>
`;
fs.writeFileSync(path.join(raiz, 'index.html'), redir);
console.log('✓ index.html'.padEnd(36) + '→ /thrive/');

/* 2 · landing sin nombre */
let n = escribir(path.join(raiz, 'thrive', 'index.html'), null);
console.log(`✓ thrive/index.html`.padEnd(36) + `(sin nombre)`.padEnd(14) + `${(n/1024).toFixed(0)} KB`);

/* 3 · una por clienta */
const vistos = new Set();

for (const r of CFG.referidas) {
  if (!r || !r.slug || !r.nombre) { console.warn('⚠ entrada incompleta, se salta:', r); continue; }
  if (!/^[a-z0-9-]+$/.test(r.slug)) {
    console.warn(`⚠ slug inválido "${r.slug}" — solo minúsculas, números y guiones. Se salta.`);
    continue;
  }
  if (RESERVADOS.has(r.slug)) {
    console.warn(`⚠ slug reservado "${r.slug}" — esa ruta ya es del sitio. Se salta.`);
    continue;
  }
  if (vistos.has(r.slug)) { console.warn(`⚠ slug repetido "${r.slug}", se salta`); continue; }
  vistos.add(r.slug);

  const size = escribir(path.join(raiz, 'thrive', r.slug, 'index.html'), r.nombre);
  console.log(`✓ thrive/${r.slug}/index.html`.padEnd(36) + `${r.nombre}`.padEnd(14) + `${(size/1024).toFixed(0)} KB`);
}

/* 3.5 · la landing privada — invitación directa
   Reutiliza dos secciones ENTERAS de la pública: «qué recibís» y los
   planes. Se extraen de la plantilla pública al construir, en vez de
   copiarlas al archivo privado, porque copiadas se separan: alguien
   cambia un precio en una y no en la otra, y nadie se entera hasta que
   una clienta ve dos números distintos.

   Los botones de plan sí se reescriben: en la pública dicen «Quiero
   probar» y llevan al ancla de invitación; acá no hay clase de prueba,
   así que dicen «Me interesa» y llevan al formulario corto con el grupo
   ya elegido. */
(function () {
  const priv = path.join(raiz, '_template-privada.html');
  if (!fs.existsSync(priv)) return;

  /* Corta desde el banner pedido hasta el banner siguiente. Sirve para
     cualquier bloque sin importar si es <section> o <div> — la portada es
     un div y la primera versión de esto, que cortaba en </section>, no la
     encontraba. */
  const sacar = (banner) => {
    const abre = tpl.search(new RegExp('<!-- ═+ ' + banner + ' ═+'));
    if (abre === -1) { console.warn(`⚠ no encontré la sección "${banner}" en la plantilla pública`); return ''; }
    const resto = tpl.slice(abre);
    const sig = resto.slice(1).search(/<!-- ═{5,}/);
    return (sig === -1 ? resto : resto.slice(0, sig + 1)).trimEnd();
  };

  let planes = sacar('PLANES');
  /* «Quiero probar THRIVE 2X» → «Me interesa THRIVE 2X», y al formulario
     corto en vez de al ancla. El grupo viaja en ?plan= y el formulario lo
     deja contestado: ya lo eligió una vez. */
  planes = planes.replace(/>Quiero probar THRIVE (2X|3X)</g, '>Me interesa THRIVE $1<');

  const html = fs.readFileSync(priv, 'utf8')
    /* La portada es la misma de la pública, sello animado incluido: Ivan
       la pidió igual el 29 ago 2026. Extraída y no copiada, para que el
       sello de diecisiete caminos exista una sola vez en el proyecto. */
    .replace('{{PORTADA}}', sacar('PORTADA'))
    .replace('{{QUE_RECIBIS}}', sacar('QUÉ RECIBÍS'))
    .replace('{{TESTIMONIOS}}', sacar('TESTIMONIOS'))
    .replace('{{COACH}}', sacar('COACH'))
    .replace('{{PLANES}}', planes);

  const destino = path.join(raiz, 'thrive', 'invitacion', 'index.html');
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, html);
  console.log('✓ thrive/invitacion/index.html'.padEnd(36) + '(invitación directa)'.padEnd(14) + `${(html.length/1024).toFixed(0)} KB`);
})();

/* 4 · barrer landings de clientas que ya no están en config.
   Si a alguien se le quita el link, su página tiene que dejar de existir,
   no quedarse publicada porque nadie la borró a mano. */
const barridas = [];
for (const entrada of fs.readdirSync(path.join(raiz, 'thrive'), { withFileTypes: true })) {
  if (!entrada.isDirectory()) continue;
  if (RESERVADOS.has(entrada.name) || vistos.has(entrada.name)) continue;
  fs.rmSync(path.join(raiz, 'thrive', entrada.name), { recursive: true, force: true });
  barridas.push(entrada.name);
}
if (barridas.length) console.log(`\n· barridas (ya no están en config): ${barridas.join(', ')}`);

/* 5 · sellar los assets con la huella de su contenido.
   Sin esto, un navegador que ya visitó el sitio se queda con el CSS o el
   JS viejo hasta diez minutos (Pages manda cache-control: max-age=600) y
   ve el HTML nuevo sin sus estilos. Al cambiar la huella, la URL cambia y
   el navegador está obligado a bajarlo de nuevo. */
function huella(rel) {
  const abs = path.join(raiz, rel);
  if (!fs.existsSync(abs)) return null;
  return crypto.createHash('sha1').update(fs.readFileSync(abs)).digest('hex').slice(0, 8);
}

const SELLOS = {
  '/assets/css/thrive.css': huella('assets/css/thrive.css'),
  '/assets/js/thrive.js':   huella('assets/js/thrive.js'),
  '/assets/css/fresco.css': huella('assets/css/fresco.css'),
  '/assets/js/fresco.js':   huella('assets/js/fresco.js'),
  '/config.js':             huella('config.js')
};

function htmlsDe(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '.git' || e.name === 'node_modules') continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...htmlsDe(full));
    /* Las plantillas no se sellan: no se publican, y sellarlas las deja
       modificadas después de cada build sin que nadie las haya tocado. */
    else if (e.name.endsWith('.html') && !e.name.startsWith('_template-')) out.push(full);
  }
  return out;
}

let sellados = 0;
for (const f of htmlsDe(raiz)) {
  let html = fs.readFileSync(f, 'utf8');
  const antes = html;
  for (const [ruta, sello] of Object.entries(SELLOS)) {
    if (!sello) continue;
    const re = new RegExp(ruta.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\?v=[a-f0-9]+)?', 'g');
    html = html.replace(re, ruta + '?v=' + sello);
  }
  if (html !== antes) { fs.writeFileSync(f, html); sellados++; }
}
console.log(`\n· ${sellados} páginas selladas · css ${SELLOS['/assets/css/thrive.css']} · js ${SELLOS['/assets/js/thrive.js']} · config ${SELLOS['/config.js']}`);

/* 6 · avisos que importan antes de publicar */
console.log('');
const pendientes = [];
if (!CFG.whatsapp || /^5040+$/.test(CFG.whatsapp) || CFG.whatsapp === '50400000000')
  pendientes.push('El WhatsApp de Denisse sigue siendo un número de relleno — los botones no funcionan.');
if (!/^https:\/\/healingthroughmovement\.studio$/.test((CFG.baseUrl || '').replace(/\/$/, '')))
  pendientes.push(`baseUrl es "${CFG.baseUrl}" — debería ser https://healingthroughmovement.studio`);
if (!CFG.supabase || !CFG.supabase.enabled)
  pendientes.push('Supabase apagado: el screening funciona pero las respuestas no se guardan.');
if (!CFG.clase || !CFG.clase.mapa)
  pendientes.push('Falta el link de la ficha de HTM en Google Maps — sin él la confirmación no lleva a nadie al estudio.');
if (!CFG.clase || !CFG.clase.direccion)
  pendientes.push('Falta la dirección exacta: Google Calendar no puede abrir navegación sin ella.');
/* El aviso de los nombres de ejemplo murió con la lista: desde el 26 ago
   el link de invitación es uno solo y sin personalizar, así que no hay
   nombres que confirmar. Si alguna vez vuelven las landings por clienta,
   este aviso vuelve con ellas. */

/* La fecha de la clase de prueba ya no vive acá: Denisse se la asigna a
   cada clienta desde el panel, y el link del pase la lleva adentro. Este
   aviso avisaba de una fecha global que la página ya no lee, así que era
   una alarma falsa en cada build. */

/* El cierre de inscripciones SÍ se avisa, y fuerte (16 sep 2026).
   Este aviso existe por un caso real: el 14 de septiembre la landing
   llevaba seis días en vivo diciendo «Las inscripciones cierran el 8 de
   septiembre». La página ahora se corrige sola en el navegador, así que
   nadie ve una invitación muerta — pero eso tapa el síntoma, no el hueco:
   una edición cerrada sigue siendo una landing sin nada que ofrecer.
   Esto lo dice en voz alta cada vez que se construye. */
const cierre = CFG.inscripciones && CFG.inscripciones.cierreISO
  ? new Date(CFG.inscripciones.cierreISO) : null;
if (!cierre || isNaN(cierre.getTime())) {
  pendientes.push('config.inscripciones.cierreISO falta o no es una fecha — la landing se queda en «abierta» para siempre.');
} else {
  /* Por día de calendario en Honduras, igual que thrive.js y el pase. */
  const diaHN = (d) => {
    const v = {};
    new Intl.DateTimeFormat('es-HN', {
      timeZone: 'America/Tegucigalpa', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(d).forEach(x => { v[x.type] = x.value; });
    return Date.UTC(+v.year, +v.month - 1, +v.day);
  };
  const faltan = Math.round((diaHN(cierre) - diaHN(new Date())) / 86400000);
  const escrito = new Intl.DateTimeFormat('es-HN', {
    timeZone: 'America/Tegucigalpa', day: 'numeric', month: 'long'
  }).format(cierre);
  if (faltan < 0)
    pendientes.push(`Las inscripciones cerraron el ${escrito} (hace ${-faltan} ${-faltan === 1 ? 'día' : 'días'}). La landing muestra «ya cerraron». Si abre otra edición, actualizá config.inscripciones.cierreISO.`);
  else if (faltan === 0)
    pendientes.push(`Hoy es el último día de inscripción (${escrito}). Mañana la landing pasa a «ya cerraron».`);
}

if (pendientes.length) {
  console.log('Antes de publicar:');
  pendientes.forEach(p => console.log('  · ' + p));
} else {
  console.log('Sin pendientes. Listo para publicar.');
}
console.log(`\n${vistos.size} landings con nombre + 1 sin nombre + la redirección de la raíz.`);
