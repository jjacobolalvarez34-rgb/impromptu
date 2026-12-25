import type { NoteEvent, Tecnica } from './model';

/**
 * Técnicas de guitarra y bajo (pedido 56 de Jacobo: "no capta el tapping ni arrastrar el dedo").
 * Primera versión por reglas, con lo que da la IA (Basic Pitch): cuerda y traste de cada nota,
 * cuánto sube su afinación (`bend`) y cuánto se desliza al final (`desliz`), en semitonos. Sigue
 * la idea de Su et al. (ISMIR 2015): un bend es una curva que sube; un slide, una escalera de
 * una nota a otra; hammer-on y pull-off, dos notas ligadas en la misma cuerda sin golpe nuevo.
 */

/** Un bend se nota desde unos dos tercios de semitono (dos casillas de la curva de la IA). */
export const BEND_MINIMO = 0.66;
/** Dos notas están ligadas si entre el fin de una y el inicio de la otra hay menos que esto (s). */
export const LIGADO = 0.05;

/** Una nota ligada no se vuelve a pulsar: suena más suave que la de antes, al menos esto. */
const SUAVE = 0.9;
/** Trastes que la izquierda no alcanza sin moverse: solo puede ser la otra mano. */
const LEJOS = 7;

/** Símbolo de cada técnica en la tablatura y sobre la nota. */
export const SIMBOLO_TECNICA: Record<Tecnica, string> = {
  bend: 'b',
  'slide-arriba': '/',
  'slide-abajo': '\\',
  hammer: 'h',
  pull: 'p',
  tap: 't',
};

/** Marca las técnicas que se reconocen. No cambia las notas que ya traen una (editadas a mano). */
export function conTecnicas(notes: readonly NoteEvent[]): NoteEvent[] {
  const out = notes.map((n) => ({ ...n }));
  const porCuerda = new Map<number, NoteEvent[]>();
  for (const n of out) {
    if (n.string === undefined || n.fret === undefined) continue;
    const lista = porCuerda.get(n.string) ?? [];
    lista.push(n);
    porCuerda.set(n.string, lista);
  }
  for (const n of out) {
    if (!n.tecnica && (n.bend ?? 0) >= BEND_MINIMO) n.tecnica = 'bend';
  }
  for (const lista of porCuerda.values()) {
    lista.sort((a, b) => a.start - b.start);
    for (let i = 1; i < lista.length; i++) {
      const a = lista[i - 1]!;
      const b = lista[i]!;
      if (b.tecnica) continue;
      const hueco = b.start - a.end;
      if (hueco > LIGADO || hueco < -LIGADO) continue;
      const salto = b.fret! - a.fret!;
      if (salto === 0) continue;
      const desliz = a.desliz ?? 0;
      const sube = salto > 0;
      // Hacia o desde la cuerda al aire no se puede deslizar: no hay dedo que arrastrar.
      const alAire = a.fret === 0 || b.fret === 0;
      const suave = b.velocity < a.velocity * SUAVE;
      if (a.tecnica === 'tap' && !sube) {
        // El tapping se suelta tirando de la cuerda: suena la que la otra mano ya tenía pisada.
        b.tecnica = 'pull';
      } else if (!alAire && Math.abs(desliz) >= BEND_MINIMO && desliz > 0 === sube) {
        b.tecnica = sube ? 'slide-arriba' : 'slide-abajo';
      } else if (salto >= 5) {
        // Un salto grande hacia arriba sin deslizarse: lo pisa la otra mano (tapping). Si suena más
        // fuerte que la anterior, se pulsó: es la octava de una línea de bajo. Uno de 5 o 6 trastes
        // solo cuenta si enseguida se suelta hacia donde estaba la izquierda; si no, es un riff.
        const c = lista[i + 1];
        const vuelve =
          c !== undefined &&
          Math.abs(c.start - b.end) <= LIGADO &&
          b.fret! - c.fret! >= 3 &&
          c.velocity <= b.velocity;
        if (b.velocity <= a.velocity && (salto >= LEJOS || vuelve)) b.tecnica = 'tap';
      } else if (!alAire && Math.abs(salto) >= 3 && suave) {
        b.tecnica = sube ? 'slide-arriba' : 'slide-abajo';
      } else if (suave) {
        // Uno o dos trastes (o la cuerda al aire), sin golpe de púa (suena más suave): hammer-on o pull-off.
        b.tecnica = sube ? 'hammer' : 'pull';
      }
    }
  }
  return out;
}
