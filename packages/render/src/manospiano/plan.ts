import type { Hand, NoteEvent, Take } from '@impromptu/core';
import { separateHands, suggestFingering } from '@impromptu/practice';
import type { KeyboardLayout } from '../keyboard-layout';

/** Ancho de una tecla blanca de verdad (m): de ahí sale el tamaño de la mano en la pantalla. */
export const TECLA = 0.0235;

/** Una tecla que un dedo baja. */
export interface Toque {
  ini: number;
  fin: number;
  /** Centro de la tecla (m, desde la izquierda del teclado). */
  x: number;
  negra: boolean;
  /** De 0 a 1. */
  fuerza: number;
}

/** Dónde está la mano cuando empieza una nota o un acorde. */
export interface Paso {
  ini: number;
  /** Cuándo empieza a viajar hacia aquí. */
  sale: number;
  /** Centro de los nudillos (m). */
  x: number;
  /** Cuánto se mete hacia las negras, de 0 a 1. */
  dentro: number;
  /** Hacia qué lado carga el peso: -1 el pulgar, 1 el meñique. */
  peso: number;
  /** Cuánto se estira la mano: 0 en cinco teclas seguidas, 1 en una octava o más. */
  abre: number;
  fuerza: number;
}

export interface PlanPiano {
  mano: Hand;
  /** Del pulgar al meñique. */
  dedos: [Toque[], Toque[], Toque[], Toque[], Toque[]];
  pasos: Paso[];
}

/**
 * Dónde cae cada yema con la mano quieta, desde el centro de los nudillos (m, mano derecha): cinco
 * blancas seguidas, una por dedo.
 */
export const REPOSO = [-0.0525, -0.029, -0.0055, 0.018, 0.0415] as const;
/** Cuánto se puede correr cada yema de ahí sin forzar la mano: hacia el pulgar y hacia el meñique. */
const ABRE: readonly (readonly [number, number])[] = [
  [-0.03, 0.055], // el pulgar se abre hacia afuera y pasa por debajo hacia adentro
  [-0.022, 0.02],
  [-0.02, 0.02],
  [-0.02, 0.022],
  [-0.024, 0.042],
];
/** Lo que se estira la mano de cinco teclas a una octava (m). */
const OCTAVA = 0.065;
/** En una extensión se toca la orilla de la tecla, no su centro (m). */
const ORILLA = 0.007;
/** Notas que empiezan juntas (s). */
const JUNTAS = 0.035;
/** Lo que tarda la mano en olvidar por dónde venía (s): en una escala avanza de corrido. */
const INERCIA = 0.16;
/** Tiempo de viaje entre posiciones (s) y lo que agrega cada metro. */
const VIAJE = 0.16;
const VIAJE_POR_METRO = 0.7;
/** Lo que un dedo tarda en salir de una tecla antes de volver a bajar (s). */
const VUELO = 0.07;

/** Las dos manos de una toma de piano. Si faltan manos o dedos, se sugieren aquí mismo. */
export function planearManosPiano(take: Take, teclado: KeyboardLayout): PlanPiano[] {
  const notas = take.tracks.filter((p) => p.instrument === 'piano').flatMap((p) => p.notes);
  const conMano = notas.some((n) => n.hand === null) ? separateHands(notas) : notas;
  return (['L', 'R'] as const).flatMap((mano) => {
    const suyas = conMano.filter((n) => n.hand === mano);
    if (suyas.length === 0) return [];
    const listas = suyas.some((n) => n.finger === null) ? suggestFingering(suyas, mano) : suyas;
    return [planearMano(listas, mano, teclado)];
  });
}

interface Grupo {
  ini: number;
  toques: { dedo: number; toque: Toque }[];
}

