import { centroTraste, trasteX } from './geometria';
import { tramoSlide } from './tecnicas3d';

/**
 * Digitación de la mano izquierda (Jacobo, 2026-12-23: "que quede bien definido, bien hechecito"):
 * dónde se apoya la mano, qué dedo pisa cada nota y desde cuándo. Un dedo por traste, la mano se
 * mueve lo menos posible, los acordes se arman completos antes de sonar y un slide lo hace el mismo
 * dedo. Todo sale solo del tiempo de la pieza: igual en vivo, al rebobinar y en el video.
 */
export interface NotaMano {
  start: number;
  end: number;
  cuerda: number;
  traste: number;
  tecnica?: string;
}

export interface AcordeMano {
  start: number;
  end: number;
  /** Traste por cuerda (posición 0 = la 1.ª); null si no se toca. */
  forma: readonly (number | null)[];
}

/** 1 índice, 2 medio, 3 anular, 4 meñique. */
export type Dedo = 1 | 2 | 3 | 4;

export interface Pisada {
  ini: number;
  fin: number;
  cuerda: number;
  traste: number;
  /** Cejilla: la cuerda más aguda que también tapa este dedo (`cuerda` es la más grave). */
  hasta?: number;
  /** La nota que suena con esta pisada, para seguir su bend o su slide. */
  nota?: number;
  /** Hammer o tapping: cae de más arriba y de golpe. */
  golpea?: boolean;
  /** Pull-off: al soltar tira de la cuerda hacia el piso, y así suena la siguiente. */
  tira?: boolean;
  /** Llega arrastrándose por la cuerda desde la nota anterior, sin levantarse. */
  desliza?: boolean;
  /** Cuánto se corre del centro del traste para no chocar con otro dedo en el mismo (m). */
  dx?: number;
}

/** Un lugar de la mano: el traste del índice y las cuerdas donde trabaja. */
export interface Posicion {
  /** Cuándo la mano deja el lugar anterior para llegar a este. */
  sale: number;
  ini: number;
  fin: number;
  traste: number;
  /** Cuerda media de lo que se pisa (la mano se mete para alcanzar las graves). */
  cuerda: number;
  cejilla: boolean;
  /** Dónde queda el centro de los nudillos para que ningún dedo tenga que abrirse de más (m). */
  x: number;
  /** Llega arrastrando el dedo (slide): la mano va al paso de la nota. */
  desliza?: boolean;
}

export interface PlanMano {
  dedos: readonly [Pisada[], Pisada[], Pisada[], Pisada[]];
  posiciones: Posicion[];
}

interface Grupo {
  start: number;
  end: number;
  notas: NotaGrupo[];
}

interface NotaGrupo {
  cuerda: number;
  traste: number;
  end: number;
  /** Índice en las notas de entrada (los acordes no lo llevan: se quedan quietos). */
  nota?: number;
  tecnica?: string;
  /** Desde cuándo está pisada: en un pull-off, desde la nota que se suelta (s). */
  antes?: number;
  /** Fin de la nota ligada que la sigue: en un hammer-on el dedo de abajo no se levanta (s). */
  aguanta?: number;
  /** La siguiente de su cuerda es un pull-off. */
  tira?: boolean;
}

/** Notas que empiezan juntas (s) y lo que dura a lo sumo un rasgueo o un bajo con su acorde. */
const JUNTAS = 0.035;
const RASGUEO = 0.07;
/** Lugar de cada nudillo a lo largo de la mano, desde su centro (m): medido en el modelo. */
export const NUDILLOS = [-0.0263, -0.009, 0.0094, 0.0259] as const;
/**
 * Trastes entre el índice y el meñique. En el bajo los primeros son tan anchos que la mano cubre
 * tres y no cuatro: índice, medio y meñique (la digitación 1-2-4 de siempre).
 */
export const tramoDe = (lugar: number, medida: number): 2 | 3 => (medida < 1 && lugar <= 5 ? 2 : 3);
/** Lo que pesa la posición "un dedo por traste" frente a los dedos que pisan. */
const PESO_LIBRE = 0.5;
/** Escalón entre dos dedos que comparten traste (m), y cuánto del traste ocupa como mucho. */
const ESCALON = 0.0105;
/** Lo que un dedo necesita para pasar de una nota a otra (s): un mínimo y lo que pida cada cuerda. */
const VUELO = 0.08;
const VUELO_POR_CUERDA = 0.022;
/** Lo que tarda la mano en cambiar de lugar: un mínimo (s) y lo que pida la distancia (s/m). */
const VIAJE = 0.16;
const VIAJE_POR_METRO = 0.7;
const VIAJE_POR_CUERDA = 0.03;

