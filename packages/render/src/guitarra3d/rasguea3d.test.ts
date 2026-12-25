import { describe, expect, it } from 'vitest';
import { medidaDe } from './modelos';
import { ejesRasguea, planearPasadas, yemaPasada } from './rasguea3d';

/** Cuerdas a 1 cm: la 1.ª en −1,5 cm y la 4.ª en +1,5 cm. */
const cuerda = (s: number) => (s - 2.5) * 0.01;
const golpe = (t: number, abajo: boolean, golpe: number) =>
  (abajo ? [4, 3, 2, 1] : [1, 2, 3, 4]).map((c, i) => ({ start: t + i * 0.02, cuerda: c, golpe }));

describe('derecha del ukelele', () => {
  const pasadas = planearPasadas(
    [...golpe(1, true, 0), ...golpe(1.5, false, 1)],
    [{ dir: 'abajo' }, { dir: 'arriba' }],
  );

  it('un rasgueo es una sola pasada, en su dirección', () => {
    expect(pasadas).toEqual([
      { t: 1, fin: 1.06, dir: 'abajo', de: 4, a: 1 },
      { t: 1.5, fin: 1.56, dir: 'arriba', de: 1, a: 4 },
    ]);
  });

  it('la uña toca cada cuerda cuando suena', () => {
    for (const n of [...golpe(1, true, 0), ...golpe(1.5, false, 1)]) {
      const { z, y } = yemaPasada(pasadas, n.start, cuerda);
      expect(z).toBeCloseTo(cuerda(n.cuerda), 5);
      expect(y).toBeCloseTo(0.0075, 5);
    }
  });

  it('entre golpe y golpe se levanta y no da saltos', () => {
    expect(yemaPasada(pasadas, 1.3, cuerda).y).toBeGreaterThan(0.015);
    let antes = yemaPasada(pasadas, 0.5, cuerda);
    for (let t = 0.5; t < 2.5; t += 1 / 240) {
      const p = yemaPasada(pasadas, t, cuerda);
      // Lo más rápido es el rasgueo mismo: 3 cm en 60 ms.
      expect(Math.abs(p.z - antes.z)).toBeLessThan(0.0035);
      expect(Math.abs(p.y - antes.y)).toBeLessThan(0.0035);
      antes = p;
    }
  });

  it('las notas sueltas alternan abajo y arriba; las ligadas no se pulsan', () => {
    const p = planearPasadas(
      [
        { start: 0, cuerda: 1 },
        { start: 0.5, cuerda: 2 },
        { start: 0.7, cuerda: 2, tecnica: 'hammer' },
        { start: 1, cuerda: 3 },
      ],
      [],
    );
    expect(p.map((x) => x.dir)).toEqual(['abajo', 'arriba', 'abajo']);
    expect(p.map((x) => x.de)).toEqual([1, 2, 3]);
  });

  it('es una derecha con la palma hacia las cuerdas', () => {
    const { ancho, sube, palma } = ejesRasguea(0.2);
    expect(palma.y).toBeLessThan(-0.9);
    expect(ancho.clone().cross(sube).dot(palma)).toBeCloseTo(-1, 5);
  });

  it('cada instrumento se dibuja a su escala', () => {
    expect(medidaDe('ukulele')).toBeCloseTo(0.648 / 0.381, 1);
    expect(medidaDe('bass')).toBeCloseTo(0.648 / 0.864, 2);
    expect(medidaDe('guitar')).toBe(1);
  });
});
