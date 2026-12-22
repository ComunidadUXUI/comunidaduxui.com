// Mirada de auditor · motor del juego.
// Regla (Anita, 19/11/2026): jugar y avanzar. Nada corrige ni explica en el camino;
// qué estaba bien y qué no se ve en el desglose, que llega por correo.
import { ENCARGO, PANTALLAS, ORDENAR, DECIR, MARCAS_MAX, VERSION, PERFIL, NOMBRE, PORTADA, PRACTICA, OTRA_RAZON, PREGUNTA_LIMPIA, BIEN } from "./instrumento.js?v=1.2.6";
import { PANTALLA_HTML } from "./pantallas.js?v=1.2.6";
import { mostrarResultado, mostrarDesglose, leerEnlace } from "./resultado.js?v=1.2.6";
import { evento, ENTRADA_JUEGO } from "./datos.js?v=1.2.6";
import { ic, esc } from "./util.js?v=1.2.6";

const PASOS = [
  { t: "portada" },
  { t: "mensaje" },
  { t: "pantalla", id: "foto" },
  { t: "perfil", i: 0 },
  { t: "pantalla", id: "zona" },
  { t: "pantalla", id: "revisar" },
  { t: "perfil", i: 1 },
  { t: "ordenar" },
  { t: "perfil", i: 2 },
  { t: "pantalla", id: "ia" },
  { t: "decir", i: 0 },
  { t: "perfil", i: 3 }, // la última pregunta personal va antes del último paso: el juego termina con el progreso completo
  { t: "decir", i: 1 },
];
const PRIMERO = PASOS.findIndex((p) => p.t === "pantalla");
const CLAVE = "mirada-v" + VERSION;
const main = document.getElementById("app");
const vivo = document.getElementById("vivo");
const aviso = document.getElementById("aviso");
const prog = document.getElementById("prog");
const sinMov = matchMedia("(prefers-reduced-motion: reduce)");
const angosto = matchMedia("(max-width: 56.24rem)");

let S = nuevo();
function nuevo() {
  // Con ?entrada=juego (anuncios) se empieza directo en la primera pantalla.
  return { v: VERSION, paso: ENTRADA_JUEGO ? PRIMERO : 0, fase: "marcar", q: 0, marcas: {}, criterios: {}, razones: {}, orden: [...ORDENAR.inicial], decir: {}, perfil: {}, mez: {}, t0: Date.now(), inicio: false, fin: false };
}
function guardar() { try { sessionStorage.setItem(CLAVE, JSON.stringify(S)); } catch (e) { /* sin almacenamiento: el juego sigue */ } }
function cargar() { try { const s = JSON.parse(sessionStorage.getItem(CLAVE)); if (s && s.v === VERSION) S = s; } catch (e) { /* estado ilegible: se empieza de cero */ } }

