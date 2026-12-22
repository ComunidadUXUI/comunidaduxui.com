// Mirada de auditor · medición propia: eventos del recorrido y resultado final. Sin cookies.
// El único dato personal es el correo, y solo si la persona pide su desglose.
import { CONFIG } from "./config.js?v=1.2.6";
import { VERSION } from "./instrumento.js?v=1.2.6";

const q = new URLSearchParams(location.search);
export const ORIGEN = (q.get("utm_source") || q.get("desde") || (q.has("reto") ? "reto" : "") || "directo").slice(0, 40);
// ?desde=paso0 (el enlace del Paso 0 en Skool) solo etiqueta el origen: la persona ve lo mismo que el resto,
// con el pedido de correo y la invitación a la comunidad (Anita, 19/11/2026).
// ?entrada=juego empieza directo en la primera pantalla (para anuncios).
export const ENTRADA_JUEGO = q.get("entrada") === "juego";
// ?primero=camino pone el camino y su precio antes del pedido de correo (para quienes ya están en la lista).
export const PRIMERO_CAMINO = q.get("primero") === "camino";
// Quien llega desde el classroom de Skool ya es parte de la comunidad: en vez de la oferta ve un botón para volver (Anita, 23/11/2026).
// Se recuerda en el navegador para que el enlace del correo (que no lleva el origen) muestre lo mismo.
export const DE_COMUNIDAD = (() => {
  const si = ORIGEN === "classroom";
  try { if (si) localStorage.setItem("mirada-comunidad", "1"); return si || localStorage.getItem("mirada-comunidad") === "1"; } catch (e) { return si; }
})();
// También cuenta como local la red de casa (192.168.x.x, 10.x.x.x): así se prueba desde el teléfono sin medir ni enviar correos.
export const LOCAL = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) || /^(192\.168|10\.\d+|172\.(1[6-9]|2\d|3[01]))\.\d+\.\d+$/.test(location.hostname);

