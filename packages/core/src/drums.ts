/**
 * Batería (fase 9): las piezas del kit con su número del mapa General MIDI (canal 10), que es
 * lo que mandan las baterías electrónicas por USB. Mismo cuadro en la app de Android
 * (`Bateria.kt`). El orden es el de los carriles del visualizador, de izquierda a derecha.
 */
export interface PiezaBateria {
  id: string;
  nombre: string;
  /** Nota General MIDI que se usa al escribirla. */
  nota: number;
  /** Otras notas General MIDI que cuentan como esta pieza. */
  otras: readonly number[];
  /** Lugar en el pentagrama de percusión (MusicXML: display-step y display-octave). */
  paso: string;
  octava: number;
  /** Cabeza en cruz (platillos y hi-hat). */
  cruz: boolean;
}

export const PIEZAS_BATERIA: readonly PiezaBateria[] = [
  {
    id: 'hihat-pie',
    nombre: 'Hi-hat (pie)',
    nota: 44,
    otras: [],
    paso: 'D',
    octava: 4,
    cruz: true,
  },
  { id: 'bombo', nombre: 'Bombo', nota: 36, otras: [35], paso: 'F', octava: 4, cruz: false },
  {
    id: 'tom-piso',
    nombre: 'Tom de piso',
    nota: 43,
    otras: [41],
    paso: 'A',
    octava: 4,
    cruz: false,
  },
  { id: 'caja', nombre: 'Caja', nota: 38, otras: [37, 39, 40], paso: 'C', octava: 5, cruz: false },
  {
    id: 'tom-medio',
    nombre: 'Tom medio',
    nota: 47,
    otras: [45],
    paso: 'D',
    octava: 5,
    cruz: false,
  },
  {
    id: 'tom-agudo',
    nombre: 'Tom agudo',
    nota: 50,
    otras: [48],
    paso: 'E',
    octava: 5,
    cruz: false,
  },
  { id: 'hihat', nombre: 'Hi-hat', nota: 42, otras: [46], paso: 'G', octava: 5, cruz: true },
  { id: 'ride', nombre: 'Ride', nota: 51, otras: [53, 56, 59], paso: 'F', octava: 5, cruz: true },
  { id: 'crash', nombre: 'Crash', nota: 49, otras: [52, 55, 57], paso: 'A', octava: 5, cruz: true },
];

const POR_NOTA = new Map<number, PiezaBateria>();
for (const p of PIEZAS_BATERIA) for (const n of [p.nota, ...p.otras]) POR_NOTA.set(n, p);

/** Pieza del kit para una nota General MIDI (null si no es de batería). */
export function piezaDeNota(nota: number): PiezaBateria | null {
  return POR_NOTA.get(nota) ?? null;
}

export function piezaPorId(id: string): PiezaBateria | null {
  return PIEZAS_BATERIA.find((p) => p.id === id) ?? null;
}

/** Hi-hat abierto (46): se dibuja igual que el hi-hat pero suena distinto. */
export const HIHAT_ABIERTO = 46;

/**
 * Piezas de los kits grandes (Jacobo, 2026-12-25: "una batería con más platillos y más cosas, con
 * doble bombo"). La partitura y los carriles siguen usando las básicas: cada extra dice cuál es la
 * suya (`como`), y ahí cae el golpe si el kit que se ve no la tiene.
 */
export interface PiezaExtra {
  id: string;
  nombre: string;
  /** Notas General MIDI propias de esta pieza. */
  notas: readonly number[];
  como: string;
}

export const PIEZAS_EXTRA: readonly PiezaExtra[] = [
  { id: 'bombo-2', nombre: 'Segundo bombo', notas: [], como: 'bombo' },
  { id: 'tom-2', nombre: 'Tom medio agudo', notas: [48], como: 'tom-agudo' },
  { id: 'tom-4', nombre: 'Tom medio grave', notas: [45], como: 'tom-medio' },
  { id: 'tom-piso-2', nombre: 'Segundo tom de piso', notas: [41], como: 'tom-piso' },
  { id: 'crash-2', nombre: 'Segundo crash', notas: [57], como: 'crash' },
  { id: 'splash', nombre: 'Splash', notas: [55], como: 'crash' },
  { id: 'china', nombre: 'China', notas: [52], como: 'crash' },
  { id: 'ride-2', nombre: 'Segundo ride', notas: [59], como: 'ride' },
  { id: 'cencerro', nombre: 'Cencerro', notas: [56], como: 'ride' },
];

/** La campana del ride (53): el mismo platillo, golpeado en el centro. */
export const CAMPANA_RIDE = 53;

const EXTRA_POR_NOTA = new Map(PIEZAS_EXTRA.flatMap((p) => p.notas.map((n) => [n, p] as const)));

/** La pieza exacta de una nota, contando las de los kits grandes; null si no es de batería. */
export function piezaExacta(nota: number): string | null {
  return EXTRA_POR_NOTA.get(nota)?.id ?? POR_NOTA.get(nota)?.id ?? null;
}

