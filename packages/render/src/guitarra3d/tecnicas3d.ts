import type { Tecnica } from '@impromptu/core';

/** Cómo se muestran las técnicas de guitarra en la vista 3D (ver `escena.ts`). */

/** Suaviza una transición de 0 a 1 (entra y sale despacio). */
export function suave(k: number): number {
  return k * k * (3 - 2 * k);
}

/** Cuándo se arrastra un slide: del final de una nota al comienzo de la siguiente (s). */
export function tramoSlide(n: { start: number; end: number }, llega: number): [number, number] {
  const dur = Math.max(0.05, n.end - n.start);
  const ini = Math.min(n.end, llega) - Math.min(0.18, dur * 0.5);
  return [ini, Math.max(ini + 0.05, llega)];
}

/** Cuánto se corre la cuerda en un bend (m): unos 3,5 mm por semitono, como con el dedo. */
export function desplazamientoBend(semitonos: number | undefined): number {
  return Math.min(3, Math.max(0.5, semitonos ?? 1)) * 0.0035;
}

/** Texto de la técnica sobre la nota. */
export function nombreTecnica(n: { tecnica?: Tecnica; bend?: number }): string {
  switch (n.tecnica) {
    case 'bend': {
      const medios = Math.max(1, Math.round((n.bend ?? 2) / 1));
      // En guitarra el bend se cuenta en tonos: 1 semitono = ½, 2 = 1, 3 = 1½.
      const tonos = medios / 2;
      const txt =
        tonos === 0.5 ? '½' : Number.isInteger(tonos) ? String(tonos) : `${Math.floor(tonos)}½`;
      return `bend ${txt}`;
    }
    case 'slide-arriba':
    case 'slide-abajo':
      return 'slide';
    case 'hammer':
      return 'hammer';
    case 'pull':
      return 'pull';
    case 'tap':
      return 'tap';
    default:
      return '';
  }
}
