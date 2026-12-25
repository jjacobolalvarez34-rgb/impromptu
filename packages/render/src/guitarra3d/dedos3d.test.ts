import { describe, expect, it } from 'vitest';
import { asignarDedos, planearMano } from './dedos3d';

/** Forma de la 6.ª a la 1.ª, como se escribe un acorde: "x32010". */
const notas = (forma: string) =>
  [...forma]
    .map((f, i) => ({ cuerda: 6 - i, traste: Number(f) }))
    .filter((n) => Number.isFinite(n.traste) && n.traste > 0);
const dedos = (forma: string, lugar: number) =>
  asignarDedos(notas(forma), lugar)
    .flatMap((d) => d.notas.map((n) => `${n.cuerda}:${d.dedo}`))
    .sort()
    .join(' ');

describe('digitación de la mano izquierda', () => {
  it('acordes al aire como se enseñan', () => {
    expect(dedos('x32010', 1)).toBe('2:1 4:2 5:3'); // Do
    expect(dedos('x02210', 1)).toBe('2:1 3:3 4:2'); // La menor
    expect(dedos('022100', 1)).toBe('3:1 4:3 5:2'); // Mi
    expect(dedos('xx0232', 2)).toBe('1:2 2:3 3:1'); // Re
  });

  it('Fa con cejilla del índice', () => {
    expect(dedos('133211', 1)).toBe('1:1 2:1 3:2 4:4 5:3 6:1');
  });

  it('una escala en posición: un dedo por traste y la mano quieta', () => {
    const plan = planearMano(
      [5, 6, 7, 8].map((traste, i) => ({ start: i, end: i + 0.9, cuerda: 2, traste })),
    );
    expect(plan.posiciones.map((p) => p.traste)).toEqual([5, 5, 5, 5]);
    expect(plan.dedos.map((d) => d.length)).toEqual([1, 1, 1, 1]);
  });

  it('un acorde arpegiado se arma completo desde el comienzo', () => {
    const forma = [0, 1, 0, 2, 3, null];
    const plan = planearMano(
      [
        { start: 1, end: 3, cuerda: 5, traste: 3 },
        { start: 1.3, end: 3, cuerda: 4, traste: 2 },
        { start: 1.9, end: 3, cuerda: 2, traste: 1 },
      ],
      [{ start: 1, end: 3, forma }],
    );
    for (const d of [0, 1, 2]) expect(plan.dedos[d]![0]!.ini).toBe(1);
  });

  it('el slide lo hace el mismo dedo y la mano viaja con él', () => {
    const plan = planearMano([
      { start: 0, end: 0.5, cuerda: 1, traste: 5 },
      { start: 0.5, end: 1, cuerda: 1, traste: 9, tecnica: 'slide-up' },
    ]);
    const con = plan.dedos.findIndex((d) => d.length > 0);
    expect(plan.dedos[con]).toHaveLength(2);
    expect(plan.posiciones[1]!.traste - plan.posiciones[0]!.traste).toBe(4);
  });

  it('en un salto largo los dedos sueltan cuando la mano sale, después de tocar la nota', () => {
    const plan = planearMano([
      { start: 0, end: 0.6, cuerda: 1, traste: 16 },
      { start: 0.6, end: 1, cuerda: 2, traste: 1 },
    ]);
    const { sale } = plan.posiciones[1]!;
    const primera = plan.dedos.flat().find((p) => p.traste === 16)!;
    expect(sale).toBeGreaterThan(0.2);
    expect(sale).toBeLessThan(0.45);
    expect(primera.fin).toBeCloseTo(sale);
  });

  it('en un pull-off el dedo de abajo ya estaba pisado, y en un hammer-on no se levanta', () => {
    const plan = planearMano([
      { start: 0, end: 0.3, cuerda: 1, traste: 5 },
      { start: 0.3, end: 0.6, cuerda: 1, traste: 7, tecnica: 'hammer' },
      { start: 0.6, end: 0.9, cuerda: 1, traste: 5, tecnica: 'pull' },
    ]);
    const abajo = plan.dedos.flat().filter((p) => p.traste === 5);
    const arriba = plan.dedos.flat().find((p) => p.traste === 7)!;
    expect(arriba).toMatchObject({ golpea: true, tira: true });
    // Sigue pisado de corrido desde la primera nota hasta la última.
    for (const t of [0.1, 0.4, 0.55, 0.7])
      expect(abajo.some((p) => p.ini <= t && t <= p.fin)).toBe(true);
  });

  it('el bend lo hacen tres dedos en la misma cuerda, con el anular en la nota', () => {
    const plan = planearMano([{ start: 0, end: 1, cuerda: 2, traste: 8, tecnica: 'bend' }]);
    expect(plan.dedos.map((d) => d[0]?.traste)).toEqual([6, 7, 8, undefined]);
  });

  it('el tapping es de la otra mano: la izquierda no lo pisa', () => {
    const notas = [
      { start: 0, end: 0.2, cuerda: 2, traste: 12, tecnica: 'tap' },
      { start: 0.2, end: 0.4, cuerda: 2, traste: 5, tecnica: 'pull' },
    ];
    const izquierda = planearMano(notas).dedos.flat();
    const derecha = planearMano(notas, [], 'derecha').dedos;
    expect(izquierda.map((p) => p.traste)).toEqual([5]);
    // Ya estaba pisada cuando suena el tapping, y lo toca el medio.
    expect(izquierda[0]!.ini).toBe(0);
    expect(derecha[1]!.map((p) => p.traste)).toEqual([12]);
  });

  it('un dedo nunca pisa dos sitios a la vez y suelta antes de la siguiente', () => {
    const plan = planearMano(
      Array.from({ length: 40 }, (_, i) => ({
        start: i * 0.12,
        end: i * 0.12 + 1,
        cuerda: 1 + (i % 3),
        traste: 1 + ((i * 7) % 15),
      })),
    );
    for (const lista of plan.dedos)
      lista.forEach((p, i) => {
        if (lista[i + 1]) expect(p.fin).toBeLessThanOrEqual(lista[i + 1]!.ini);
      });
  });
});
