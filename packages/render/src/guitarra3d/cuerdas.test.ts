import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { ordenarRecorridos, puntoCuerda, radioCuerda, trazoCuerda, tuboCuerda } from './cuerdas';
import { ANCHOS_REALES, posicionNota } from './geometria';

// Como las de la Negra: el modelo las traía cruzadas respecto al diapasón.
const delModelo = [1, 2, 3, 4, 5, 6].map((s) => [
  new Vector3(-0.02 - s * 0.02, -0.005, 0.03 - s * 0.007),
  new Vector3(0, 0.002, 0.026 - s * 0.0075),
  new Vector3(0.66, 0.008, 0.02 - s * 0.0075),
]);
const recorridos = ordenarRecorridos(delModelo);

describe('cuerdas de la guitarra 3D', () => {
  it('pasan por donde caen las notas en todos los trastes', () => {
    for (let s = 1; s <= 6; s++)
      for (const traste of [1, 5, 12, 22]) {
        const nota = posicionNota(s, traste, 6);
        const p = puntoCuerda(s, nota.x, 6, ANCHOS_REALES, recorridos);
        expect(p.z).toBeCloseTo(nota.z, 6);
      }
  });

  it('terminan en la clavija y en la silleta del modelo, a su altura', () => {
    const t = trazoCuerda(6, 6, ANCHOS_REALES, recorridos);
    expect(t[0]!.distanceTo(recorridos[5]![0]!)).toBeLessThan(1e-9);
    expect(t.at(-1)!.distanceTo(recorridos[5]![2]!)).toBeLessThan(1e-9);
  });

  it('la grave va a la clavija más cercana a la cejuela, como en una Stratocaster', () => {
    const x = (s: number) => trazoCuerda(s, 6, ANCHOS_REALES, recorridos)[0]!.x;
    expect(x(6)).toBeGreaterThan(x(1));
    expect(recorridos[0]!.at(-1)!.z).toBeLessThan(recorridos[5]!.at(-1)!.z);
  });

  it('sin puntos del modelo van rectas, y en el bajo usa cuatro', () => {
    expect(puntoCuerda(1, 0.3, 6, ANCHOS_REALES, []).y).toBeCloseTo(0.004);
    expect(trazoCuerda(4, 4, ANCHOS_REALES, recorridos)[0]!.z).toBeCloseTo(recorridos[5]![0]!.z);
  });

  it('la grave es más gruesa que la aguda y ninguna pasa de 2 mm', () => {
    expect(radioCuerda(6, 'guitar')).toBeGreaterThan(radioCuerda(1, 'guitar') * 2);
    expect(radioCuerda(6, 'guitar') * 2).toBeLessThan(0.002);
    const caras = tuboCuerda(trazoCuerda(1, 6, ANCHOS_REALES, []), 0.0004);
    expect(caras.getIndex()!.count).toBe(2 * 10 * 6);
  });
});
