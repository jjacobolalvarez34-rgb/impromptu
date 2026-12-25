import { describe, expect, it } from 'vitest';
import { createNoteEvent } from './factory';
import { conTecnicas } from './tecnicas';
import type { NoteEvent } from './model';

const n = (
  start: number,
  end: number,
  string: number,
  fret: number,
  extra: Partial<NoteEvent> = {},
): NoteEvent =>
  createNoteEvent({
    pitch: 40 + fret,
    start,
    end,
    velocity: 90,
    origin: 'audio',
    string,
    fret,
    ...extra,
  });

describe('técnicas de guitarra (pedido 56)', () => {
  it('después de un tapping se baja con pull-off, no con slide', () => {
    const n = (start: number, fret: number, tecnica?: 'tap') => ({
      ...createNoteEvent({
        pitch: 59 + fret,
        start,
        end: start + 0.2,
        velocity: 80,
        origin: 'midi-file',
      }),
      string: 2,
      fret,
      ...(tecnica ? { tecnica } : {}),
    });
    const r = conTecnicas([n(0, 12, 'tap'), n(0.2, 5)] as NoteEvent[]);
    expect(r[1]!.tecnica).toBe('pull');
  });

  it('bend: la afinación de la nota sube', () => {
    const [a] = conTecnicas([n(0, 1, 2, 7, { bend: 1.2 })]);
    expect(a!.tecnica).toBe('bend');
    const [b] = conTecnicas([n(0, 1, 2, 7, { bend: 0.3 })]);
    expect(b!.tecnica).toBeUndefined();
  });

  it('hacia la cuerda al aire o desde ella no hay slide', () => {
    expect(conTecnicas([n(0, 0.3, 1, 4), n(0.3, 0.6, 1, 0)])[1]!.tecnica).toBeUndefined();
    expect(conTecnicas([n(0, 0.3, 1, 0), n(0.3, 0.6, 1, 4)])[1]!.tecnica).toBeUndefined();
  });

  it('slide: dos notas ligadas en la misma cuerda que se deslizan', () => {
    const r = conTecnicas([n(0, 0.5, 3, 5, { desliz: 2 }), n(0.5, 1, 3, 7)]);
    expect(r[1]!.tecnica).toBe('slide-arriba');
    const baja = conTecnicas([n(0, 0.5, 3, 9), n(0.52, 1, 3, 5, { velocity: 60 })]);
    expect(baja[1]!.tecnica).toBe('slide-abajo');
  });

  it('hammer-on y pull-off: ligadas, uno o dos trastes, sin golpe nuevo', () => {
    const h = conTecnicas([n(0, 0.3, 1, 5), n(0.3, 0.6, 1, 7, { velocity: 60 })]);
    expect(h[1]!.tecnica).toBe('hammer');
    const p = conTecnicas([n(0, 0.3, 1, 7), n(0.31, 0.6, 1, 5, { velocity: 60 })]);
    expect(p[1]!.tecnica).toBe('pull');
    // Con golpe de púa (igual de fuerte) no es hammer-on.
    const picada = conTecnicas([n(0, 0.3, 1, 5), n(0.3, 0.6, 1, 7)]);
    expect(picada[1]!.tecnica).toBeUndefined();
  });

  it('tapping: un salto grande hacia arriba sin deslizarse', () => {
    const r = conTecnicas([n(0, 0.2, 1, 5), n(0.2, 0.4, 1, 12)]);
    expect(r[1]!.tecnica).toBe('tap');
  });

  it('una octava pulsada más fuerte (línea de bajo) no es tapping', () => {
    const r = conTecnicas([n(0, 0.2, 1, 0, { velocity: 84 }), n(0.2, 0.4, 1, 5, { velocity: 98 })]);
    expect(r[1]!.tecnica).toBeUndefined();
  });

  it('separadas en el tiempo o en otra cuerda no son técnica', () => {
    const r = conTecnicas([n(0, 0.3, 1, 5), n(0.6, 0.9, 1, 7, { velocity: 50 })]);
    expect(r[1]!.tecnica).toBeUndefined();
    const otra = conTecnicas([n(0, 0.3, 1, 5), n(0.3, 0.6, 2, 7, { velocity: 50 })]);
    expect(otra[1]!.tecnica).toBeUndefined();
  });

  it('un riff pulsado no es slide ni tapping, aunque salte de traste', () => {
    // La gruta del rey de la montaña: 2, 5, 2, 7, 5 en la misma cuerda, todas pulsadas.
    const riff = [2, 5, 2, 7, 5].map((f, i) => n(i * 0.2, i * 0.2 + 0.19, 1, f));
    expect(conTecnicas(riff).map((x) => x.tecnica)).toEqual(Array(5).fill(undefined));
    // Pero 5, 10, 5 sí: la izquierda se queda en el 5 y la otra mano pisa el 10.
    const tap = [5, 10, 5].map((f, i) => n(i * 0.1, i * 0.1 + 0.1, 1, f));
    expect(conTecnicas(tap).map((x) => x.tecnica)).toEqual([undefined, 'tap', 'pull']);
  });

  it('respeta la técnica que ya trae una nota', () => {
    const r = conTecnicas([n(0, 0.3, 1, 5), n(0.3, 0.6, 1, 12, { tecnica: 'slide-arriba' })]);
    expect(r[1]!.tecnica).toBe('slide-arriba');
  });
});