export function planearMano(
  notas: readonly NoteEvent[],
  mano: Hand,
  teclado: KeyboardLayout,
): PlanPiano {
  const s = mano === 'R' ? 1 : -1;
  const dedos: PlanPiano['dedos'] = [[], [], [], [], []];
  const grupos: Grupo[] = [];
  for (const n of [...notas].sort((a, b) => a.start - b.start || a.pitch - b.pitch)) {
    const tecla = teclado.key(n.pitch);
    if (!tecla || n.finger === null) continue;
    const dedo = n.finger - 1;
    const toque: Toque = {
      ini: n.start,
      fin: Math.max(n.start + 0.04, n.end),
      x: (tecla.x + tecla.width / 2) * teclado.whiteCount * TECLA,
      negra: tecla.black,
      fuerza: n.velocity / 127,
    };
    let g = grupos[grupos.length - 1];
    if (!g || n.start - g.ini > JUNTAS) grupos.push((g = { ini: n.start, toques: [] }));
    // Un dedo no toca dos teclas a la vez.
    if (g.toques.some((q) => q.dedo === dedo)) continue;
    g.toques.push({ dedo, toque });
    dedos[dedo]!.push(toque);
  }

  // Un dedo suelta a tiempo para volver a bajar.
  for (const lista of dedos)
    lista.forEach((q, i) => {
      const b = lista[i + 1];
      if (!b) return;
      const vuelo = Math.min(VUELO + Math.abs(b.x - q.x) * 0.5, (b.ini - q.ini) * 0.5);
      q.fin = Math.max(q.ini + 0.03, Math.min(q.fin, b.ini - vuelo));
    });

  const pasos: Paso[] = [];
  grupos.forEach((g, i) => {
    // Cuentan las teclas que empiezan y las que siguen abajo.
    const abajo = g.toques.map(({ dedo, toque }) => ({ dedo, toque, nuevo: true }));
    dedos.forEach((lista, dedo) => {
      if (abajo.some((a) => a.dedo === dedo)) return;
      const q = lista.findLast((x) => x.ini < g.ini);
      if (q && q.fin > g.ini + 0.05) abajo.push({ dedo, toque: q, nuevo: false });
    });
    // Centro que pide cada dedo, y entre qué límites puede estar sin forzarlo.
    const pide = (a: { dedo: number; toque: Toque }) => a.toque.x - s * REPOSO[a.dedo]!;
    const limites = (a: { dedo: number; toque: Toque }): [number, number] => {
      const [menos, mas] = ABRE[a.dedo]!;
      const c = pide(a);
      return s > 0 ? [c - mas, c - menos] : [c + menos, c + mas];
    };
    const caben = () => {
      const l = abajo.map(limites);
      return [Math.max(...l.map((v) => v[0])), Math.min(...l.map((v) => v[1]))] as const;
    };
    // Lo que quedó demasiado lejos se suelta: de ahí en adelante lo sostiene el pedal.
    for (let [a, b] = caben(); a - b > 0.02; [a, b] = caben()) {
      const viejas = abajo.filter((q) => !q.nuevo);
      if (viejas.length === 0) break;
      const medio = g.toques.reduce((m, q) => m + pide(q), 0) / g.toques.length;
      const lejos = viejas.reduce((m, q) =>
        Math.abs(pide(q) - medio) > Math.abs(pide(m) - medio) ? q : m,
      );
      lejos.toque.fin = Math.max(lejos.toque.ini + 0.05, Math.min(lejos.toque.fin, g.ini - 0.02));
      abajo.splice(abajo.indexOf(lejos), 1);
    }
    const media = abajo.reduce((m, a) => m + pide(a), 0) / abajo.length;
    // Viene de la posición anterior: solo se mueve lo que hace falta, sin parar en cada nota.
    const antes = pasos[i - 1];
    const queda = antes ? Math.exp(-(g.ini - antes.ini) / INERCIA) * 0.75 : 0;
    let x = antes ? media + (antes.x - media) * queda : media;
    const [a, b] = caben();
    x = a <= b ? Math.min(b, Math.max(a, x)) : (a + b) / 2;
    // Una extensión más grande que la mano se toca por las orillas.
    if (a > b && abajo.length > 1)
      for (const q of g.toques) {
        const lejos = q.toque.x - x - s * REPOSO[q.dedo]!;
        q.toque.x -= Math.max(-ORILLA, Math.min(ORILLA, lejos * 0.3));
      }
    const usados = abajo.map((q) => s * (q.toque.x - x) - REPOSO[q.dedo]!);
    const estira = Math.max(0, ...usados) - Math.min(0, ...usados);
    const n = g.toques.length;
    const viaje = antes ? VIAJE + Math.abs(x - antes.x) * VIAJE_POR_METRO : 0;
    pasos.push({
      ini: g.ini,
      sale: antes
        ? Math.max(g.ini - viaje, antes.ini + Math.min(0.07, (g.ini - antes.ini) * 0.3))
        : g.ini,
      x,
      dentro: abajo.reduce((m, q) => m + (q.toque.negra ? 1 : 0), 0) / abajo.length,
      peso: g.toques.reduce((m, q) => m + (q.dedo - 2) / 2, 0) / n,
      abre: abajo.length > 1 ? Math.min(1, estira / OCTAVA) : 0,
      fuerza: g.toques.reduce((m, q) => Math.max(m, q.toque.fuerza), 0),
    });
  });

  // Si la mano se va lejos, el dedo suelta al salir: no se queda estirado hacia atrás.
  for (const lista of dedos)
    for (const q of lista)
      for (let k = buscar(pasos, q.ini) + 1; k < pasos.length && pasos[k]!.sale <= q.fin; k++) {
        const p = pasos[k]!;
        const dedo = dedos.indexOf(lista);
        const corrido = s * (q.x - p.x) - REPOSO[dedo]!;
        const [menos, mas] = ABRE[dedo]!;
        if (corrido < menos - 0.012 || corrido > mas + 0.012) {
          q.fin = Math.max(q.ini + 0.03, Math.min(q.fin, p.sale + (p.ini - p.sale) * 0.1));
          break;
        }
      }
  return { mano, dedos, pasos };
}

