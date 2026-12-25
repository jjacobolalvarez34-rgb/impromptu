import type { NoteEvent, Tecnica } from '@impromptu/core';

/**
 * El MIDI estándar no guarda la cuerda, el traste ni la técnica de una nota de guitarra o bajo.
 * Impromptu los escribe en un texto justo antes de la nota ("tab 71 2 12 tap"): los demás programas
 * lo ignoran y al volver a abrir el archivo la tablatura queda igual (altura, cuerda, traste,
 * técnica y, en un bend, cuántos semitonos sube).
 */
export type DatosTablatura = Pick<NoteEvent, 'string' | 'fret' | 'tecnica' | 'bend'>;

const TECNICAS: readonly Tecnica[] = [
  'bend',
  'slide-arriba',
  'slide-abajo',
  'hammer',
  'pull',
  'tap',
];

export function textoTablatura(n: NoteEvent): string | null {
  if (n.string === undefined || n.fret === undefined) return null;
  const partes: (string | number)[] = ['tab', n.pitch, n.string, n.fret];
  if (n.tecnica) partes.push(n.tecnica);
  if (n.tecnica === 'bend' && n.bend !== undefined) partes.push(Math.round(n.bend * 100) / 100);
  return partes.join(' ');
}

export function leerTablatura(texto: string): { pitch: number; datos: DatosTablatura } | null {
  const [marca, ...resto] = texto.trim().split(/\s+/);
  if (marca !== 'tab' || resto.length < 3) return null;
  const [pitch, string, fret] = resto.slice(0, 3).map(Number) as [number, number, number];
  if (![pitch, string, fret].every(Number.isInteger)) return null;
  if (string < 1 || string > 8 || fret < 0 || fret > 36) return null;
  const datos: DatosTablatura = { string, fret };
  const tecnica = TECNICAS.find((t) => t === resto[3]);
  if (tecnica) datos.tecnica = tecnica;
  const bend = Number(resto[4]);
  if (tecnica === 'bend' && bend > 0) datos.bend = bend;
  return { pitch, datos };
}