// ---------- utilidades ----------
let tAviso;
function avisar(texto, visible = true, ms = 2600) {
  vivo.textContent = ""; requestAnimationFrame(() => { vivo.textContent = texto; });
  if (!visible) return;
  aviso.textContent = texto; aviso.classList.add("on");
  clearTimeout(tAviso); tAviso = setTimeout(() => aviso.classList.remove("on"), ms);
}
function mezcla(id, n) {
  if (!S.mez[id]) { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } S.mez[id] = a; guardar(); }
  return S.mez[id];
}
// Progreso por segmentos, arriba y sin texto: uno por cada paso del juego, para saber cuántos son.
// Las preguntas personales no suman segmento y ahí se oculta: va solo la pregunta.
const CUENTAN = PASOS.map((p, i) => i).filter((i) => i >= PRIMERO && PASOS[i].t !== "perfil");
function pintarProgreso() {
  if (S.paso < PRIMERO || S.paso >= PASOS.length) { prog.hidden = true; return; }
  const enPerfil = PASOS[S.paso].t === "perfil", total = CUENTAN.length, hechos = CUENTAN.filter((i) => i < S.paso).length;
  prog.hidden = false; prog.classList.toggle("oculto", enPerfil);
  if (prog.querySelectorAll("i").length !== total) prog.innerHTML = `<span class="sr" id="prog-t"></span>` + `<i aria-hidden="true"><b></b></i>`.repeat(total);
  prog.querySelector("#prog-t").textContent = `Paso ${Math.min(hechos + 1, total)} de ${total}`;
  // Hechos: llenos. El paso en curso: empezado. El resto: vacío.
  prog.querySelectorAll("b").forEach((b, i) => { b.style.transform = `scaleX(${i < hechos ? 1 : i === hechos && !enPerfil ? 0.4 : 0})`; });
}
// Consigna en dos pesos: el contexto va liviano y la pregunta, fuerte.
function consignaHTML(o) {
  const contexto = (ENTRADA_JUEGO && o.contextoAnuncio) || o.contexto;
  return `<h1 class="consigna" id="consigna">${contexto ? `<span class="antes">${contexto}</span> ` : ""}<span class="grande">${o.consigna}</span></h1>`;
}
// El recorrido de 100 personas, dibujado: la caída se ve antes de leerla.
function embudoHTML() {
  const e = ORDENAR.embudo, max = e.pasos[0].n;
  const frase = `${e.titulo} ${e.pasos.slice(1).map((p) => `${p.n} ${p.t.toLowerCase()}`).join(", ")}.`;
  return `<div class="embudo" role="img" aria-label="${esc(frase)}"><p>${e.titulo}</p><div class="e-barras">${e.pasos.map((p) => `<div><b>${p.n}</b><i style="--h:${(p.n / max).toFixed(2)}"></i><span>${p.t}</span></div>`).join("")}</div></div>`;
}
function escalar() {
  const ancho = Math.min(window.innerWidth, 1248) - 32;
  let k;
  if (angosto.matches) k = Math.min(1, ancho / 390);
  else k = Math.max(0.62, Math.min(1, (window.innerHeight - 180) / 640));
  document.documentElement.style.setProperty("--k", k.toFixed(4));
  return k;
}
function enfocar(el) { if (!el) return; el.setAttribute("tabindex", "-1"); el.focus({ preventScroll: true }); }
function arriba() { window.scrollTo({ top: 0, behavior: sinMov.matches ? "auto" : "smooth" }); }
// Las opciones llevan la señal de un botón de radio: se elige una y se sigue con «Confirmar» (el botón de Patitas ya dice «Siguiente»).
// Hasta tocar «Confirmar» la respuesta se puede cambiar (prueba del 20/11/2026: con el avance automático no había revisión).
function conSiguiente(raiz, leer, elegir, seguir) {
  const ops = [...raiz.querySelectorAll(".op")], sig = raiz.querySelector("#sig"), otra = raiz.querySelector(".otra");
  const ver = () => {
    const v = leer();
    ops.forEach((b) => { const on = +b.dataset.i === v; b.classList.toggle("elegida", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
    sig.classList.toggle("p", v !== undefined); sig.classList.toggle("s", v === undefined);
    if (otra) otra.hidden = !ops.some((b) => b.dataset.otra && +b.dataset.i === v);
  };
  // Al elegir, «Confirmar» queda a la vista sin barra fija.
  ops.forEach((b) => b.addEventListener("click", () => { elegir(+b.dataset.i); guardar(); ver(); if (b.dataset.otra) otra.querySelector("textarea").focus({ preventScroll: true });
    sig.scrollIntoView({ block: "nearest", behavior: sinMov.matches ? "auto" : "smooth" }); }));
  sig.addEventListener("click", () => (leer() === undefined ? avisar("Elige una opción para seguir.") : seguir()));
  ver();
}

// ---------- flujo ----------
// Guardia contra el segundo toque a ciegas: una respuesta no se acepta en el primer instante de una pantalla nueva
// (solo con puntero; con teclado, detail es 0 y pasa).
let tPintado = 0;
main.addEventListener("click", (e) => {
  if (e.detail > 0 && performance.now() - tPintado < 450 && e.target.closest(".op, .sino button, #sig")) { e.stopPropagation(); e.preventDefault(); }
}, true);
// El segmento del paso en curso avanza dentro de la pantalla (0 a 1).
function avanzarSegmento(f) {
  const b = prog.querySelectorAll("b")[CUENTAN.filter((i) => i < S.paso).length];
  if (b) b.style.transform = `scaleX(${Math.min(1, f).toFixed(2)})`;
}
function pintar(conFoco = true) {
  guardar(); clearTimeout(tAviso); aviso.classList.remove("on"); vivo.textContent = ""; // un aviso no sigue a la pantalla siguiente
  tPintado = performance.now();
  if (S.paso >= PASOS.length) return terminar();
  const p = PASOS[S.paso];
  if (p.t === "portada") pintarPortada(conFoco);
  else if (p.t === "mensaje") pintarMensaje(conFoco);
  else if (p.t === "pantalla") pintarPantalla(PANTALLAS.find((x) => x.id === p.id), conFoco);
  else if (p.t === "perfil") pintarPerfil(p.i, conFoco);
  else if (p.t === "ordenar") pintarOrdenar(conFoco);
  else pintarDecir(p.i, conFoco);
  pintarProgreso();
}
function siguiente() {
  const ps = PASOS[S.paso];
  evento("paso", { paso: S.paso, id: ps.id || ps.t + (ps.i ?? ""), ...(ps.t === "perfil" ? { si: S.perfil[PERFIL[ps.i].id] } : {}) });
  S.paso += 1; S.fase = "marcar"; S.q = 0; arriba(); pintar();
}
function repetir() { S = nuevo(); guardar(); history.replaceState(null, "", location.pathname + location.search.replace(/[?&]vista\b/, "")); arriba(); pintar(); }
function terminar() {
  // El resultado se guarda y se mide una sola vez, aunque la persona vuelva a cargar la página.
  const primeraVez = !S.fin; S.fin = true;
  if (S.segundos == null) S.segundos = Math.round((Date.now() - S.t0) / 1000); // fija el enlace del resultado
  guardar(); prog.hidden = true;
  mostrarResultado(main, S, { propio: true, medir: primeraVez, alRepetir: repetir });
}

// ---------- portada ----------
function pintarPortada(conFoco) {
  main.innerHTML = `
  <section class="portada" data-paso="portada" aria-labelledby="consigna">
    <div class="p-texto">
      <p class="mono">${PORTADA.sobre}</p>
      <h1 class="marca" id="consigna">${NOMBRE}</h1>
      <p class="lead">${PORTADA.bajada}</p>
      <p class="promesa">${PORTADA.promesa}</p>
      <div><button class="btn p grande" id="empezar">${PORTADA.boton}${ic("flecha")}</button></div>
    </div>
    <div class="p-visual" aria-hidden="true"><div class="maqueta"><i class="m-bar"></i><i class="m-fila"></i><i class="m-fila"></i><i class="m-fila"></i><i class="m-btn"></i><span class="m-lente"></span></div></div>
  </section>`;
  main.querySelector("#empezar").addEventListener("click", siguiente);
  if (conFoco) enfocar(main.querySelector("#consigna"));
}

// ---------- el mensaje de Sofía ----------
// Llega como un chat: alguien escribe, aparecen los mensajes y el botón es la respuesta.
// Todo el texto está en la página desde el principio (el lector de pantalla lo lee completo); lo que se anima es la vista.
function pintarMensaje(conFoco) {
  const quieto = sinMov.matches;
  main.innerHTML = `
  <section class="chat" data-paso="mensaje" aria-labelledby="consigna">
    <h1 class="sr" id="consigna">Mensaje de ${ENCARGO.de}, ${ENCARGO.rol}: ${ENCARGO.mensajes.join(" ")}</h1>
    <div class="chat-caja">
      <header aria-hidden="true"><span class="av">${ENCARGO.de[0]}</span><p><b>${ENCARGO.de}</b><small>${ENCARGO.rol}</small></p></header>
      <ol class="hilo" aria-hidden="true">
        ${ENCARGO.mensajes.map((m) => `<li class="burbuja${quieto ? "" : " espera"}">${m}</li>`).join("")}
        <li class="escribe${quieto ? " espera" : ""}"><i></i><i></i><i></i></li>
      </ol>
      <div class="chat-resp${quieto ? "" : " espera"}"><button class="btn p grande" id="responder">${ENCARGO.responder}${ic("flecha")}</button></div>
    </div>
  </section>`;
  const caja = main.querySelector(".chat-caja"), burbujas = [...caja.querySelectorAll(".burbuja")], escribe = caja.querySelector(".escribe"), resp = caja.querySelector(".chat-resp");
  if (!quieto) {
    // Alguien escribe, llega un mensaje, vuelve a escribir, llega el otro, y aparece la respuesta.
    burbujas.forEach((b, i) => setTimeout(() => {
      if (!document.body.contains(b)) return;
      b.classList.remove("espera");
      if (i === burbujas.length - 1) { escribe.classList.add("espera"); setTimeout(() => resp.classList.remove("espera"), 350); }
    }, 600 + i * 1000));
  }
  main.querySelector("#responder").addEventListener("click", () => practica(caja));
  if (conFoco) enfocar(main.querySelector("#consigna"));
}

// Práctica de un toque, en su propia pantalla después del chat (Anita, 22/11/2026: dentro del chat parecía que la pedía Sofía).
// Habla el juego. No corrige: cualquier parte que se toque queda marcada. Enseña el gesto y deja dicha la regla.
function practica() {
  main.innerHTML = `
  <section class="solo practica" data-paso="practica" aria-labelledby="consigna">
    <p class="mono">${PRACTICA.sobre}</p>
    <h1 class="consigna" id="consigna"><span class="grande">${PRACTICA.pide}</span></h1>
    <div class="pr-obj"><p class="rotulo" aria-hidden="true">${PRACTICA.rotulo}</p>
      <div class="mini-scr" role="group" aria-label="${PRACTICA.rotulo}">${PRACTICA.partes.map((x) => `<div class="ms-${x.id}" data-p="${x.id}" role="button" tabindex="0" aria-pressed="false">${x.t}</div>`).join("")}</div></div>
    <p class="ayuda" id="pr-pista" role="status"></p>
    <div class="pr-fin" hidden><p class="ayuda">${PRACTICA.hecho}</p><div><button class="btn p grande" id="empezar-juego">${PRACTICA.boton}${ic("flecha")}</button></div></div>
    <div id="pr-saltar" hidden><button class="btn s" id="saltar-practica">${PRACTICA.saltar || "Saltar la práctica"}</button></div>
  </section>`;
  const mini = main.querySelector(".mini-scr"), fin = main.querySelector(".pr-fin");
  const tocar = (el) => {
    const on = el.getAttribute("aria-pressed") !== "true";
    el.setAttribute("aria-pressed", on ? "true" : "false");
    mini.querySelectorAll(".pin").forEach((x) => x.remove());
    mini.querySelectorAll('[aria-pressed="true"]').forEach((x, i) => x.insertAdjacentHTML("beforeend", `<span class="pin" aria-hidden="true">${i + 1}</span>`));
    avisar(on ? "Marcada." : "Marca quitada.", false);
    // «Empezar» aparece recién con todo lo que falla marcado y nada de más: así se aprende que una pantalla puede tener varias fallas.
    const marcadas = [...mini.querySelectorAll('[aria-pressed="true"]')].map((x) => PRACTICA.partes.find((q) => q.id === x.dataset.p));
    const bien = marcadas.filter((q) => q.falla).length, mal = marcadas.length - bien, total = PRACTICA.partes.filter((q) => q.falla).length;
    // Si el navegador guardó el contenido anterior (sin fallas señaladas), la práctica se comporta como antes: una marca alcanza.
    const completo = total ? bien === total && mal === 0 : marcadas.length > 0;
    fin.hidden = !completo;
    main.querySelector("#pr-pista").textContent = completo || !total ? "" : mal ? PRACTICA.sobra : bien ? PRACTICA.falta : "";
    if (completo) main.querySelector("#pr-saltar").hidden = true;
  };
  mini.addEventListener("click", (e) => { const el = e.target.closest("[data-p]"); if (el) tocar(el); });
  mini.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const el = e.target.closest("[data-p]"); if (!el) return;
    e.preventDefault(); tocar(el);
  });
  main.querySelector("#empezar-juego").addEventListener("click", siguiente);
  // Salida por si alguien no encuentra la segunda falla: a los 20 segundos aparece «Saltar la práctica». Nadie queda trabado antes del juego.
  main.querySelector("#saltar-practica").addEventListener("click", () => { evento("paso", { id: "practica-saltada" }); siguiente(); });
  setTimeout(() => { const x = main.querySelector("#pr-saltar"); if (x && fin.hidden) x.hidden = false; }, 20000);
  arriba(); enfocar(main.querySelector("#consigna"));
}
// En la recomendación se ve el aviso del que se habla: nadie tiene que acordarse de la pantalla (prueba del 20/11/2026).
const recorteFoto = () => `<div class="pr-obj"><p class="rotulo" aria-hidden="true">Pantalla Foto</p><div class="recorte" role="img" aria-label="Pantalla Foto. Foto de Luna: IMG_2291.HEIC. Error: upload_failed (415). Enlace «Reintentar»."><div class="scr" aria-hidden="true" inert>${PANTALLA_HTML.foto}</div></div></div>`;

// ---------- pantallas de Patitas ----------
function pintarPantalla(p, conFoco) {
  main.innerHTML = `
  <section class="escena con-barra" data-paso="${p.id}" aria-labelledby="consigna">
    <div class="texto">${consignaHTML(p)}${p.ayuda ? `<p class="ayuda" id="ayuda">${p.ayuda}</p>` : ""}</div>
    <div class="obj"><p class="rotulo" aria-hidden="true">Pantalla a evaluar</p><div class="tel" id="tel"><div class="scr marcando" id="scr" role="group" aria-label="Pantalla de Patitas: ${esc(p.nombre)}">${PANTALLA_HTML[p.id]}<div class="lente" id="lente" aria-hidden="true"></div></div></div></div>
    <div class="panel" id="panel"></div>
    <div class="acc" id="acc">
      <button class="btn s" id="listo">Listo</button>
      <button class="btn s" id="bien">${BIEN}</button>
    </div>
  </section>`;
  escalar();
  const scr = main.querySelector("#scr");
  const marcas = () => (S.marcas[p.id] || (S.marcas[p.id] = []));
  // Quien juega no lee la consigna (prueba de Seba, 19/11/2026): en la primera pantalla, las partes que se pueden
  // tocar se encienden una tras otra, sin señalar ninguna falla. Se apaga con el primer toque.
  // 1.2: se quitó el encendido en cadena de las partes tocables (Anita, 22/11/2026: titilaba y no se entendía). El gesto se enseña en la práctica.
  scr.querySelectorAll("[data-r]").forEach((el, n) => {
    el.style.setProperty("--n", n);
    const reg = p.regiones.find((r) => r.id === el.dataset.r);
    el.setAttribute("role", "button"); el.tabIndex = 0;
    el.setAttribute("aria-label", reg.etiqueta); el.setAttribute("aria-pressed", "false");
  });
  const listo = main.querySelector("#listo"), bien = main.querySelector("#bien");
  function pintarMarcas() {
    const m = S.marcas[p.id] || [];
    // «Listo» toma el color de acción recién cuando hay algo marcado.
    // Propuesta 21/12/2026: sin marcas no hay «Listo» (se tocaba antes de marcar); con marcas no hay «Esta pantalla está bien».
    // Siempre se ve un solo botón, y lo que se puede tocar antes de marcar es la pantalla de Patitas.
    listo.hidden = m.length === 0; listo.classList.add("p"); listo.classList.remove("s");
    bien.hidden = m.length > 0;
    scr.querySelectorAll("[data-r]").forEach((el) => {
      const i = m.indexOf(el.dataset.r);
      el.setAttribute("aria-pressed", i >= 0 ? "true" : "false");
      el.querySelector(":scope > .pin")?.remove();
      if (i >= 0) el.insertAdjacentHTML("beforeend", `<span class="pin" aria-hidden="true">${i + 1}</span>`);
    });
  }
  function alternar(el) {
    if (S.fase !== "marcar") return;
    scr.classList.remove("guia");
    const primera = !S.inicio; // la primera marca de la partida explica cómo se sigue (muchos buscan avanzar con el botón de la pantalla de Patitas)
    const m = marcas(), id = el.dataset.r, i = m.indexOf(id);
    if (i >= 0) { m.splice(i, 1); avisar("Marca quitada.", false); }
    else if (m.length >= MARCAS_MAX) return avisar(`Máximo ${MARCAS_MAX} marcas. Toca una para quitarla.`);
    else { m.push(id); if (!primera) avisar("Marcada.", false); }
    if (!S.inicio) { S.inicio = true; evento("inicio", { seg: Math.round((Date.now() - S.t0) / 1000), via: m.length ? "marca" : "bien" }); }
    guardar(); pintarMarcas();
    // El botón va debajo de la pantalla de Patitas: si no se ve, el aviso dice dónde está.
    if (primera && i < 0) avisar(listo.getBoundingClientRect().bottom > innerHeight ? "Marcada. Toca otra falla o baja hasta «Listo»." : "Marcada. Toca otra falla o «Listo» para seguir.", true, 4200);
  }
  scr.addEventListener("click", (e) => { const el = e.target.closest("[data-r]"); if (el) alternar(el); });
  scr.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const el = e.target.closest("[data-r]"); if (!el) return;
    e.preventDefault(); alternar(el);
  });
  // Los dos botones quedan activos: si falta algo, lo dicen al tocarlos.
  listo.addEventListener("click", () => (marcas().length ? preguntar(p) : avisar(`Toca lo que falla, o elige «${BIEN}».`)));
  bien.addEventListener("click", () => {
    if (marcas().length) return avisar(`Quita tus marcas para elegir «${BIEN}».`);
    S.marcas[p.id] = []; if (!S.inicio) { S.inicio = true; evento("inicio", { seg: Math.round((Date.now() - S.t0) / 1000), via: "bien" }); } preguntar(p);
  });
  pintarMarcas();
  if (S.fase === "lente") preguntar(p, true);
  else if (conFoco) enfocar(main.querySelector("#consigna"));
}

