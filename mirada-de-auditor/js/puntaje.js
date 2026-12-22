// Mirada de auditor · puntuación (funciones puras, sin DOM).
import { PANTALLAS, ORDENAR, DECIR, MAXIMOS, TITULARES, TITULAR_CERO, TITULAR_LIMPIA, RUTA, RUTA_JUNTA } from "./instrumento.js?v=1.2.6";

// 1.2.2 (6/12/2026): marcar algo que funciona no resta en las pantallas con fallas. Solo cuenta en la pantalla limpia,
// donde tocar algo hace perder el punto de esa pantalla. Las marcas de más se siguen contando (falsas) para medir.

// respuestas = {
//   marcas:   { [pantallaId]: [regionId, ...] }   // [] = "esta pantalla está bien"
//   criterios:{ [problemaId]: índiceDeOpciónElegida }  // índice sobre el orden original de instrumento.js.
//              El juego solo pregunta el criterio de los problemas que la persona marcó: nombrar exige haber visto.
//   orden:    ["A","B","C","D"]
//   decir:    { [itemId]: índice }
// }

export function revisarPantalla(pantalla, marcas = []) {
  const porRegion = Object.fromEntries(pantalla.regiones.map((r) => [r.id, r.problema || null]));
  const vistos = new Set();
  let falsas = 0;
  for (const id of marcas) {
    const p = porRegion[id];
    if (p) vistos.add(p);
    else falsas += 1;
  }
  const total = pantalla.problemas.length;
  return {
    vistos: [...vistos],
    escapados: pantalla.problemas.map((p) => p.id).filter((id) => !vistos.has(id)),
    falsas,
    total,
    limpiaBien: total === 0 && marcas.length === 0,
  };
}

export function revisarOrden(orden = []) {
  const pos = (id) => orden.indexOf(id);
  const completo = ORDENAR.items.every((i) => pos(i.id) >= 0);
  if (!completo) return { "a-primero": false, "b-antes-c": false, "d-despues": false };
  return {
    "a-primero": pos("A") === 0,
    "b-antes-c": pos("B") < pos("C"),
    "d-despues": pos("D") > pos("A") && pos("D") > pos("B"),
  };
}

const okIdx = (opciones) => opciones.findIndex((o) => o.ok);