/**
 * La izquierda pisa todo menos el tapping; la derecha, solo el tapping (con el dedo medio si es una
 * sola nota: el índice y el pulgar guardan la púa).
 */
export function planearMano(
  notas: readonly NotaMano[],
  acordes: readonly AcordeMano[] = [],
  mano: 'izquierda' | 'derecha' = 'izquierda',
  /** Cuánto mide en la escena un metro de verdad (0,75 en el bajo). */
  medida = 1,
): PlanMano {
  const enTraste = (f: number) => centroTraste(f) / medida;
  const grupos = agrupar(notas, acordes, mano);
  const dedos: [Pisada[], Pisada[], Pisada[], Pisada[]] = [[], [], [], []];
  const posiciones: Posicion[] = [];
  const lugares = elegirPosiciones(grupos, mano === 'derecha' ? 1 : 0, medida);
  let previo: { cuerda: number; traste: number; dedo: Dedo } | null = null;
  grupos.forEach((g, i) => {
    let lugar = lugares[i]!;
    const sola = g.notas.length === 1 ? g.notas[0]! : null;
    let asignadas: { dedo: Dedo; notas: NotaGrupo[] }[];
    const desliza =
      sola?.tecnica?.startsWith('slide') === true &&
      previo !== null &&
      previo.cuerda === sola.cuerda;
    if (sola && previo && desliza) {
      // El slide no cambia de dedo: la mano entera viaja con él.
      lugar = Math.max(1, sola.traste - (previo.dedo - 1));
      asignadas = [{ dedo: previo.dedo, notas: [sola] }];
    } else asignadas = asignarDedos(g.notas, lugar, tramoDe(lugar, medida));
    const sigue = grupos[i + 1]?.start ?? Infinity;
    const apoyos: { dedo: Dedo; x: number }[] = [];
    for (const { dedo, notas: suyas } of asignadas) {
      const graves = Math.max(...suyas.map((n) => n.cuerda));
      const agudas = Math.min(...suyas.map((n) => n.cuerda));
      const una = suyas.length === 1 ? suyas[0]! : null;
      const nota = una?.nota;
      const quieta = una?.antes !== undefined && (i === 0 || lugares[i - 1] === lugar);
      // Dos o tres dedos en el mismo traste se escalonan: el de más arriba, hacia la cejuela.
      const vecinos = asignadas.filter((o) => o.notas[0]!.traste === suyas[0]!.traste);
      const ancho = (trasteX(suyas[0]!.traste) - trasteX(suyas[0]!.traste - 1)) / medida;
      const orden = vecinos.findIndex((o) => o.dedo === dedo) - (vecinos.length - 1) / 2;
      const dx =
        agudas < graves
          ? 0
          : orden * Math.min(ESCALON, (0.62 * ancho) / Math.max(1, vecinos.length - 1));
      apoyos.push({ dedo, x: enTraste(suyas[0]!.traste) + dx });
      const pisada: Pisada = {
        ...(dx !== 0 ? { dx } : {}),
        ini: quieta ? Math.min(g.start, una.antes!) : g.start,
        fin: Math.max(...suyas.map((n) => Math.max(n.end, n.aguanta ?? 0))),
        cuerda: graves,
        traste: suyas[0]!.traste,
        ...(agudas < graves ? { hasta: agudas } : {}),
        ...(nota !== undefined ? { nota } : {}),
        ...(una?.tecnica === 'hammer' || una?.tecnica === 'tap' ? { golpea: true } : {}),
        ...(una?.tira ? { tira: true } : {}),
        ...(desliza ? { desliza: true } : {}),
      };
      poner(dedos[dedo - 1]!, pisada);
      // En un bend empujan juntos: los dedos de atrás ayudan en la misma cuerda.
      if (una?.tecnica === 'bend')
        for (let d = dedo - 1; d >= Math.max(1, dedo - 2); d--) {
          const traste = una.traste - (dedo - d);
          if (traste <= 0) continue;
          poner(dedos[d - 1]!, { ...pisada, traste });
          apoyos.push({ dedo: d as Dedo, x: enTraste(traste) });
        }
    }
    previo = sola ? { cuerda: sola.cuerda, traste: sola.traste, dedo: asignadas[0]!.dedo } : previo;
    const de = posiciones[i - 1];
    const cuerda = g.notas.reduce((a, n) => a + n.cuerda, 0) / g.notas.length;
    const viaje = de
      ? VIAJE +
        Math.abs(enTraste(lugar) - enTraste(de.traste)) * VIAJE_POR_METRO +
        Math.abs(cuerda - de.cuerda) * VIAJE_POR_CUERDA
      : 0;
    const previa = grupos[i - 1];
    posiciones.push({
      // Un salto largo se empieza antes, soltando la última nota, pero no antes de haberla tocado.
      sale: !de
        ? g.start
        : desliza && previa
          ? tramoSlide(previa, g.start)[0]
          : Math.max(g.start - viaje, de.ini + (g.start - de.ini) * 0.4),
      ini: g.start,
      fin: Math.min(sigue, g.end),
      traste: lugar,
      cuerda,
      cejilla: asignadas.some((a) => a.notas.length > 1),
      x: centroMano(
        (enTraste(lugar) + enTraste(lugar + tramoDe(lugar, medida))) / 2,
        mano === 'derecha' ? [] : apoyos,
      ),
      ...(desliza ? { desliza: true } : {}),
    });
  });
  if (mano === 'izquierda') asentarMano(posiciones);
  // Un dedo no está en dos lados: suelta a tiempo para llegar a su siguiente nota, y ninguno se
  // queda atrás cuando la mano cambia de posición.
  for (const lista of dedos)
    lista.forEach((p, i) => {
      let fin = p.fin;
      const b = lista[i + 1];
      if (b) {
        if (b.desliza && b.cuerda === p.cuerda) {
          p.fin = b.ini;
          return;
        }
        const igual = b.traste === p.traste && b.cuerda === p.cuerda && b.hasta === p.hasta;
        const vuelo = Math.min(
          VUELO + Math.abs(b.cuerda - p.cuerda) * VUELO_POR_CUERDA,
          Math.max(VUELO, (b.ini - p.ini) * 0.5),
        );
        fin = Math.min(fin, igual ? b.ini : b.ini - vuelo);
      }
      const cambio = posiciones.find(
        (q) =>
          q.ini > p.ini &&
          (q.traste !== lugarEn(posiciones, p.ini).traste || Math.abs(q.cuerda - p.cuerda) >= 3),
      );
      if (cambio) fin = Math.min(fin, cambio.sale);
      p.fin = Math.max(p.ini + 0.02, fin);
    });
  return { dedos, posiciones };
}