function rectDe(el, scr, margen = 7) {
  const k = scr.getBoundingClientRect().width / 390, a = el.getBoundingClientRect(), b = scr.getBoundingClientRect();
  const x = Math.max(4, (a.left - b.left) / k - margen), y = Math.max(4, (a.top - b.top) / k - margen);
  const w = Math.min(390 - 4 - x, a.width / k + margen * 2), h = Math.min(640 - 4 - y, a.height / k + margen * 2);
  return { x, y, w, h };
}
function moverLente(lente, r) {
  const prev = lente._r || { x: 0, y: 0, w: 390, h: 640 };
  Object.assign(lente.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" });
  if (!sinMov.matches) {
    lente.style.transition = "none"; lente.style.transformOrigin = "0 0";
    lente.style.transform = `translate(${prev.x - r.x}px,${prev.y - r.y}px) scale(${prev.w / r.w},${prev.h / r.h})`;
    lente.getBoundingClientRect();
    lente.style.transition = ""; lente.style.transform = "none";
  }
  lente._r = r; lente.classList.add("on");
}
function ventana(scr, tel, r) {
  // En el celular, la pantalla se recorta a una ventana que viaja hasta lo que se pregunta.
  if (!angosto.matches || !r) { tel.classList.remove("ventana"); scr.style.translate = ""; return; }
  const k = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--k")) || 1;
  const alto = Math.round(Math.min(640 * k, Math.max(150, Math.min(window.innerHeight * 0.34, r.h * k + 130))));
  tel.style.setProperty("--ventana", alto + "px"); tel.classList.add("ventana");
  const cy = (r.y + r.h / 2) * k;
  const ty = Math.min(0, Math.max(alto - 640 * k, alto / 2 - cy));
  scr.style.translate = `0 ${ty}px`;
}

// La lente se posa en cada problema que la persona marcó y pregunta por qué lo es. Al elegir, sigue.
// Por lo que no marcó no se pregunta (Anita, 19/11/2026): preguntarlo le mostraba lo que se le había escapado.
function preguntar(p, restaurar = false) {
  const marcadas = S.marcas[p.id] || [];
  const lista = p.problemas.filter((pr) => p.regiones.some((r) => r.problema === pr.id && marcadas.includes(r.id)));
  // Propuesta 22/12/2026: en la pantalla sin fallas, a quien marcó algo se le da un espacio abierto y opcional. No cambia el puntaje.
  const limpia = !p.problemas.length && marcadas.length > 0;
  if (limpia) lista.push({ id: "limpia", region: marcadas[0], abierta: true });
  if (!lista.length) return siguiente();
  S.fase = "lente"; if (!restaurar) S.q = 0; guardar();
  clearTimeout(tAviso); aviso.classList.remove("on"); // el aviso de la primera marca no sigue a la pregunta
  const scr = main.querySelector("#scr"), tel = main.querySelector("#tel"), lente = main.querySelector("#lente"), panel = main.querySelector("#panel");
  scr.classList.remove("marcando"); scr.classList.add("revelando");
  scr.querySelectorAll("[data-r]").forEach((el) => { el.tabIndex = -1; el.setAttribute("aria-disabled", "true"); });
  main.querySelector("#acc").hidden = true;
  main.querySelector(".escena").classList.add("lenteando");

  const mostrar = (q) => {
    S.q = q; guardar(); tPintado = performance.now(); avanzarSegmento(0.4 + 0.6 * q / lista.length);
    const pr = lista[q];
    const obj = scr.querySelector(`[data-lente="${pr.id}"]`) || scr.querySelector(`[data-r="${pr.region || p.regiones.find((r) => r.problema === pr.id).id}"]`);
    const r = rectDe(obj, scr);
    ventana(scr, tel, r); moverLente(lente, r);
    const subir = () => { if (angosto.matches) window.scrollTo({ top: Math.max(0, tel.getBoundingClientRect().top + window.scrollY - 12), behavior: sinMov.matches ? "auto" : "smooth" }); };
    if (pr.abierta) {
      evento("paso", { id: p.id + "-pregunta" });
      panel.innerHTML = `<div class="entra" style="display:flex;flex-direction:column;gap:1rem">
      <h2 class="preg" id="foco">${PREGUNTA_LIMPIA.pregunta}</h2>
      <div class="otra"><label for="razon" id="ayuda">${PREGUNTA_LIMPIA.ayuda}</label><textarea id="razon" rows="4" maxlength="300" aria-labelledby="foco ayuda" data-hj-suppress>${esc(S.razones[pr.id] || "")}</textarea></div>
      <div class="confirmar"><button class="btn p" id="sig">${PREGUNTA_LIMPIA.boton}</button></div></div>`;
      panel.querySelector("#razon").addEventListener("input", (e) => { S.razones[pr.id] = e.target.value.trim(); guardar(); });
      panel.querySelector("#sig").addEventListener("click", () => siguiente());
      enfocar(panel.querySelector("#foco"));
      return subir();
    }
    const perm = mezcla(pr.id, pr.opciones.length);
    const n = pr.opciones.length; // el índice que sigue a las opciones es «otra razón»: no suma ni resta
    if (q === 0) evento("paso", { id: p.id + "-pregunta" });
    const op = (i, txt, extra = "") => `<li><button class="op" data-i="${i}"${extra}><span class="radio" aria-hidden="true"></span><span>${esc(txt)}</span></button></li>`;
    panel.innerHTML = `<div class="entra" style="display:flex;flex-direction:column;gap:1rem">
      <h2 class="preg" id="foco">${pr.pregunta}</h2>
      ${pr.encabeza ? `<p class="encabeza" id="encabeza">${pr.encabeza}</p>` : ""}
      <ul class="ops"${pr.encabeza ? ' aria-describedby="encabeza"' : ""}>${perm.map((i) => op(i, pr.opciones[i].t)).join("")}${op(n, OTRA_RAZON, ' data-otra="1"')}</ul>
      <div class="otra" hidden><label for="razon">¿Cuál?</label><textarea id="razon" rows="2" maxlength="200" data-hj-suppress>${esc(S.razones[pr.id] || "")}</textarea></div>
      <div class="confirmar"><button class="btn s" id="sig">Confirmar</button></div></div>`;
    panel.querySelector("#razon").addEventListener("input", (e) => { S.razones[pr.id] = e.target.value.trim(); guardar(); });
    conSiguiente(panel, () => S.criterios[pr.id], (i) => { S.criterios[pr.id] = i; }, () => (q === lista.length - 1 ? siguiente() : mostrar(q + 1)));
    enfocar(panel.querySelector("#foco"));
    subir();
  };
  mostrar(restaurar ? Math.min(S.q, lista.length - 1) : 0);
}

// ---------- preguntas personales: solo la pregunta ----------
function pintarPerfil(i, conFoco) {
  const q = PERFIL[i];
  main.innerHTML = `
  <section class="solo perfil" data-paso="perfil${i}" aria-labelledby="consigna">
    <h1 class="consigna" id="consigna">${q.pregunta}</h1>
    <div class="sino"><button class="btn s grande" data-v="si">Sí</button><button class="btn s grande" data-v="no">No</button></div>
  </section>`;
  main.querySelectorAll(".sino button").forEach((b) => b.addEventListener("click", () => { S.perfil[q.id] = b.dataset.v === "si"; siguiente(); }));
  if (conFoco) enfocar(main.querySelector("#consigna"));
}

// ---------- ordenar ----------
// Se arrastra (ratón: toda la tarjeta; táctil: desde el agarre, para no pelear con el desplazamiento).
// Sin arrastrar: tocar una tarjeta y después el lugar donde va. Con teclado: aparecen las flechas al llegar con Tab.
function pintarOrdenar(conFoco) {
  const item = (id) => ORDENAR.items.find((x) => x.id === id);
  main.innerHTML = `
  <section class="solo" data-paso="ordenar" aria-labelledby="consigna">
    ${consignaHTML(ORDENAR)}
    ${embudoHTML()}
    <p class="ayuda" id="ayuda">${ORDENAR.ayuda}</p>
    <ol class="orden" id="orden" aria-label="Hallazgos, del que se arregla primero al último">${S.orden.map((id) => `<li data-id="${id}"><b>${item(id).t}</b><small>${item(id).d}</small><span class="grip" aria-hidden="true">${ic("agarre")}</span><span class="mov"><button data-d="-1" aria-label="Subir: ${esc(item(id).t)}">${ic("sube")}</button><button data-d="1" aria-label="Bajar: ${esc(item(id).t)}">${ic("baja")}</button></span></li>`).join("")}</ol>
    <div><button class="btn p" id="listo">Listo</button></div>
  </section>`;
  const ol = main.querySelector("#orden");
  const lugar = (li) => [...ol.children].indexOf(li) + 1;
  const sincronizar = () => {
    S.orden = [...ol.children].map((li) => li.dataset.id); guardar();
    [...ol.children].forEach((li, i) => { li.querySelector('[data-d="-1"]').setAttribute("aria-disabled", i === 0); li.querySelector('[data-d="1"]').setAttribute("aria-disabled", i === ol.children.length - 1); });
  };
  const decir = (li) => avisar(`${item(li.dataset.id).t}: ahora en el lugar ${lugar(li)} de 4.`, false);
  sincronizar();
  // Teclado
  ol.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-d]"); if (!b) return;
    const li = b.closest("li"), d = +b.dataset.d, otro = d < 0 ? li.previousElementSibling : li.nextElementSibling;
    // En el borde el botón no se desactiva (perdería el foco): avisa y se queda donde está.
    if (!otro) return avisar(d < 0 ? "Ya está en el primer lugar." : "Ya está en el último lugar.");
    if (d < 0) ol.insertBefore(li, otro); else ol.insertBefore(otro, li);
    sincronizar(); decir(li);
    li.querySelector(`[data-d="${d}"]`).focus();
  });
  // Arrastre y toque
  let li = null, y0 = 0, movido = false, toque = null, elegida = null;
  const soltarSeleccion = () => { elegida?.classList.remove("sel"); elegida = null; };
  ol.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    const el = e.target.closest("li"); if (!el) return;
    toque = { el, x: e.clientX, y: e.clientY };
    if (e.pointerType === "touch" && !e.target.closest(".grip")) return; // en táctil, el resto de la tarjeta deja desplazar la página
    li = el; y0 = e.clientY; movido = false; li.setPointerCapture(e.pointerId); e.preventDefault();
  });
  ol.addEventListener("pointermove", (e) => {
    if (!li) return;
    const dy = e.clientY - y0;
    if (!movido) { if (Math.abs(dy) < 5) return; movido = true; soltarSeleccion(); li.classList.add("arrastra"); }
    li.style.transform = `translateY(${dy}px)`;
    const otro = dy < 0 ? li.previousElementSibling : li.nextElementSibling; if (!otro) return;
    const r = otro.getBoundingClientRect(), medio = r.top + r.height / 2;
    if ((dy < 0 && e.clientY < medio) || (dy > 0 && e.clientY > medio)) {
      li.style.transform = ""; const antes = li.getBoundingClientRect().top;
      if (dy < 0) ol.insertBefore(otro, li.nextSibling); else ol.insertBefore(otro, li);
      y0 += li.getBoundingClientRect().top - antes; li.style.transform = `translateY(${e.clientY - y0}px)`;
    }
  });
  const tocar = (el) => {
    if (!elegida) { elegida = el; el.classList.add("sel"); return avisar("Ahora toca el lugar donde va."); }
    if (elegida === el) return soltarSeleccion();
    const m = elegida; soltarSeleccion();
    if (lugar(m) < lugar(el)) ol.insertBefore(m, el.nextSibling); else ol.insertBefore(m, el);
    sincronizar(); decir(m);
  };
  const soltar = (e) => {
    const arrastro = li && movido;
    if (li) { li.style.transform = ""; li.classList.remove("arrastra"); if (arrastro) { sincronizar(); decir(li); } li = null; }
    if (!arrastro && toque && e.type === "pointerup" && Math.hypot(e.clientX - toque.x, e.clientY - toque.y) < 8) tocar(toque.el);
    toque = null;
  };
  ol.addEventListener("pointerup", soltar); ol.addEventListener("pointercancel", soltar);
  main.querySelector("#listo").addEventListener("click", siguiente);
  if (conFoco) enfocar(main.querySelector("#consigna"));
}

