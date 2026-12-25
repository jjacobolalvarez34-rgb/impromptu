import { describe, expect, it } from 'vitest';
import { planearMano } from './dedos3d';
import { cuerdaPulsa, planearPulsos } from './pulsa3d';

const n = (start: number, cuerda: number, tecnica?: string) => ({
  start,
  cuerda,
  ...(tecnica ? { tecnica } : {}),
});

describe('manos del bajo 3D', () => {
  it('índice y medio se turnan; al bajar a la cuerda de al lado sigue el mismo dedo', () => {
    const p = planearPulsos([n(0, 3), n(0.3, 3), n(0.6, 4), n(0.9, 4), n(1.2, 1)]);
    expect(p.map((x) => x.dedo)).toEqual([0, 1, 1, 0, 1]);
  });

  it('los ligados no se pulsan', () => {
    const p = planearPulsos([n(0, 2), n(0.2, 2, 'hammer'), n(0.4, 2, 'pull'), n(0.6, 2)]);
    expect(p.map((x) => x.t)).toEqual([0, 0.6]);
  });

  it('la mano ya está en la cuerda cuando suena', () => {
    const p = planearPulsos([n(0, 1), n(1, 4)]);
    expect(cuerdaPulsa(p, 0.3)).toBe(1);
    expect(cuerdaPulsa(p, 0.99)).toBeCloseTo(4);
    expect(cuerdaPulsa([], 0)).toBeGreaterThan(0);
  });

  it('en los primeros trastes el bajo usa índice, medio y meñique', () => {
    const notas = [1, 2, 3].map((traste, i) => ({
      start: i * 0.4,
      end: i * 0.4 + 0.35,
      cuerda: 4,
      traste,
    }));
    const usa = (medida: number) =>
      planearMano(notas, [], 'izquierda', medida).dedos.map((d) => d.length);
    expect(usa(0.75)).toEqual([1, 1, 0, 1]);
    expect(usa(1)).toEqual([1, 1, 1, 0]);
  });
});
