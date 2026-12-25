import { describe, expect, it } from 'vitest';
import { createNoteEvent } from './factory';
import {
  AFINACIONES,
  AFINACIONES_DE,
  afinacionDe,
  asignarTrastes,
  nombresCuerdas,
  posiciones,
} from './guitar';
import { PIEZAS_BATERIA, piezaDeNota } from './drums';

let id = 0;
const nota = (pitch: number, start: number) =>
  createNoteEvent(
    { pitch, start, end: start + 0.4, velocity: 80, origin: 'audio' },
    () => `n${id++}`,
  );

describe('guitarra', () => {
  it('el mi grave solo cabe al aire en la sexta cuerda', () => {
    expect(posiciones(40)).toEqual([{ string: 6, fret: 0 }]);
    // El mi agudo, en la sexta cuerda, caería en el traste 24: fuera del mástil de 22.
    expect(posiciones(64).map((p) => p.string)).toEqual([1, 2, 3, 4, 5]);
  });

  it('un acorde de mi mayor abierto sale en su forma de siempre', () => {
    // Mi mayor: 40 47 52 56 59 64 (cuerdas 6 a 1: 0 2 2 1 0 0).
    const acorde = [40, 47, 52, 56, 59, 64].map((p) => nota(p, 0));
    const r = asignarTrastes(acorde);
    expect(r.map((n) => [n.string, n.fret])).toEqual([
      [6, 0],
      [5, 2],
      [4, 2],
      [3, 1],
      [2, 0],
      [1, 0],
    ]);
  });

  it('una melodía no salta de un extremo al otro del mástil', () => {
    const melodia = [67, 69, 71, 72, 74].map((p, i) => nota(p, i * 0.5));
    // Las cuerdas al aire no mueven la mano: cuenta solo lo pisado.
    const trastes = asignarTrastes(melodia)
      .map((n) => n.fret!)
      .filter((f) => f > 0);
    expect(Math.max(...trastes) - Math.min(...trastes)).toBeLessThanOrEqual(5);
  });

  it('respeta la cuerda y el traste puestos a mano', () => {
    const n = { ...nota(64, 0), string: 2, fret: 5 };
    expect(asignarTrastes([n])[0]).toMatchObject({ string: 2, fret: 5 });
  });

  it('una nota fuera del rango queda sin cuerda', () => {
    expect(asignarTrastes([nota(30, 0)])[0]!.string).toBeUndefined();
    expect(AFINACIONES.bajo).toHaveLength(4);
  });
});

describe('acordes más abiertos que una mano', () => {
  it('no tumban la pieza (tapping o un acorde de otro instrumento)', () => {
    const n = (pitch: number, string?: number, fret?: number) => ({
      ...createNoteEvent({ pitch, start: 0, end: 1, velocity: 80, origin: 'midi-file' }),
      ...(string !== undefined ? { string, fret: fret! } : {}),
    });
    const fijas = asignarTrastes([n(67, 2, 8), n(76, 1, 12), n(69, 3, 14)]);
    expect(fijas.map((x) => x.fret)).toEqual([8, 12, 14]);
    // Mi grave con Fa sostenido y Do altísimo: solo cabe estirando de un lado al otro.
    expect(asignarTrastes([n(41), n(86), n(85)])).toHaveLength(3);
  });
});

describe('batería', () => {
  it('reconoce las piezas del mapa General MIDI', () => {
    expect(piezaDeNota(36)!.id).toBe('bombo');
    expect(piezaDeNota(40)!.id).toBe('caja');
    expect(piezaDeNota(46)!.id).toBe('hihat');
    expect(piezaDeNota(60)).toBeNull();
    expect(new Set(PIEZAS_BATERIA.map((p) => p.id)).size).toBe(PIEZAS_BATERIA.length);
  });
});

describe('cambiar de afinación', () => {
  const nota = (pitch: number, string?: number, fret?: number, start = 0) => ({
    ...createNoteEvent({ pitch, start, end: start + 1, velocity: 80, origin: 'midi-file' }),
    ...(string !== undefined ? { string, fret: fret! } : {}),
  });
  const lugares = (notas: ReturnType<typeof nota>[], afinacion: readonly number[]) =>
    asignarTrastes(notas, afinacion).map((n) => [n.string, n.fret]);

  it('cada nota se queda en su cuerda con el traste que le toca', () => {
    // Mi quinta (6:0, 5:2) en Drop D: el Mi grave ya no es al aire.
    const quinta = [nota(40, 6, 0), nota(47, 5, 2)];
    expect(lugares(quinta, AFINACIONES['drop-d'])).toEqual([
      [6, 2],
      [5, 2],
    ]);
    // De vuelta a la normal queda como estaba.
    expect(lugares(asignarTrastes(quinta, AFINACIONES['drop-d']), AFINACIONES.estandar)).toEqual([
      [6, 0],
      [5, 2],
    ]);
  });

  it('lo que ya no cabe en su cuerda se busca en otra', () => {
    expect(lugares([nota(86, 1, 22)], AFINACIONES['tono-abajo'])).toEqual([[undefined, undefined]]);
    expect(lugares([nota(69, 3, 14)], [64, 59, 71, 50, 45, 40])).toEqual([[1, 5]]);
  });

  it('aparece la nota grave que antes no existía', () => {
    expect(lugares([nota(38)], AFINACIONES.estandar)).toEqual([[undefined, undefined]]);
    expect(lugares([nota(38)], AFINACIONES['drop-d'])).toEqual([[6, 0]]);
    expect(lugares([nota(26)], afinacionDe('bass', 'bajo-drop-d'))).toEqual([[4, 0]]);
  });

  it('todas las afinaciones de la lista existen y una ajena cae en la normal', () => {
    for (const inst of ['guitar', 'bass'] as const)
      for (const { value } of AFINACIONES_DE[inst])
        expect(afinacionDe(inst, value)).toBe(AFINACIONES[value]);
    expect(afinacionDe('bass', 'drop-d')).toBe(AFINACIONES.bajo);
    expect(nombresCuerdas(AFINACIONES.dadgad)).toEqual(['D', 'A', 'G', 'D', 'A', 'D']);
  });
});
