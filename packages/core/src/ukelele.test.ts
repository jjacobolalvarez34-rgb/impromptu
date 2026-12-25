import { describe, expect, it } from 'vitest';
import {
  AFINACIONES,
  AFINACIONES_DE,
  acordesDeGuitarra,
  afinacionSegun,
  asignarTrastes,
  createNoteEvent,
  esDeCuerdas,
  nombresCuerdas,
  posiciones,
} from './index';

const UKE = AFINACIONES.ukelele;
const acorde = (alturas: number[]) =>
  alturas.map((pitch, i) =>
    createNoteEvent(
      { pitch, start: i * 0.02, end: 1, velocity: 90, origin: 'edit' },
      () => `n${i}`,
    ),
  );

describe('ukelele', () => {
  it('es de cuerdas y se afina G C E A, con la 4.ª más aguda que la 3.ª', () => {
    expect(esDeCuerdas('ukulele')).toBe(true);
    expect(esDeCuerdas('drums')).toBe(false);
    expect(nombresCuerdas(UKE).reverse()).toEqual(['G', 'C', 'E', 'A']);
    expect(UKE[3]).toBeGreaterThan(UKE[2]);
  });

  it('no pasa del traste 18', () => {
    expect(Math.max(...posiciones(69 + 18, UKE).map((p) => p.fret))).toBe(18);
    expect(posiciones(69 + 19, UKE)).toEqual([]);
    // El bajo, también de cuatro cuerdas, sigue llegando al 22.
    expect(posiciones(43 + 22, AFINACIONES.bajo)).toHaveLength(1);
  });

  it('Do mayor sale como se enseña: 0003', () => {
    const notas = asignarTrastes(acorde([67, 60, 64, 72]), UKE);
    const porCuerda = [4, 3, 2, 1].map((s) => notas.find((n) => n.string === s)?.fret);
    expect(porCuerda).toEqual([0, 0, 0, 3]);
    expect(acordesDeGuitarra(notas, UKE)[0]?.cifrado).toBe('C');
  });

  it('cada afinación tiene cuatro cuerdas y se elige aparte de la guitarra y el bajo', () => {
    for (const { value } of AFINACIONES_DE.ukulele) expect(AFINACIONES[value]).toHaveLength(4);
    const show = { afinacion: 'drop-d', afinacionUkelele: 'ukelele-sol-grave' } as const;
    expect(afinacionSegun('ukulele', show)[3]).toBe(55);
    expect(afinacionSegun('guitar', show)[5]).toBe(38);
    expect(afinacionSegun('bass', show)).toEqual(AFINACIONES.bajo);
  });
});