export interface EstadoMano {
  x: number;
  dentro: number;
  peso: number;
  abre: number;
  /** Cuánto se levanta para saltar lejos (m). */
  salto: number;
}

const suave = (k: number) => k * k * (3 - 2 * k);
const unidad = (v: number) => Math.min(1, Math.max(0, v));

function estadoEn(pasos: readonly Paso[], t: number): EstadoMano {
  const i = buscar(pasos, t);
  const a = pasos[Math.max(0, i)]!;
  const b = pasos[i + 1];
  if (i < 0 || !b) return { x: a.x, dentro: a.dentro, peso: a.peso, abre: a.abre, salto: 0 };
  // Llega un poco antes que el dedo.
  const llega = b.ini - Math.min(0.02, (b.ini - b.sale) * 0.1);
  const u = unidad((t - b.sale) / Math.max(0.01, llega - b.sale));
  const k = suave(u);
  const m = (p: number, q: number) => p + (q - p) * k;
  const lejos = Math.max(0, Math.abs(b.x - a.x) - 0.05);
  return {
    x: m(a.x, b.x),
    dentro: m(a.dentro, b.dentro),
    peso: m(a.peso, b.peso),
    abre: m(a.abre, b.abre),
    salto: Math.min(0.03, lejos * 0.14) * Math.sin(Math.PI * u),
  };
}

/** Pesos del promedio que quita los frenazos entre nota y nota (campana de ±75 ms). */
const CAMPANA = [0.06, 0.24, 0.4, 0.24, 0.06] as const;
const PASO_CAMPANA = 0.0375;

/** La mano en el segundo `t`, sin frenazos entre nota y nota. Función pura del tiempo. */
export function manoEn(pasos: readonly Paso[], t: number): EstadoMano {
  const r: EstadoMano = { x: 0, dentro: 0, peso: 0, abre: 0, salto: 0 };
  CAMPANA.forEach((w, k) => {
    const e = estadoEn(pasos, t + (k - 2) * PASO_CAMPANA);
    r.x += e.x * w;
    r.dentro += e.dentro * w;
    r.peso += e.peso * w;
    r.abre += e.abre * w;
    r.salto += e.salto * w;
  });
  return r;
}

/** Índice del último que ya empezó en `t` (-1 si ninguno). */
export function buscar(lista: readonly { ini: number }[], t: number): number {
  let lo = 0;
  let hi = lista.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (lista[m]!.ini <= t) lo = m + 1;
    else hi = m;
  }
  return lo - 1;
}

export interface EstadoDedo {
  /** Tecla hacia la que va o en la que está, y cuánto (0 = suelto en su reposo). */
  toque: Toque | null;
  va: number;
  /** Tecla que viene soltando, y cuánto le queda. */
  deja: Toque | null;
  queda: number;
  /** Último tramo de la bajada, de 0 a 1: ahí ya tiene que estar sobre la tecla. */
  cae: number;
  /** Qué tan abajo está: 0 en el aire, 1 con la tecla hundida. */
  baja: number;
}

/** Cuánto antes se pone sobre la tecla, cuánto dura la bajada y cuánto tarda en soltarla (s). */
const APUNTA = 0.2;
const CAE = 0.075;
const SUELTA = 0.11;

/** Qué hace un dedo en `t`: primero se pone encima de la tecla, luego cae, y al soltar sube. */
export function dedoEn(lista: readonly Toque[], t: number): EstadoDedo {
  const i = buscar(lista, t);
  const a = lista[i] ?? null;
  const b = lista[i + 1] ?? null;
  const e: EstadoDedo = { toque: null, va: 0, deja: null, queda: 0, cae: 0, baja: 0 };
  if (a) {
    e.deja = a;
    e.queda = t <= a.fin ? 1 : 1 - suave(unidad((t - a.fin) / SUELTA));
    e.baja = t <= a.fin ? 1 : 1 - suave(unidad((t - a.fin) / (SUELTA * 0.7)));
  }
  if (b) {
    const libre = a ? b.ini - a.fin : Infinity;
    const apunta = Math.min(APUNTA, libre);
    const cae = Math.min(CAE * (1.25 - 0.4 * b.fuerza), libre * 0.6);
    e.toque = b;
    e.va = suave(unidad((t - (b.ini - apunta)) / Math.max(0.01, apunta - cae * 0.5)));
    const k = unidad((t - (b.ini - cae)) / Math.max(0.01, cae));
    e.cae = suave(k);
    e.baja = Math.max(e.baja, k * k);
  }
  return e;
}
