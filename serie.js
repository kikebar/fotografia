const $ = id => document.getElementById(id);
const tira = $('tira'), pagina = $('pagina');
const fotos = [...tira.querySelectorAll('.foto')], miniaturas = [...$('rejilla').children];
const suave = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

// Posición: 0 es la foto de inicio; 1..N, las fotos de la tira.
let actual = 0, destino = null, finDestino;
const enInicio = () => pagina.scrollTop < $('serie').offsetTop / 2;
const izquierda = n => fotos[n - 1].offsetLeft + fotos[n - 1].offsetWidth / 2 - tira.clientWidth / 2;

function ir(n, modo = suave()) {
  n = Math.max(0, Math.min(fotos.length, n));
  if (Math.abs(n - actual) > 3) modo = 'auto';  // los saltos largos, sin recorrido
  destino = n;
  clearTimeout(finDestino);
  finDestino = setTimeout(() => { destino = null; leer(); }, modo === 'auto' ? 60 : 900);
  if (n) tira.scrollTo({ left: izquierda(n), behavior: enInicio() ? 'auto' : modo });
  pagina.scrollTo({ top: n ? $('serie').offsetTop : 0, behavior: modo });
  marcar(n);
}

function marcar(n) {
  actual = n;
  $('cuenta').textContent = n ? `${n} / ${fotos.length}` : `${fotos.length} ${$('cuenta').dataset.fotos}`;
  $('ant').disabled = n === 0;
  $('sig').disabled = n === fotos.length;
  if (vista() === 'serie') history.replaceState(null, '', n ? `#${n}` : location.pathname);
}

function leer() {
  if (destino !== null || vista() !== 'serie') return;
  if (enInicio()) { if (actual) marcar(0); return; }
  let mejor = 1, d = Infinity;
  for (let n = 1; n <= fotos.length; n++) {
    const x = Math.abs(izquierda(n) - tira.scrollLeft);
    if (x < d) { d = x; mejor = n; }
  }
  if (mejor !== actual) marcar(mejor);
}
tira.addEventListener('scroll', () => requestAnimationFrame(leer), { passive: true });
pagina.addEventListener('scroll', e => {
  if (e.target !== pagina) return;
  // La inercia con la que se llega a la tira no debe hacer pasar fotos.
  ultimaRueda = performance.now(); deltaPrevio = Infinity;
  requestAnimationFrame(leer);
}, { passive: true });
pagina.addEventListener('touchstart', () => { destino = null; }, { passive: true });

// La rueda del ratón avanza de foto en foto; el gesto horizontal del panel táctil es el nativo.
let ultimoPaso = 0, ultimaRueda = 0, deltaPrevio = 0;
tira.addEventListener('wheel', e => {
  if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) { destino = null; return; }
  e.preventDefault();
  const t = performance.now(), d = Math.abs(e.deltaY);
  // Se ignora la inercia: solo cuenta un gesto nuevo o un impulso claramente mayor.
  const nuevo = t - ultimaRueda > 120 || d > deltaPrevio * 1.5 + 10;
  if (t - ultimaRueda > 120) deltaPrevio = 0;
  ultimaRueda = t; deltaPrevio = deltaPrevio === Infinity ? Infinity : d;
  if (!nuevo || t - ultimoPaso < 220) return;
  ultimoPaso = t;
  ir(actual + Math.sign(e.deltaY));
}, { passive: false });

// Vistas, guardadas en la dirección: #7, #7/ampliada, #indice
const vista = () => location.hash === '#indice' ? 'indice' : location.hash.endsWith('/ampliada') ? 'ampliada' : 'serie';
function abrir(h) { history.pushState(null, '', h); pintar(); }

function pintar() {
  const v = vista(), n = Math.min(fotos.length, parseInt(location.hash.slice(1), 10) || 0);
  $('indice').hidden = v !== 'indice';
  $('ampliada').hidden = v !== 'ampliada';
  pagina.inert = $('cabecera').inert = v !== 'serie';
  if (v === 'indice') { miniaturas[Math.max(0, actual - 1)].focus(); return; }
  ir(n, 'auto');
  if (v === 'ampliada' && n) {
    const im = fotos[n - 1].firstElementChild.cloneNode();
    im.style.cssText = fotos[n - 1].style.cssText; im.sizes = '100vw'; im.loading = 'eager';
    $('ampliada').replaceChildren(im);
    $('ampliada').focus({ preventScroll: true });
  } else tira.focus({ preventScroll: true });
}
addEventListener('popstate', pintar);

const cerrar = () => abrir(actual ? `#${actual}` : location.pathname);
fotos.forEach((b, i) => b.onclick = () => i + 1 === actual ? abrir(`#${i + 1}/ampliada`) : ir(i + 1));
miniaturas.forEach((b, i) => b.onclick = () => abrir(`#${i + 1}`));
$('entrar').onclick = $('ver').onclick = () => ir(1);
$('ampliada').onclick = $('cerrarIndice').onclick = cerrar;
$('verIndice').onclick = () => abrir('#indice');
$('ant').onclick = () => ir(actual - 1);
$('sig').onclick = () => ir(actual + 1);

addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const v = vista();
  if (e.key === 'Escape' && v !== 'serie') return cerrar();
  if (v === 'indice') return;
  const enControl = e.target.closest('a, button') && e.target !== $('ampliada');
  const n = { ArrowRight: actual + 1, ArrowLeft: actual - 1, Home: 0, End: fotos.length,
    ...(actual ? { ArrowUp: 0, PageUp: 0 } : { ArrowDown: 1, PageDown: 1, ...(enControl ? {} : { ' ': 1 }) }) }[e.key];
  if (n === undefined) return;
  e.preventDefault();
  if (v === 'ampliada') {
    if (n >= 1 && n <= fotos.length) { history.replaceState(null, '', `#${n}/ampliada`); pintar(); }
  } else ir(n);
});

addEventListener('resize', () => ir(actual, 'auto'));
pintar();
