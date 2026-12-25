import { Vector3 } from 'three';
import type { Group } from 'three';
import { ManoModelo } from '../mano/modelo';
import type { Ejes, MaterialMano } from '../mano/modelo';
import type { MarcoMano } from './mano3d';
import { medidasDe } from './mano3d';
import { suave } from './tecnicas3d';

/** Una pasada del índice por las cuerdas: un rasgueo entero o el toque de una sola. */
export interface Pasada {
  t: number;
  /** Cuándo toca la última cuerda. */
  fin: number;
  /** Primera y última cuerda que toca. Hacia abajo va de la 4.ª a la 1.ª. */
  de: number;
  a: number;
  dir: 'abajo' | 'arriba';
}

/** Notas que suenan sin la derecha: las liga la izquierda. */
const LIGADAS = /^(hammer|pull|tap|slide)/;
/** Notas a la vez (s), cuando no son parte de un rasgueo. */
const JUNTAS = 0.02;

/**
 * Las pasadas de toda la pieza. Los rasgueos llevan la dirección que ya se detectó; las notas
 * sueltas alternan abajo y arriba.
 */
export function planearPasadas(
  notas: readonly { start: number; cuerda: number; tecnica?: string; golpe?: number }[],
  golpes: readonly { dir: Pasada['dir'] }[],
): Pasada[] {
  const grupos: { notas: { start: number; cuerda: number }[]; golpe: number | undefined }[] = [];
  const orden = notas
    .filter((n) => !LIGADAS.test(n.tecnica ?? ''))
    .sort((a, b) => a.start - b.start);
  for (const n of orden) {
    const g = grupos[grupos.length - 1];
    const sigue =
      g && g.golpe === n.golpe && (n.golpe !== undefined || n.start - g.notas[0]!.start < JUNTAS);
    if (sigue) g.notas.push(n);
    else grupos.push({ notas: [n], golpe: n.golpe });
  }
  const salida: Pasada[] = [];
  for (const g of grupos) {
    const cuerdas = g.notas.map((n) => n.cuerda);
    const antes = salida[salida.length - 1]?.dir;
    const dir =
      (g.golpe === undefined ? undefined : golpes[g.golpe]?.dir) ??
      (antes === 'abajo' ? 'arriba' : 'abajo');
    const [alta, baja] = [Math.min(...cuerdas), Math.max(...cuerdas)];
    salida.push({
      t: g.notas[0]!.start,
      fin: g.notas[g.notas.length - 1]!.start,
      dir,
      de: dir === 'abajo' ? baja : alta,
      a: dir === 'abajo' ? alta : baja,
    });
  }
  return salida;
}

/** Donde termina el diapasón, que es donde se rasguea un ukelele (m, en la escena). */
const DONDE = 0.448;
/** Altura de la yema al rozar las cuerdas y al volver por encima (m). */
const TOCA = 0.0075;
const VUELVE = 0.021;
/** Cuánto antes de la primera cuerda arranca la pasada y cuánto sigue después de la última (m). */
const VUELO = 0.013;
const VUELO_SUELTA = 0.005;
/** Lo que tarda en llegar a la primera cuerda y en frenar después de la última (s). */
const ENTRA = 0.045;
const SALE = 0.07;