// ---------- decir ----------
function pintarDecir(i, conFoco) {
  const d = DECIR[i], perm = mezcla("decir-" + d.id, d.opciones.length);
  escalar();
  main.innerHTML = `
  <section class="solo" data-paso="decir${i}" aria-labelledby="consigna">
    ${consignaHTML(d)}
    ${i === 0 ? embudoHTML() : recorteFoto()}
    <ul class="ops">${perm.map((j) => `<li><button class="op" data-i="${j}"><span class="radio" aria-hidden="true"></span><span>${esc(d.opciones[j].t)}</span></button></li>`).join("")}</ul>
    <div><button class="btn s" id="sig">Confirmar</button></div>
  </section>`;
  conSiguiente(main, () => S.decir[d.id], (j) => { S.decir[d.id] = j; }, siguiente);
  if (conFoco) enfocar(main.querySelector("#consigna"));
}

// ---------- arranque ----------
window.addEventListener("resize", () => { escalar(); });
window.addEventListener("hashchange", () => location.reload()); // abrir un resultado o un desglose desde un enlace de la misma página
history.scrollRestoration = "manual"; // al abrir el resultado o los resultados completos, la página empieza arriba
const enlace = leerEnlace();
// ¿El enlace es de la partida propia? Se compara lo jugado, no la dirección.
const huella = (x) => JSON.stringify([PANTALLAS.map((p) => (x.marcas?.[p.id] || []).join(",")), PANTALLAS.flatMap((p) => p.problemas.map((pr) => x.criterios?.[pr.id] ?? "")), (x.orden || []).join(""), DECIR.map((d) => x.decir?.[d.id] ?? "")]);
const vista = new URLSearchParams(location.search).has("vista");
cargar();
if (ENTRADA_JUEGO && S.paso < PRIMERO) S.paso = PRIMERO; // quien llega desde un anuncio empieza en la primera pantalla
if (enlace && enlace.modo === "d") {
  // Desglose: se abre desde el correo. Con ?vista no mide (para revisar los desgloses posibles).
  prog.hidden = true;
  if (!vista) evento("desglose_abierto");
  // 1.2.6: lo que escribió no va en el enlace (se puede compartir). Si es su partida y sigue en esta pestaña, se le muestra.
  if (S.paso >= PASOS.length && huella(enlace) === huella(S)) enlace.razones = S.razones;
  mostrarDesglose(main, enlace, { alRepetir: repetir });
} else if (enlace && vista) {
  // Vista previa de un resultado posible, tal como lo ve quien jugó. No guarda ni mide.
  prog.hidden = true;
  mostrarResultado(main, enlace, { propio: true, previa: true, alRepetir: repetir });
} else if (enlace && S.paso >= PASOS.length && huella(enlace) === huella(S)) {
  terminar(); // es su propio resultado: volvió a cargar la página
} else if (enlace) {
  // Resultado de otra persona. La partida propia no se toca: «Jugar» la sigue, o empieza una nueva si ya terminó.
  evento("visita_enlace");
  prog.hidden = true;
  mostrarResultado(main, enlace, { propio: false, alRepetir: () => { if (S.paso >= PASOS.length) return repetir(); history.replaceState(null, "", location.pathname + location.search); arriba(); pintar(); } });
} else {
  evento("visita");
  pintar(false);
}
