// Lavabos BCN - lee data/lavabos.csv y lo muestra en un mapa.
let lavabos = [];
let miPos = null;
let marcadores = [];

const mapa = new maplibregl.Map({
  container: 'mapa',
  style: 'https://tiles.openfreemap.org/styles/liberty',
  center: [2.1686, 41.3874], // [lon, lat]
  zoom: 12
});
mapa.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
let miMarcador = null;

// --- CSV (soporta comillas y comas dentro de campos) ---
function parseCSV(texto) {
  texto = texto.replace(/^\uFEFF/, '');
  const l1 = texto.split('\n', 1)[0];
  const sep = l1.split(';').length > l1.split(',').length ? ';' : ',';
  const filas = []; let fila = [], campo = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      fila.push(campo); campo = '';
      if (fila.some(x => x.trim() !== '')) filas.push(fila);
      fila = [];
    } else campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  const [cab, ...resto] = filas;
  return resto.map(f => Object.fromEntries(cab.map((k, i) => [k.trim(), (f[i] || '').trim()])));
}

const si = v => ['si', 'sí', 's', 'yes', '1', 'true'].includes(String(v).toLowerCase());

// --- Horario ---
// Formato (columna "horario"): "24h" | "L-V 09:00-14:00" | "L-D 08:00-14:00,16:00-20:00" | "S,D 10:00-13:00" | "09:00-22:00" (todos los días)
// Se pueden unir bloques con ";". Días: L M X J V S D (X = miércoles). Si está vacío o no se entiende: "sin datos".
const ORDEN_DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
function diasDe(spec) {
  const set = new Set();
  for (const parte of spec.split(',')) {
    const [a, b] = parte.split('-');
    let i = ORDEN_DIAS.indexOf(a); const fin = ORDEN_DIAS.indexOf(b || a);
    if (i < 0 || fin < 0) return null;
    for (let n = 0; n < 7; n++) { set.add(i); if (i === fin) break; i = (i + 1) % 7; }
  }
  return set;
}
function abiertoAhora(horario, ahora = new Date()) {
  const h = (horario || '').trim();
  if (!h) return null;
  const dia = (ahora.getDay() + 6) % 7; // 0 = lunes
  const m = ahora.getHours() * 60 + ahora.getMinutes();
  let valido = false;
  for (const bloque of h.split(';')) {
    const r = bloque.trim().match(/^(?:([LMXJVSD](?:[-,][LMXJVSD])*)\s+)?(24h|\d{1,2}:\d{2}-\d{1,2}:\d{2}(?:,\d{1,2}:\d{2}-\d{1,2}:\d{2})*)$/i);
    if (!r) continue;
    const dias = r[1] ? diasDe(r[1].toUpperCase()) : new Set([0, 1, 2, 3, 4, 5, 6]);
    if (!dias) continue;
    valido = true;
    if (!dias.has(dia)) continue;
    if (r[2].toLowerCase() === '24h') return true;
    for (const f of r[2].split(',')) {
      const [a, b] = f.split('-').map(x => { const [hh, mm] = x.split(':'); return +hh * 60 + +mm; });
      if (b > a ? (m >= a && m < b) : (m >= a || m < b)) return true;
    }
  }
  return valido ? false : null; // null = no sabemos
}

