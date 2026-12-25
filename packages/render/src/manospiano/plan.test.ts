import { describe, expect, it } from 'vitest';
import type { Finger, Hand, NoteEvent } from '@impromptu/core';
import { createNoteEvent } from '@impromptu/core';
import { layoutKeyboard } from '../keyboard-layout';
import { REPOSO, TECLA, dedoEn, manoEn, planearMano, planearManosPiano } from './plan';

const teclado = layoutKeyboard({ low: 36, high: 96 });
const nota = (start: number, end: number, pitch: number, finger: Finger, hand: Hand = 'R') =>
  createNoteEvent({ start, end, pitch, velocity: 80, hand, finger, origin: 'midi-file' });

describe('manos del piano', () => {
  it('cinco teclas seguidas se tocan sin mover la mano', () => {
    const notas = [60, 62, 64, 65, 67].map((p, i) =>
      nota(i * 0.25, i * 0.25 + 0.25, p, (i + 1) as Finger),
    );
    const { pasos } = planearMano(notas, 'R', teclado);
    const xs = pasos.map((p) => p.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(0.002);
  });

  it('en una octava la mano se abre y queda en el medio', () => {
    const { pasos } = planearMano([nota(0, 1, 60, 1), nota(0, 1, 72, 5)], 'R', teclado);
    expect(pasos[0]!.abre).toBeGreaterThan(0.9);
    const do4 = (teclado.key(60)!.x + teclado.key(60)!.width / 2) * teclado.whiteCount * TECLA;
    expect(pasos[0]!.x - do4).toBeGreaterThan(0.06);
    expect(pasos[0]!.x - do4).toBeLessThan(0.11);
  });

  it('la izquierda es el espejo: el pulgar va a la derecha', () => {
    const { pasos } = planearMano([nota(0, 1, 60, 1, 'L')], 'L', teclado);
    const do4 = (teclado.key(60)!.x + teclado.key(60)!.width / 2) * teclado.whiteCount * TECLA;
    expect(pasos[0]!.x).toBeCloseTo(do4 + REPOSO[0], 5);
  });

  it('en un salto la mano viaja sin tirones y ningún dedo se queda atrás', () => {
    const { pasos, dedos } = planearMano(
      [nota(0, 0.5, 48, 5, 'L'), nota(0.5, 1, 72, 1, 'L')],
      'L',
      teclado,
    );
    let antes = manoEn(pasos, 0).x;
    for (let t = 0; t < 1; t += 1 / 60) {
      const { x } = manoEn(pasos, t);
      expect(Math.abs(x - antes) * 60).toBeLessThan(2.5);
      antes = x;
    }
    expect(dedos[4][0]!.fin).toBeLessThan(0.4);
  });

  it('el dedo está abajo desde que empieza la nota y arriba antes de repetirla', () => {
    const { dedos } = planearMano([nota(1, 1.5, 60, 2), nota(1.5, 2, 60, 2)], 'R', teclado);
    expect(dedoEn(dedos[1], 0.5).baja).toBe(0);
    expect(dedoEn(dedos[1], 1).baja).toBe(1);
    expect(dedoEn(dedos[1], 1.3).baja).toBe(1);
    expect(Math.min(...[1.44, 1.46, 1.48].map((t) => dedoEn(dedos[1], t).baja))).toBeLessThan(0.7);
    expect(dedoEn(dedos[1], 1.5).baja).toBe(1);
  });

  it('si la pieza no trae manos ni dedos, los pone sin tocar la toma', () => {
    const notas: NoteEvent[] = [48, 72].map((pitch) =>
      createNoteEvent({ start: 0, end: 1, pitch, velocity: 80, origin: 'midi-file' }),
    );
    const planes = planearManosPiano(
      {
        tracks: [{ id: 'p', instrument: 'piano', name: 'Piano', notes: notas, pedals: [] }],
      } as never,
      teclado,
    );
    expect(planes.map((p) => p.mano)).toEqual(['L', 'R']);
    expect(notas.every((n) => n.finger === null)).toBe(true);
  });
});