export function puntuar(r) {
  const marcas = r.marcas || {};
  const criterios = r.criterios || {};
  let ver = 0, falsasVer = 0, ia = 0, falsasIa = 0, nombrar = 0, iaNombres = 0, vistosVer = 0, otrasVer = 0;
  const detalle = {};

  for (const p of PANTALLAS) {
    const rev = revisarPantalla(p, marcas[p.id] || []);
    detalle[p.id] = rev;
    const nombres = p.problemas.filter((pr) => rev.vistos.includes(pr.id) && criterios[pr.id] === okIdx(pr.opciones)).length;
    // «Lo marqué por otra razón» (el índice que sigue a las opciones) no suma ni resta: sale de la cuenta de nombrar.
    const otras = p.problemas.filter((pr) => rev.vistos.includes(pr.id) && criterios[pr.id] === pr.opciones.length).length;
    if (p.acto === "ver") {
      otrasVer += otras;
      ver += rev.vistos.length + (rev.limpiaBien ? 1 : 0);
      falsasVer += rev.falsas;
      vistosVer += rev.vistos.length;
      nombrar += nombres;
    } else {
      ia += rev.vistos.length;
      falsasIa += rev.falsas;
      iaNombres += nombres;
    }
  }
  ia += iaNombres; // fallas vistas en el aviso de la IA + porqués correctos

  const ord = revisarOrden(r.orden);
  const ordenar = Object.values(ord).filter(Boolean).length;
  const decir = DECIR.filter((d) => (r.decir || {})[d.id] === okIdx(d.opciones)).length;

  const puntos = { ver, nombrar, ordenar, ia, decir };
  const baseNombrar = vistosVer - otrasVer; // problemas vistos de los que eligió un porqué

  // Compuertas en el orden del camino: cada nivel exige el anterior.
  let nivel = "ves", salto = "certificar";
  if (ver < 3) salto = "ver";
  // Ver: 3 fallas en las tres primeras pantallas + la pantalla limpia = 4; pasa con 3.
  // Nombrar se mide sobre lo que vio: pasa con todos sus criterios bien (con 3 vistos, ceil(0,75 × 3) = 3).
  else if (baseNombrar === 0 || nombrar < Math.ceil(0.75 * baseNombrar)) salto = "nombrar";
  else {
    nivel = "nombras";
    if (ordenar < 2) salto = "ordenar";
    else {
      nivel = "ordenas";
      // 1.2.2: la IA va antes de defender, como en el juego y en la formación, y tiene su estación en el dibujo del camino.
      // IA: 3 problemas vistos + 3 porqués = 6; se pasa con 3 (antes 2 de 4).
      // 1.2.3 (6/12/2026): además hace falta al menos un porqué correcto. Con solo marcar los tres avisos se pasaba
      // «Revisar la IA» aunque los tres porqués estuvieran mal (revisión externa del 6/12).
      if (ia < 3 || iaNombres < 1) salto = "ia";
      else if (decir < 2) salto = "decir";
      else nivel = "defiendes";
    }
  }

  const banda = (acto) => {
    const f = puntos[acto] / MAXIMOS[acto];
    return f >= 0.75 ? "alto" : f >= 0.45 ? "medio" : "bajo";
  };
  const orden3 = { alto: 2, medio: 1, bajo: 0 };
  const filas = RUTA.map((b) => {
    if (b.fijo) return { pasos: b.pasos, desde: b.desde, hasta: b.hasta, banda: null, texto: b.fijo };
    // Un bloque medido por dos actos toma la banda más baja de los dos.
    const bd = b.mide.map(banda).sort((x, y) => orden3[x] - orden3[y])[0];
    return { pasos: b.pasos, desde: b.desde, hasta: b.hasta, banda: bd, texto: b[bd] };
  });
  // Las filas seguidas que la persona ya hace se juntan en una sola.
  const ruta = [];
  for (const f of filas) {
    const u = ruta[ruta.length - 1];
    if (f.banda === "alto" && u && u.banda === "alto") { u.hasta = f.hasta; u.pasos = `Pasos ${u.desde} a ${u.hasta}`; u.texto = RUTA_JUNTA; }
    else ruta.push({ ...f });
  }
  // Dónde empieza: el primer bloque que todavía no hace; si los hace todos, la certificación.
  const empiezaEn = (ruta.find((b) => b.banda && b.banda !== "alto") || ruta[ruta.length - 1]).pasos;

  const hallados = Object.values(detalle).reduce((n, d) => n + d.vistos.length, 0);
  const sembrados = PANTALLAS.reduce((n, p) => n + p.problemas.length, 0);

  const falsas = falsasVer + falsasIa;
  // Logros por habilidad, sin compuertas: lo que la persona demostró en este caso, aunque le falte un paso anterior.
  // Desde la 1.2.2 el dibujo del camino ya no usa estos logros: tilda en orden, hasta el salto (ver resultado.js). Se guardan para medir.
  // Antes: el dibujo tildaba estos logros y marcaba el salto, sin «estás aquí» (Anita, 19/11/2026:
  // con 5 de 6, «estás en Ves» frenaba justo a quien más sabe).
  const logros = {
    ves: ver >= 3,
    nombras: vistosVer >= 2 && baseNombrar >= 1 && nombrar >= Math.ceil(0.75 * baseNombrar),
    ordenas: ordenar >= 2,
    defiendes: decir >= 2,
  };
  // Si lo único que le faltó para «Ves» fue dejar sin marcas la pantalla que estaba bien, el titular lo dice.
  const limpiaTocada = PANTALLAS.some((p) => p.problemas.length === 0 && !detalle[p.id].limpiaBien);
  const titular = hallados === 0 ? TITULAR_CERO
    : salto === "ver" && limpiaTocada && ver + 1 >= 3 ? TITULAR_LIMPIA
    : TITULARES[`${nivel}/${salto}`];
  return {
    puntos, maximos: MAXIMOS, nivel, salto, titular, logros, iaPorques: iaNombres,
    ruta, empiezaEn, detalle, orden: ord, hallados, sembrados,
    falsas,
  };
}
