import { describe, expect, it } from 'vitest';
import { planearMano } from './dedos3d';
import { flexion, lugarMano, presenciaTapping } from './mano3d';

describe('mano de la guitarra 3D', () => {
  it('doblar un dedo deja la yema a la distancia pedida', () => {
    const largos = [0.043, 0.019, 0.03] as const;
    for (const dist of [0.035, 0.05, 0.07, 0.088]) {
      const f = flexion(largos, dist);
      const x = largos.reduce((a, l, i) => a + l * Math.cos(f[i]!), 0);
      const y = largos.reduce((a, l, i) => a + l * Math.sin(f[i]!), 0);
      expect(x).toBeCloseTo(dist, 4);
      expect(y).toBeCloseTo(0, 4);
      // Dobla siempre hacia el mismo lado: cada falange más abajo que la anterior.
      expect(f[0]).toBeGreaterThan(f[1]);
      expect(f[1]).toBeGreaterThan(f[2]);
    }
  });

  it('la mano ya está en las graves cuando el dedo llega a la 6.ª', () => {
    const { posiciones } = planearMano([
      { start: 0, end: 0.45, cuerda: 1, traste: 5 },
      { start: 0.5, end: 1, cuerda: 6, traste: 5 },
    ]);
    expect(lugarMano(posiciones, 0.1)!.cuerda).toBe(1);
    expect(lugarMano(posiciones, 0.48)!.cuerda).toBeCloseTo(6);
  });

  it('la derecha entra antes del tapping, se queda entre dos cercanos y se va', () => {
    const { posiciones } = planearMano(
      [2, 3, 8].map((start) => ({
        start,
        end: start + 0.2,
        cuerda: 1,
        traste: 12,
        tecnica: 'tap',
      })),
      [],
      'derecha',
    );
    const en = (t: number) => presenciaTapping(posiciones, t);
    expect(en(0.5)).toBe(0);
    expect(en(2)).toBe(1);
    expect(en(2.6)).toBe(1);
    expect(en(5.5)).toBe(0);
    expect(en(8)).toBe(1);
    expect(presenciaTapping([], 1)).toBe(0);
  });

  it('la mano no salta: del traste 16 al 1 viaja sin tirones', () => {
    const { posiciones } = planearMano([
      { start: 0, end: 0.55, cuerda: 1, traste: 16 },
      { start: 0.55, end: 1, cuerda: 2, traste: 1 },
    ]);
    let antes = lugarMano(posiciones, 0)!.x;
    for (let t = 0; t < 1; t += 1 / 60) {
      const x = lugarMano(posiciones, t)!.x;
      expect(Math.abs(x - antes)).toBeLessThan(0.035);
      antes = x;
    }
    expect(lugarMano(posiciones, 0.55)!.x).toBeLessThan(0.1);
  });
});