/** A quién se le parece cada pieza, para cuando el kit no la tiene. */
const PARECIDA: Readonly<Record<string, string>> = {
  ...Object.fromEntries(PIEZAS_EXTRA.map((p) => [p.id, p.como])),
  'tom-medio': 'tom-agudo',
  'tom-agudo': 'tom-medio',
  'tom-piso': 'tom-medio',
  ride: 'crash',
  crash: 'ride',
  'hihat-pie': 'hihat',
};

/** Dónde se toca una pieza en un kit que quizá no la tiene (null si no hay nada parecido). */
export function piezaEnKit(id: string, hay: ReadonlySet<string>): string | null {
  const vistas = new Set<string>();
  let x: string | undefined = id;
  while (x !== undefined && !vistas.has(x)) {
    if (hay.has(x)) return x;
    vistas.add(x);
    x = PARECIDA[x];
  }
  // Ni ella ni sus parecidas: los platillos al hi-hat y los toms a la caja.
  const ultima = /tom/.test(id) ? 'caja' : 'hihat';
  return hay.has(ultima) ? ultima : null;
}

// ------------------------------------------------------------------ la batería que se ve en 3D

export type KitBateria = 'rock' | 'jazz' | 'metal' | 'fusion';
/** Un pedal, doble pedal en el mismo bombo o dos bombos. */
export type BombosBateria = 'uno' | 'pedal' | 'dos';
export type AcabadoPlatillos = 'bronce' | 'negro' | 'plata';

/** Lo que se cambió de una pieza: metros que se corre, tamaño (1 = de fábrica) e inclinación (rad). */
export interface AjustePieza {
  x?: number;
  y?: number;
  z?: number;
  talla?: number;
  inclina?: number;
}

/** La batería elegida y sus cambios. Todo opcional: vacío es el kit de rock. */
export interface ConfigBateria {
  kit?: KitBateria;
  bombos?: BombosBateria;
  quitar?: readonly string[];
  poner?: readonly string[];
  ajustes?: Readonly<Record<string, AjustePieza>>;
  platillos?: AcabadoPlatillos;
  /** Color propio de los cascos ("#rrggbb"); sin él, la laca. */
  color?: string;
  /** Lo que dice el parche del bombo. */
  nombre?: string;
}

/** Lo que nunca se quita: sin esto no hay ritmo que mostrar. */
export const FIJAS_KIT: readonly string[] = ['bombo', 'caja', 'hihat', 'hihat-pie'];

/** Lo que trae cada kit de fábrica, aparte de los bombos y del pie del hi-hat. */
export const KIT_TRAE: Readonly<Record<KitBateria, readonly string[]>> = {
  rock: ['caja', 'hihat', 'tom-agudo', 'tom-medio', 'tom-piso', 'crash', 'ride'],
  jazz: ['caja', 'hihat', 'tom-agudo', 'tom-piso', 'crash', 'ride', 'ride-2'],
  metal: [
    'caja',
    'hihat',
    'tom-agudo',
    'tom-2',
    'tom-medio',
    'tom-piso',
    'tom-piso-2',
    'crash',
    'crash-2',
    'splash',
    'china',
    'ride',
  ],
  fusion: [
    'caja',
    'hihat',
    'tom-agudo',
    'tom-2',
    'tom-medio',
    'tom-4',
    'tom-piso',
    'tom-piso-2',
    'crash',
    'crash-2',
    'splash',
    'china',
    'ride',
    'ride-2',
    'cencerro',
  ],
};

/** Todas las piezas que se pueden poner, en el orden en que se muestran para editar. */
export const PIEZAS_KIT: readonly string[] = [
  'bombo',
  'caja',
  'hihat',
  'tom-agudo',
  'tom-2',
  'tom-medio',
  'tom-4',
  'tom-piso',
  'tom-piso-2',
  'crash',
  'crash-2',
  'splash',
  'china',
  'ride',
  'ride-2',
  'cencerro',
];

/** Cuántos bombos se ven: los elegidos o los que trae el kit. */
export function bombosDe(c: ConfigBateria): BombosBateria {
  if (c.bombos) return c.bombos;
  return c.kit === 'metal' || c.kit === 'fusion' ? 'dos' : 'uno';
}

/** ¿Está esa pieza en la batería elegida? */
export function tienePieza(c: ConfigBateria, id: string): boolean {
  if (FIJAS_KIT.includes(id)) return true;
  if (c.quitar?.includes(id)) return false;
  return KIT_TRAE[c.kit ?? 'rock'].includes(id) || (c.poner?.includes(id) ?? false);
}

/** Quita la pieza si está y la pone si no. */
export function alternarPieza(c: ConfigBateria, id: string): ConfigBateria {
  if (FIJAS_KIT.includes(id)) return c;
  const sin = (lista: readonly string[] = []) => lista.filter((x) => x !== id);
  const deFabrica = KIT_TRAE[c.kit ?? 'rock'].includes(id);
  const estaba = tienePieza(c, id);
  return {
    ...c,
    quitar: estaba && deFabrica ? [...sin(c.quitar), id] : sin(c.quitar),
    poner: !estaba && !deFabrica ? [...sin(c.poner), id] : sin(c.poner),
  };
}