/**
 * Dónde va el centro de la mano: donde los dedos que pisan quedan más derechos. Con la mano siempre
 * centrada en cuatro trastes, un La menor abría el índice y el anular 45° hacia los lados.
 */
function centroMano(libre: number, apoyos: readonly { dedo: Dedo; x: number }[]): number {
  const suma = apoyos.reduce((a, p) => a + p.x - NUDILLOS[p.dedo - 1]!, libre * PESO_LIBRE);
  return suma / (apoyos.length + PESO_LIBRE);
}

/** Lo que tarda la mano en olvidar una postura de la misma posición (s). */
const ASIENTO = 0.4;

/**
 * Dentro de una posición la mano se queda y son los dedos los que van y vienen: en un tapping, que
 * alterna índice y meñique ocho veces por segundo, la mano entera se mecía con cada nota.
 */
function asentarMano(posiciones: Posicion[]): void {
  const suyas = posiciones.map((p) => p.x);
  posiciones.forEach((p, i) => {
    let suma = suyas[i]!;
    let peso = 1;
    for (const paso of [-1, 1])
      for (let k = i + paso; posiciones[k]?.traste === p.traste; k += paso) {
        const lejos = Math.abs(posiciones[k]!.ini - p.ini);
        if (lejos > ASIENTO * 3) break;
        const w = Math.exp(-lejos / ASIENTO);
        suma += suyas[k]! * w;
        peso += w;
      }
    p.x = suma / peso;
  });
}

