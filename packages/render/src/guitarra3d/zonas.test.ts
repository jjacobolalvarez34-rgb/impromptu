import { describe, expect, it } from 'vitest';
import { centroTraste } from './geometria';
import { aperturaEn, focoEn, zonasCamara } from './zonas';

const nota = (start: number, traste: number) => ({
  start,
  x: centroTraste(traste),
  alAire: traste === 0,
});

describe('cámara por zonas', () => {
  it('no se mueve mientras se toca en la misma zona, ni por una cuerda al aire', () => {
    const z = zonasCamara([nota(0, 1), nota(0.3, 3), nota(0.6, 0), nota(0.9, 2)]);
    expect(z).toHaveLength(1);
    expect(focoEn(z, 0)).toBe(focoEn(z, 5));
  });

  it('del 17 al 3 espera la última nota y baja rápido', () => {
    const z = zonasCamara([nota(0, 15), nota(1, 17), nota(3, 3)]);
    const arriba = focoEn(z, 0)!;
    expect(focoEn(z, 1)).toBe(arriba);
    expect(focoEn(z, 1.1)).toBe(arriba);
    expect(focoEn(z, 1.6)).toBeCloseTo(centroTraste(3), 6);
  });

  it('con notas pegadas también espera a que suene la última', () => {
    const z = zonasCamara([nota(0, 17), nota(0.15, 3)]);
    expect(focoEn(z, 0)).toBeCloseTo(centroTraste(17), 6);
    expect(focoEn(z, 0.45)).toBeCloseTo(centroTraste(3), 6);
  });

  it('en el tapping se queda quieta y se abre para que quepan las dos manos', () => {
    const z = zonasCamara([
      nota(0, 5),
      { ...nota(2, 15), tap: true },
      nota(2.2, 5),
      { ...nota(2.4, 15), tap: true },
      nota(5, 5),
    ]);
    expect(z).toHaveLength(3);
    expect(aperturaEn(z, 0)).toBe(0);
    expect(aperturaEn(z, 2.3)).toBe(1);
    const quieta = focoEn(z, 2.3)!;
    expect(quieta).toBeGreaterThan(centroTraste(5));
    expect(quieta).toBeLessThan(centroTraste(15));
    expect(aperturaEn(z, 6)).toBe(0);
  });

  it('nunca salta de golpe entre dos cuadros', () => {
    const z = zonasCamara([nota(0, 17), nota(0.15, 3), nota(0.3, 17), nota(0.45, 3)]);
    let antes = focoEn(z, 0)!;
    for (let t = 0; t < 1.5; t += 1 / 60) {
      const x = focoEn(z, t)!;
      expect(Math.abs(x - antes)).toBeLessThan(0.05);
      antes = x;
    }
  });
});
