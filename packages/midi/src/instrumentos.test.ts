import { createNoteEvent, createTake, createTrack } from '@impromptu/core';
import type { Instrument } from '@impromptu/core';
import { describe, expect, it } from 'vitest';
import { exportMidi } from './export';
import { importMidi } from './import';

const pista = (instrument: Instrument, pitch: number) =>
  createTrack({
    instrument,
    name: instrument,
    notes: [createNoteEvent({ pitch, start: 0, end: 0.5, velocity: 90, origin: 'edit' })],
  });

describe('MIDI de guitarra, bajo y batería', () => {
  it('ida y vuelta conserva el instrumento de cada pista', () => {
    const take = createTake({
      title: 'Banda',
      tracks: [pista('piano', 60), pista('guitar', 52), pista('bass', 40), pista('drums', 36)],
    });
    const { take: leida } = importMidi(exportMidi(take));
    expect(leida.tracks.map((t) => t.instrument).sort()).toEqual([
      'bass',
      'drums',
      'guitar',
      'piano',
    ]);
  });

  it('ida y vuelta conserva cuerda, traste y técnica de la guitarra', () => {
    const nota = (pitch: number, start: number, extra: object) =>
      createNoteEvent({ pitch, start, end: start + 0.4, velocity: 90, origin: 'edit', ...extra });
    const notes = [
      nota(71, 0, { string: 2, fret: 12, tecnica: 'tap' }),
      nota(64, 0.5, { string: 2, fret: 5, tecnica: 'pull' }),
      nota(62, 1, { string: 3, fret: 7, tecnica: 'bend', bend: 2 }),
      nota(60, 1.5, {}),
    ];
    const take = createTake({
      title: 'Tapping',
      tracks: [createTrack({ instrument: 'guitar', name: 'Guitarra', notes })],
    });
    const leidas = importMidi(exportMidi(take)).take.tracks[0]!.notes;
    expect(leidas.map((n) => [n.string, n.fret, n.tecnica, n.bend])).toEqual([
      [2, 12, 'tap', undefined],
      [2, 5, 'pull', undefined],
      [3, 7, 'bend', 2],
      [undefined, undefined, undefined, undefined],
    ]);
  });
});

describe('ukelele', () => {
  it('se reconoce por el nombre de la pista (General MIDI no lo tiene)', () => {
    const una = (name: string, instrument: Instrument) => {
      const take = createTake({ title: 't', tracks: [{ ...pista(instrument, 67), name }] });
      return importMidi(exportMidi(take)).take.tracks[0]!.instrument;
    };
    expect(una('Ukelele', 'ukulele')).toBe('ukulele');
    expect(una('Ukulele 1', 'guitar')).toBe('ukulele');
    expect(una('Guitarra', 'guitar')).toBe('guitar');
  });
});