/** Agrega una pisada; si ese dedo ya estaba ahí (ligados), sigue la misma sin levantarse. */
function poner(lista: Pisada[], p: Pisada): void {
  const a = lista[lista.length - 1];
  if (a && p.ini <= a.ini) {
    // Un pull-off pide el dedo desde antes, pero estaba ocupado: llega apenas se libera.
    lista.push({ ...p, ini: Math.max(a.ini + 0.02, Math.min(a.fin + VUELO, p.fin - 0.02)) });
  } else if (a && p.ini < a.fin && (a.traste !== p.traste || a.cuerda !== p.cuerda)) {
    lista.push({ ...p, ini: Math.min(a.fin + VUELO, Math.max(p.ini, p.fin - 0.05)) });
  } else lista.push(p);
}

function lugarEn(posiciones: readonly Posicion[], t: number): Posicion {
  let r = posiciones[0]!;
  for (const p of posiciones) {
    if (p.ini > t) break;
    r = p;
  }
  return r;
}

/** Junta lo que la mano pisa a la vez: un acorde completo (aunque se arpegie) o notas simultáneas. */
function agrupar(
  notas: readonly NotaMano[],
  acordes: readonly AcordeMano[],
  mano: 'izquierda' | 'derecha',
): Grupo[] {
  const grupos: Grupo[] = [];
  const usados = new Set<AcordeMano>();
  const todas: (NotaMano & { i: number; antes?: number; aguanta?: number; tira?: boolean })[] =
    notas.map((n, i) => ({ ...n, i })).sort((a, b) => a.start - b.start);
  // Los ligados se arman con la nota de antes en su cuerda, la pise la mano que la pise.
  const ultima = new Map<number, (typeof todas)[number]>();
  for (const n of todas) {
    const a = ultima.get(n.cuerda);
    if (a && n.start - a.end < 0.1) {
      if (n.tecnica === 'pull') {
        n.antes = a.start;
        a.tira = true;
      } else if (n.traste > a.traste && (n.tecnica === 'hammer' || n.tecnica === 'tap'))
        a.aguanta = n.end;
    }
    ultima.set(n.cuerda, n);
  }
  const orden = todas.filter((n) => n.traste > 0 && (n.tecnica === 'tap') === (mano === 'derecha'));
  let k = 0;
  for (const n of orden) {
    while (k < acordes.length && acordes[k]!.end < n.start) k++;
    // Al cambiar de acorde el anterior todavía suena: la nota puede ser ya del que sigue.
    const a = [acordes[k + 1], acordes[k]].find(
      (x) => x && n.start >= x.start - 0.01 && x.forma[n.cuerda - 1] === n.traste,
    );
    const u = grupos[grupos.length - 1];
    if (a) {
      if (usados.has(a)) continue;
      usados.add(a);
      const forma: NotaGrupo[] = a.forma.flatMap((f, c) =>
        f !== null && f > 0 ? [{ cuerda: c + 1, traste: f, end: a.end }] : [],
      );
      // El bajo que sonó un instante antes es parte de la misma postura.
      if (u && a.start - u.start < RASGUEO && cabenJuntas([...u.notas, ...forma])) {
        u.notas.push(...forma);
        u.end = Math.max(u.end, a.end);
      } else grupos.push({ start: a.start, end: a.end, notas: forma });
      continue;
    }
    const nueva = {
      cuerda: n.cuerda,
      traste: n.traste,
      end: n.end,
      nota: n.i,
      ...(n.tecnica ? { tecnica: n.tecnica } : {}),
      ...(n.antes !== undefined ? { antes: n.antes } : {}),
      ...(n.aguanta !== undefined ? { aguanta: n.aguanta } : {}),
      ...(n.tira ? { tira: true } : {}),
    };
    const cerca = u ? n.start - u.start : Infinity;
    if (
      u &&
      cerca < RASGUEO &&
      (cerca <= JUNTAS || u.notas.length > 1) &&
      cabenJuntas([...u.notas, nueva])
    ) {
      u.notas.push(nueva);
      u.end = Math.max(u.end, n.end);
    } else grupos.push({ start: n.start, end: n.end, notas: [nueva] });
  }
  return grupos.sort((a, b) => a.start - b.start);
}

