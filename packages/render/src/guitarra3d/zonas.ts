import { suave } from './tecnicas3d';

/**
 * Por dónde va la cámara. Antes seguía el promedio de lo que venía y empezaba a irse antes de
 * tiempo: "si toco en el traste 17 y me paso al 3, debería esperar a que se toque la última nota y
 * después bajar durísimo" (Jacobo, 2026-12-23). Ahora se queda quieta en la zona donde se toca y
 * salta cuando ya sonó la última nota. Sale del tiempo de la pieza: igual en pantalla y en el video.
 */
export interface ZonaCamara {
  /** Cuándo empieza a moverse hacia esta zona y cuándo llega. */
  sale: number;
  llega: number;
  /** Centro de la zona, a lo largo del mástil (m). */
  x: number;
  /** 1 en un pasaje de tapping: la cámara se abre para que quepan las dos manos. */
  abierta: number;
}

/** Largo de mástil (m) que se ve cómodo sin mover la cámara. */
const ANCHO_ZONA = 0.13;
/** Se deja oír la última nota antes de salir (s). */
const ESPERA = 0.1;
/** Dos tappings más cerca que esto (s) son el mismo pasaje: la cámara no se mueve entre las manos. */
const PASAJE = 2;
/** Lo que se corre hacia el cuerpo en un pasaje de tapping: por ahí entra la derecha (m). */
const HACIA_CUERPO = 0.03;
const SALTO_MIN = 0.28;
const SALTO_MAX = 0.5;

/** `notas`: inicio y lugar en el mástil, en orden; las cuerdas al aire no mueven la mano. */
export function zonasCamara(
  notas: readonly { start: number; x: number; alAire: boolean; tap?: boolean }[],
): ZonaCamara[] {
  const pisadas = notas.filter((n) => !n.alAire);
  const fuente = pisadas.length > 0 ? pisadas : notas;
  const zonas: ZonaCamara[] = [];
  const pasajes = pasajesTapping(fuente);
  let min = 0;
  let max = 0;
  let ultima = -Infinity;
  for (const n of fuente) {
    const z = zonas[zonas.length - 1];
    const pasaje = pasajes.find((p) => n.start >= p.ini && n.start <= p.fin);
    if (pasaje) {
      if (pasaje.zona) {
        ultima = n.start;
        continue;
      }
      const sale = z ? Math.min(n.start, ultima + ESPERA) : n.start;
      const dura = Math.min(SALTO_MAX, Math.max(SALTO_MIN, n.start - sale));
      pasaje.zona = { sale, llega: sale + dura, x: pasaje.x + HACIA_CUERPO, abierta: 1 };
      zonas.push(pasaje.zona);
      ultima = n.start;
      continue;
    }
    if (z && !z.abierta && Math.max(max, n.x) - Math.min(min, n.x) <= ANCHO_ZONA) {
      min = Math.min(min, n.x);
      max = Math.max(max, n.x);
      z.x = (min + max) / 2;
    } else {
      const sale = z ? Math.min(n.start, ultima + ESPERA) : n.start;
      const dura = Math.min(SALTO_MAX, Math.max(SALTO_MIN, n.start - sale));
      zonas.push({ sale, llega: sale + dura, x: n.x, abierta: 0 });
      min = max = n.x;
    }
    ultima = n.start;
  }
  return zonas;
}

interface Pasaje {
  ini: number;
  fin: number;
  /** Centro de todo lo que se pisa, con las dos manos (m). */
  x: number;
  zona?: ZonaCamara;
}

function pasajesTapping(notas: readonly { start: number; x: number; tap?: boolean }[]): Pasaje[] {
  const pasajes: Pasaje[] = [];
  for (const n of notas) {
    if (!n.tap) continue;
    const p = pasajes[pasajes.length - 1];
    if (p && n.start - p.fin <= PASAJE) p.fin = n.start;
    else pasajes.push({ ini: n.start, fin: n.start, x: n.x });
  }
  for (const p of pasajes) {
    const xs = notas.filter((n) => n.start >= p.ini && n.start <= p.fin).map((n) => n.x);
    p.x = (Math.min(...xs) + Math.max(...xs)) / 2;
  }
  return pasajes;
}

/** Punto del mástil al que mira la cámara en `t`. */
export function focoEn(zonas: readonly ZonaCamara[], t: number): number | null {
  return enZona(zonas, t, 'x');
}

/** Cuánto está abierta la cámara en `t` (0 a 1). */
export function aperturaEn(zonas: readonly ZonaCamara[], t: number): number {
  return enZona(zonas, t, 'abierta') ?? 0;
}

function enZona(zonas: readonly ZonaCamara[], t: number, que: 'x' | 'abierta'): number | null {
  if (zonas.length === 0) return null;
  let i = 0;
  while (i + 1 < zonas.length && zonas[i + 1]!.sale <= t) i++;
  const z = zonas[i]!;
  if (i === 0 || t >= z.llega) return z[que];
  // Si el salto anterior no terminó, se parte de donde iba la cámara: nunca pega un brinco.
  const desde = enZona(zonas.slice(0, i), z.sale, que)!;
  return desde + (z[que] - desde) * suave((t - z.sale) / (z.llega - z.sale));
}
