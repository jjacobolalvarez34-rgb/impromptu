import type { InstrumentoCuerdas } from '@impromptu/core';
import type { PinturaModelo } from './pintura';

/**
 * Las guitarras 3D a elegir (P25, decidido por Jacobo el 2026-12-20: las tres). Modelos de
 * Sketchfab con licencia CC-BY 4.0 verificada en su license.txt; el crédito va en "Acerca de".
 * Se sirven desde `modelos3d/<id>/scene.gltf` y se bajan solo al elegirlos.
 */
export interface ModeloGuitarra {
  id: 'renend' | 'kastorides' | 'logan' | 'bajo' | 'ukelele';
  nombre: string;
  autor: string;
  /** Piezas del modelo que no se muestran (la negra trae también una versión gastada). */
  ocultar?: readonly string[];
  /** El modelo viene sin colores (todo gris): se pinta por la forma de cada pieza. */
  pintar?: { cuerpo: number; veta?: number };
  /** Hecho por nosotros en Blender: cada pieza trae el nombre de su material. */
  porNombre?: true;
  /** Cómo es su textura, para poder pintarlo de otros colores (`pintura.ts`). */
  pintura?: PinturaModelo;
  /** 1 o -1: la cara de adelante, cuando la regla automática se equivoca con el modelo. */
  frente?: 1 | -1;
  /** Traste donde el mástil se une al cuerpo (16 en estilo Stratocaster; más en las superstrat). */
  trasteUnion?: number;
  /** Puntos de posición del diapasón (color), para los modelos que no los traen. */
  marcas?: number;
  /** El modelo no trae cejuela: se le pone una de hueso. */
  sinCejuela?: true;
  /** Poste de clavija que le falta al modelo (la Negra no trae el de la segunda cuerda). */
  poste?: readonly [number, number, number];
  /** Reflejo del estudio, si el normal no le va al modelo. */
  entorno?: number;
  /**
   * Archivo del modelo. Por omisión `guitarra.gltf`: el modelo preparado con
   * `scripts/guitarras3d/hornear.py` (acomodado a la escala real, con puntos en cada traste). Para
   * volver a medir uno, se usa `scene.gltf`, el original.
   */
  archivo?: string;
  /** Largo total real (m) y distancia de la punta del clavijero a la cejuela (m). */
  largo: number;
  cejuela: number;
}

export const MODELOS_GUITARRA: readonly ModeloGuitarra[] = [
  {
    id: 'renend',
    nombre: 'Negra clásica',
    autor: 'Renend Studio',
    ocultar: ['SM_Gitar_Cizikli'],
    pintura: { mastil: 0.11, diapason: 0.11, dibujo: false },
    frente: -1,
    marcas: 0xe8e2d4,
    sinCejuela: true,
    poste: [-0.063, -0.0072, 0.0195],
    largo: 0.99,
    cejuela: 0.24,
  },
  {
    id: 'kastorides',
    nombre: 'Azul',
    autor: 'Kastorides',
    pintura: { mastil: 0.25, diapason: 0.02, dibujo: true },
    frente: -1,
    largo: 0.99,
    cejuela: 0.24,
  },
  {
    id: 'logan',
    nombre: 'Roja superstrat',
    autor: 'Logan_12352u',
    trasteUnion: 19,
    pintar: { cuerpo: 0xb3123c },
    marcas: 0x17120e,
    sinCejuela: true,
    frente: -1,
    largo: 0.99,
    cejuela: 0.22,
  },
];

/**
 * El bajo: modelo propio (`scripts/guitarras3d/bajo.py`). No se elige; sale solo cuando la pieza es
 * de bajo.
 */
export const MODELO_BAJO: ModeloGuitarra = {
  id: 'bajo',
  nombre: 'Bajo',
  autor: 'Impromptu',
  pintar: { cuerpo: 0xc4610c },
  porNombre: true,
  largo: 1.12,
  cejuela: 0.2,
};

/** El ukelele de concierto, también propio (`scripts/guitarras3d/ukelele.py`): cuerpo de koa. */
export const MODELO_UKELELE: ModeloGuitarra = {
  id: 'ukelele',
  nombre: 'Ukelele',
  autor: 'Impromptu',
  pintar: { cuerpo: 0xa8622c, veta: 0x5c3013 },
  porNombre: true,
  largo: 1.06,
  cejuela: 0.233,
};

/** Los instrumentos que traen su propio modelo; la guitarra usa el que se elija. */
export const MODELO_DE: Readonly<Partial<Record<InstrumentoCuerdas, ModeloGuitarra>>> = {
  bass: MODELO_BAJO,
  ukulele: MODELO_UKELELE,
};

/**
 * Cuánto mide en la escena un metro de verdad. El mástil de la escena siempre va de 0 a 0,648 m: el
 * bajo, que mide 0,864 m, se ve a tres cuartos, y el ukelele, de 0,381 m, a 1,7 veces. Las manos
 * crecen igual.
 */
export const medidaDe = (instrumento: InstrumentoCuerdas): number =>
  ({ guitar: 1, bass: 0.75, ukulele: 1.7 })[instrumento];

/** Mano realista para la mano translúcida (CC-BY-SA 4.0, Elena FF). */
export const MODELO_MANO = { id: 'mano', autor: 'Elena FF' } as const;