/** Dónde va la yema del índice en `t`: a lo ancho de las cuerdas y su altura (m). */
export function yemaPasada(
  pasadas: readonly Pasada[],
  t: number,
  cuerda: (s: number) => number,
): { z: number; y: number } {
  const punta = (p: Pasada, alFinal: boolean) => {
    const vuelo = (p.de === p.a ? VUELO_SUELTA : VUELO) * (p.dir === 'abajo' ? 1 : -1);
    return alFinal ? cuerda(p.a) - vuelo : cuerda(p.de) + vuelo;
  };
  let i = 0;
  while (i < pasadas.length && pasadas[i]!.t - ENTRA <= t) i++;
  const a = pasadas[i - 1];
  const b = pasadas[i];
  if (a) {
    // La siguiente puede venir pegada: la salida se acorta.
    const hasta = Math.min(a.fin + SALE, b ? b.t - ENTRA : Infinity);
    if (t < hasta) {
      const [z0, z1, z2, z3] = [punta(a, false), cuerda(a.de), cuerda(a.a), punta(a, true)];
      if (t < a.t) return { z: z0 + ((z1 - z0) * (t - a.t + ENTRA)) / ENTRA, y: TOCA };
      if (t < a.fin) return { z: z1 + ((z2 - z1) * (t - a.t)) / (a.fin - a.t), y: TOCA };
      const k = (t - a.fin) / Math.max(1e-6, hasta - a.fin);
      return { z: z2 + (z3 - z2) * (1 - (1 - k) * (1 - k)), y: TOCA };
    }
    if (!b)
      return {
        z: punta(a, true),
        y: TOCA + (VUELVE - TOCA) * suave(Math.min(1, (t - hasta) / 0.25)),
      };
    const libre = Math.max(1e-6, b.t - ENTRA - hasta);
    const k = Math.min(1, (t - hasta) / libre);
    // Con tiempo de sobra espera arriba; seguido, pasa rozando.
    const alto = Math.min(1, libre / 0.12) * Math.min(1, 4 * k, 4 * (1 - k));
    const dura = Math.min(1, 0.32 / libre);
    const viaje = suave(Math.min(1, Math.max(0, (k - (1 - dura)) / dura)));
    const z0 = punta(a, true);
    return { z: z0 + (punta(b, false) - z0) * viaje, y: TOCA + (VUELVE - TOCA) * suave(alto) };
  }
  if (!b) return { z: cuerda(4), y: VUELVE };
  // Antes de empezar espera arriba y baja a la primera cuerda.
  const falta = suave(Math.min(1, (b.t - ENTRA - t) / 0.2));
  return { z: punta(b, false), y: TOCA + (VUELVE - TOCA) * falta };
}

/**
 * Derecha que rasguea: el antebrazo entra por el lado de las graves, desde la cola, y la muñeca
 * gira un poco con la pasada (`giro`, en radianes).
 */
export function ejesRasguea(giro = 0): Ejes {
  const a = -0.5 + giro;
  const sube = new Vector3(Math.sin(a) * 0.98, -0.2, -Math.cos(a) * 0.98).normalize();
  const palma = new Vector3(0, -1, 0).addScaledVector(sube, sube.y).normalize();
  return { ancho: new Vector3().crossVectors(palma, sube), sube, palma };
}

/** La derecha del ukelele: rasguea con la uña del índice y los demás dedos van recogidos. */
export class ManoRasguea extends ManoModelo {
  constructor(
    grupo: Group,
    private readonly borde: MaterialMano,
  ) {
    super(grupo, ejesRasguea());
  }

  actualizar(pasadas: readonly Pasada[], t: number, marco: MarcoMano, presente: number): void {
    this.presente = pasadas.length > 0 ? presente : 0;
    this.grupo.visible = this.presente > 0.01;
    if (!this.grupo.visible) return;
    const m = medidasDe(marco);
    const x = DONDE / marco.medida;
    const medio = m.cuerda((marco.cuerdas + 1) / 2, x);
    const { z, y } = yemaPasada(pasadas, t, (s) => m.cuerda(s, x));
    // La muñeca acompaña: la mano se corre menos de lo que recorre el dedo y lo demás es giro.
    const corre = z - medio;
    this.ejes = ejesRasguea(-corre * 5);
    const { sube } = this.ejes;
    const centro = new Vector3(x + 0.03, 0.04 + (y - TOCA) * 0.8, medio + corre * 0.6 + 0.062);
    this.poner(centro);
    const arco = new Vector3(0, 1, 0.2);
    this.dedos.forEach((d, i) => {
      if (i === 0) return this.doblar(d, new Vector3(x, y, z), arco);
      // Recogidos en escalera, siguiendo al índice sin llegar a las cuerdas.
      const k = this.nudillo(d);
      const yema = k.addScaledVector(sube, 0.047 - i * 0.006);
      yema.y -= 0.026;
      this.doblar(d, yema, arco);
    });
    // El pulgar, suelto al lado del índice.
    this.doblar(
      this.pulgar,
      new Vector3(x - 0.012, y + 0.012, z + 0.03),
      new Vector3(-0.5, 0.8, 0),
    );
    this.borde.muneca.value.copy(centro).addScaledVector(sube, -0.085).multiplyScalar(marco.medida);
    this.borde.sube.value.copy(sube);
    this.borde.cristal.opacity = this.presente;
    this.grupo.updateMatrixWorld(true);
  }
}