/** ¿Las puede pisar la mano a la vez? Una por cuerda y a lo sumo cuatro trastes. */
function cabenJuntas(notas: readonly NotaGrupo[]): boolean {
  const trastes = notas.map((n) => n.traste);
  return (
    new Set(notas.map((n) => n.cuerda)).size === notas.length &&
    Math.max(...trastes) - Math.min(...trastes) <= 4
  );
}

/**
 * Traste del índice en cada grupo: el camino con menos saltos y sin estirar los dedos (Viterbi).
 * `atras`: cuántos trastes detrás de la nota más baja prefiere quedarse el índice.
 */
function elegirPosiciones(grupos: readonly Grupo[], atras: number, medida: number): number[] {
  const MAX = 20;
  const vias: number[][] = [];
  let costo = new Array<number>(MAX + 1).fill(0);
  grupos.forEach((g, i) => {
    const bajo = Math.min(...g.notas.map((n) => n.traste));
    const alto = Math.max(...g.notas.map((n) => n.traste));
    const pausa = i > 0 ? g.start - grupos[i - 1]!.start : Infinity;
    // Un bend se hace con el anular y los otros dos detrás: tiene más fuerza.
    const bend = g.notas.length === 1 && g.notas[0]!.tecnica === 'bend';
    const ideal = Math.max(1, bend ? bajo - 2 : bajo - atras);
    const nuevo = new Array<number>(MAX + 1).fill(Infinity);
    const via = new Array<number>(MAX + 1).fill(1);
    for (let p = 1; p <= MAX; p++) {
      const propio =
        (p > bajo ? 60 * (p - bajo) : 0.12 * (bajo - p)) +
        5 * Math.max(0, alto - p - tramoDe(p, medida)) +
        (bend || atras > 0 ? 1.5 * Math.abs(p - ideal) : 0);
      for (let q = 1; q <= MAX; q++) {
        const salto = Math.abs(p - q);
        const mover = i === 0 || salto === 0 ? 0 : (0.8 + 0.5 * salto) * (pausa < 0.3 ? 2 : 1);
        const c = costo[q]! + mover + propio;
        if (c < nuevo[p]!) {
          nuevo[p] = c;
          via[p] = q;
        }
      }
    }
    vias.push(via);
    costo = nuevo;
  });
  const salida = new Array<number>(grupos.length);
  let p = 1;
  for (let q = 1; q <= MAX; q++) if (costo[q]! < costo[p]!) p = q;
  for (let i = grupos.length - 1; i >= 0; i--) {
    salida[i] = p;
    p = vias[i]![p]!;
  }
  return salida;
}

/** Reparte las notas de un grupo: del traste más bajo al más alto y de la cuerda grave a la aguda. */
export function asignarDedos<T extends { cuerda: number; traste: number }>(
  notas: readonly T[],
  lugar: number,
  tramo: 2 | 3 = 3,
): { dedo: Dedo; notas: T[] }[] {
  const orden = [...notas].sort((a, b) => a.traste - b.traste || b.cuerda - a.cuerda);
  const bajo = orden[0]!.traste;
  const abajo = orden.filter((n) => n.traste === bajo);
  // Cejilla: tres o más en el traste más bajo, o más notas que dedos.
  const cejilla = abajo.length > 1 && (abajo.length >= 3 || orden.length > 4);
  const bloques: T[][] = cejilla
    ? [abajo, ...orden.slice(abajo.length).map((n) => [n])]
    : orden.map((n) => [n]);
  // Si aún sobran, las del mismo traste más alto se tapan con un solo dedo.
  while (bloques.length > 4) {
    const b = bloques.pop()!;
    bloques[bloques.length - 1]!.push(...b);
  }
  let ultimo = 0;
  return bloques.map((b, i) => {
    const quedan = bloques.length - 1 - i;
    const pasos = b[0]!.traste - lugar;
    const natural = tramo === 2 && pasos >= 2 ? 4 : pasos + 1;
    const dedo = Math.max(ultimo + 1, Math.min(natural, 4 - quedan), 1) as Dedo;
    ultimo = dedo;
    return { dedo: Math.min(4, dedo) as Dedo, notas: b };
  });
}