function distanciaM(a, b) {
  const R = 6371000, rad = x => x * Math.PI / 180;
  const dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
const fmtDist = m => m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function filtrados() {
  const g = document.getElementById('f-gratis').checked;
  const a = document.getElementById('f-accesible').checked;
  const c = document.getElementById('f-cambiador').checked;
  const o = document.getElementById('f-abierto').checked;
  const ac = document.getElementById('f-libre').checked;
  let res = lavabos.filter(l => l.estado !== 'cerrado'
    && (!g || /^(gratis|gratuito|0)/i.test(l.precio))
    && (!a || si(l.accesible))
    && (!c || si(l.cambiador))
    && (!o || abiertoAhora(l.horario) === true)
    && (!ac || l.acceso_libre === 'si'));
  if (miPos) {
    res.forEach(l => l._d = distanciaM(miPos, [l.lat, l.lon]));
    res.sort((x, y) => x._d - y._d);
  }
  return res;
}

function pintar() {
  const lista = document.getElementById('lista');
  marcadores.forEach(m => m.remove()); marcadores = []; lista.innerHTML = '';
  const res = filtrados();
  if (!res.length) lista.innerHTML = '<li>No hay lavabos con estos filtros.</li>';
  for (const l of res) {
    const ab = abiertoAhora(l.horario);
    const popup = `<strong>${esc(l.nombre)}</strong><br>${esc(l.direccion)}<br>Horario: ${esc(l.horario_texto || l.horario || 'sin datos')}<br>Precio: ${esc(l.precio || 'sin datos')}`
      + `<br><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lon}&travelmode=walking">Cómo llegar</a>`;
    const mk = new maplibregl.Marker({ color: '#0f766e' }).setLngLat([l.lon, l.lat])
      .setPopup(new maplibregl.Popup({ offset: 28 }).setHTML(popup)).addTo(mapa);
    marcadores.push(mk);
    const li = document.createElement('li');
    li.innerHTML = `<strong>${esc(l.nombre)}</strong><span class="meta">${esc(l.direccion)}${l._d != null && miPos ? ' · ' + fmtDist(l._d) : ''}</span><br>`
      + (ab === true ? '<span class="tag ok">Abierto</span>' : ab === false ? '<span class="tag no">Cerrado ahora</span>' : '')
      + `<span class="tag">${esc(l.precio || 'precio ?')}</span>`
      + (l.acceso_libre === 'si' ? '<span class="tag ok">Acceso libre</span>' : l.acceso_libre === 'no' ? '<span class="tag no">Solo clientes</span>' : l.acceso_libre === 'dudoso' ? '<span class="tag">Acceso por confirmar</span>' : '')
      + (si(l.accesible) ? '<span class="tag">♿ Accesible</span>' : l.accesible === 'parcial' ? '<span class="tag">♿ Parcial</span>' : '')
      + (si(l.cambiador) ? '<span class="tag">🍼 Cambiador</span>' : '')
      + (l.estado === 'por_verificar' ? '<span class="tag">⚠ Por verificar</span>' : '')
      + (l.horario_texto ? '<br><span class="meta">🕒 ' + esc(l.horario_texto.length > 140 ? l.horario_texto.slice(0, 140) + '…' : l.horario_texto) + '</span>' : '');
    li.onclick = () => { mapa.flyTo({ center: [l.lon, l.lat], zoom: 17 }); if (!mk.getPopup().isOpen()) mk.togglePopup(); };
    lista.appendChild(li);
  }
}

document.querySelectorAll('.filtros input').forEach(i => i.addEventListener('change', pintar));
document.getElementById('btn-ubicacion').onclick = () => {
  if (!navigator.geolocation) return alert('Tu navegador no permite geolocalización.');
  navigator.geolocation.getCurrentPosition(p => {
    miPos = [p.coords.latitude, p.coords.longitude];
    if (miMarcador) miMarcador.remove();
    const punto = document.createElement('div');
    punto.style.cssText = 'width:16px;height:16px;border-radius:50%;background:#2563eb;border:3px solid #fff;box-shadow:0 0 4px rgba(0,0,0,.5)';
    miMarcador = new maplibregl.Marker({ element: punto }).setLngLat([miPos[1], miPos[0]]).addTo(mapa);
    mapa.flyTo({ center: [miPos[1], miPos[0]], zoom: 16 }); pintar();
  }, () => alert('No se pudo obtener tu ubicación.'), { enableHighAccuracy: true, timeout: 10000 });
};

fetch('data/lavabos.csv').then(r => r.text()).then(t => {
  lavabos = parseCSV(t).filter(l => !isNaN(parseFloat(l.lat)) && !isNaN(parseFloat(l.lon)))
    .map(l => ({ ...l, lat: parseFloat(l.lat), lon: parseFloat(l.lon) }));
  pintar();
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