function sesion() {
  try {
    let s = sessionStorage.getItem("mirada-sesion");
    if (!s) { s = crypto.randomUUID(); sessionStorage.setItem("mirada-sesion", s); }
    return s;
  } catch (e) { return "sin-sesion"; }
}
function enviar(tabla, fila) {
  if (!CONFIG.supabaseUrl || LOCAL) return Promise.resolve(false); // en local no se mide: las pruebas no ensucian los números
  return fetch(`${CONFIG.supabaseUrl}/rest/v1/${tabla}`, {
    method: "POST", keepalive: true,
    headers: { apikey: CONFIG.supabaseKey, Authorization: `Bearer ${CONFIG.supabaseKey}`, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify(fila),
  }).then((r) => r.ok).catch(() => false);
}
// Tipo de dispositivo, en grueso y sin identificar a nadie: ancho de la ventana y si la pantalla es táctil (1/12/2026).
// No se guarda el navegador ni el modelo. Va en cada evento, así se puede leer por partida.
function dispositivo() {
  try {
    const w = Math.min(window.innerWidth, window.screen?.width || window.innerWidth), tactil = matchMedia("(pointer: coarse)").matches;
    return { disp: w < 600 ? "telefono" : w < 1024 && tactil ? "tableta" : "computadora", tactil };
  } catch (e) { return {}; }
}
// ---------- Hotjar (pedido de Anita, 6/12/2026) ----------
// Suma grabaciones y mapas de calor a la medición propia. A diferencia de esta, Hotjar SÍ usa cookies.
// No carga: en local, en las vistas de revisión (?vista), ni con zona horaria europea (ahí la ley pide permiso antes
// de cargarlo y el juego no tiene aviso de cookies). El correo y el texto libre llevan data-hj-suppress: no se graban.
const EN_EUROPA = (() => { try { return /^(Europe\/|Atlantic\/(Canary|Madeira|Azores|Faroe|Reykjavik)|Africa\/Ceuta|Arctic\/)/.test(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch (e) { return true; } })();
if (CONFIG.hotjarId && !LOCAL && !q.has("vista") && !EN_EUROPA) {
  (function (h, o, t, j, a, r) {
    h.hj = h.hj || function () { (h.hj.q = h.hj.q || []).push(arguments); };
    h._hjSettings = { hjid: CONFIG.hotjarId, hjsv: 6 };
    a = o.getElementsByTagName("head")[0]; r = o.createElement("script"); r.async = 1;
    r.src = t + h._hjSettings.hjid + j + h._hjSettings.hjsv; a.appendChild(r);
  })(window, document, "https://static.hotjar.com/c/hotjar-", ".js?sv=");
}
// El juego no cambia de dirección entre pantallas: se le avisa a Hotjar cada paso, para que separe los mapas de calor.
function aHotjar(nombre, extra) {
  try {
    if (typeof window.hj !== "function") return;
    if (nombre === "paso" && extra.id) window.hj("stateChange", location.pathname.replace(/\/$/, "") + "/paso/" + extra.id);
    else if (nombre === "fin") { window.hj("stateChange", location.pathname.replace(/\/$/, "") + "/resultado"); window.hj("event", "fin"); }
    else if (nombre !== "paso") window.hj("event", nombre);
  } catch (e) { /* sin Hotjar, el juego sigue igual */ }
}
// ---------- Pixel de Meta (pedido de Anita, 10/12/2026) ----------
// Para el retargeting: saber quién visitó el juego y quién lo terminó, y excluirlo o apuntarle en los anuncios.
// Mismas reglas que Hotjar (local, ?vista, Europa). autoConfig apagado: el pixel no lee botones ni formularios por su cuenta,
// solo recibe los tres eventos de abajo, y ninguno lleva datos personales.
if (CONFIG.metaPixelId && !LOCAL && !q.has("vista") && !EN_EUROPA) {
  !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
  window.fbq("set", "autoConfig", false, String(CONFIG.metaPixelId));
  window.fbq("init", String(CONFIG.metaPixelId));
  window.fbq("track", "PageView");
}
// JuegoTerminado: al ver el resultado (el mismo momento que el evento «fin» de Supabase), con el nivel alcanzado.
// ClicFormacion: clic en el botón que lleva a la Formación en Skool (evento «clic_skool»), salvo «Volver a la comunidad».
function aMeta(nombre, extra) {
  try {
    if (typeof window.fbq !== "function") return;
    if (nombre === "fin") window.fbq("trackCustom", "JuegoTerminado", { nivel: extra.nivel, version: VERSION });
    else if (nombre === "clic_skool" && !extra.vuelta) window.fbq("trackCustom", "ClicFormacion", { nivel: extra.nivel, lugar: extra.lugar });
  } catch (e) { /* sin pixel, el juego sigue igual */ }
}
export function evento(nombre, extra = {}) {
  aHotjar(nombre, extra);
  aMeta(nombre, extra);
  return enviar("auditor_eventos", { sesion: sesion(), nombre, extra: { ...extra, ...dispositivo() }, origen: ORIGEN, version: VERSION });
}
export function guardarResultado(R, S, tema) {
  return enviar("auditor_resultados", {
    sesion: sesion(), version: VERSION, origen: ORIGEN, nivel: R.nivel, salto: R.salto,
    puntos: R.puntos, hallados: R.hallados, falsas: Math.min(12, R.falsas), // la tabla admite hasta 12; con 4 marcas por pantalla el tope real es 14
    respuestas: { marcas: S.marcas, criterios: S.criterios, orden: S.orden, decir: S.decir, razones: Object.fromEntries(Object.entries(S.razones || {}).filter(([, v]) => v).map(([k, v]) => [k, String(v).slice(0, 300)])) },
    perfil: S.perfil || {}, tema,
    segundos: Math.min(7200, Math.round((Date.now() - S.t0) / 1000)),
  });
}
// Pide los resultados completos por correo. La función guarda el correo y envía el enlace con Resend.
// El alta a Minuto UX se da solo si la persona marcó la casilla (newsletter = true).
// Devuelve "enviado", "sin-envio" (se guardó, pero el correo no salió), "invalido" o "sin-conectar".
export async function pedirDesglose(correo, codigo, R, newsletter = false) {
  if (!CONFIG.desgloseUrl || LOCAL) return "sin-conectar"; // en local no sale ningún correo
  const r = await fetch(CONFIG.desgloseUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: CONFIG.supabaseKey, Authorization: `Bearer ${CONFIG.supabaseKey}` },
    body: JSON.stringify({ correo, codigo, newsletter: newsletter === true, sitio: location.origin + location.pathname, nivel: R.nivel, hallados: R.hallados, sesion: sesion(), origen: ORIGEN, version: VERSION }),
  });
  const j = await r.json().catch(() => ({}));
  if (r.status === 422) return "invalido";
  if (!r.ok) throw new Error("desglose " + r.status);
  return j.enviado ? "enviado" : "sin-envio";
}
