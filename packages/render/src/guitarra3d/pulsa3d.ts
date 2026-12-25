import { Vector3 } from 'three';
import type { Group } from 'three';
import { ManoModelo } from '../mano/modelo';
import type { Ejes, MaterialMano } from '../mano/modelo';
import type { MarcoMano, Medidas } from './mano3d';
import { medidasDe } from './mano3d';
import { suave } from './tecnicas3d';

/** Una cuerda pulsada por la derecha del bajo: 0 el índice, 1 el medio. */
export interface Pulso {
  t: number;
  cuerda: number;
  dedo: 0 | 1;
}

/** Notas que suenan sin la derecha: las liga la izquierda. */
const LIGADAS = /^(hammer|pull|tap|slide)/;
/** Notas a la vez (s). */
const JUNTAS = 0.02;
/** Hasta cuánto después sigue siendo el mismo gesto pasar a la cuerda de al lado (s). */
const ARRASTRE = 0.6;

/**
 * Índice y medio se turnan, como en el bajo de verdad. Al bajar a la cuerda grave de al lado repite
 * el mismo dedo, que ya quedó apoyado en ella.
 */
export function planearPulsos(
  notas: readonly { start: number; cuerda: number; tecnica?: string }[],
): Pulso[] {
  const salida: Pulso[] = [];
  const orden = notas
    .filter((n) => !LIGADAS.test(n.tecnica ?? ''))
    .sort((a, b) => a.start - b.start || a.cuerda - b.cuerda);
  for (const n of orden) {
    const a = salida[salida.length - 1];
    const junta = a !== undefined && n.start - a.t < JUNTAS;
    const arrastra =
      a !== undefined && !junta && n.cuerda === a.cuerda + 1 && n.start - a.t < ARRASTRE;
    const dedo = !a ? 0 : arrastra ? a.dedo : a.dedo === 0 ? 1 : 0;
    salida.push({ t: n.start, cuerda: n.cuerda, dedo });
  }
  return salida;
}

/** Lo que el dedo tarda en bajar a la cuerda, en cruzarla y en volver a su lugar (s). */
const BAJA = 0.1;
const CRUZA = 0.065;
const VUELVE = 0.17;
/** Lo que la mano se adelanta al cambiar de cuerda (s). */
const VIAJE = 0.28;
/** Entre las dos pastillas, donde se pulsa (m, en la escena). */
const DONDE = 0.562;
/** Altura del dedo al tocar la cuerda y al esperar (m). */
const TOCA = 0.0085;
const ESPERA = 0.0165;

/** Derecha del bajo: el antebrazo viene de la cola, por el lado de las graves; la palma, abajo. */
export function ejesPulsa(): Ejes {
  const sube = new Vector3(-0.34, -0.12, -0.93).normalize();
  const palma = new Vector3(0, -1, 0).addScaledVector(sube, sube.y).normalize();
  return { ancho: new Vector3().crossVectors(palma, sube), sube, palma };
}

/** En qué cuerda está la mano en `t` (con decimales mientras viaja). */
export function cuerdaPulsa(pulsos: readonly Pulso[], t: number): number {
  let i = 0;
  while (i < pulsos.length && pulsos[i]!.t <= t) i++;
  const a = pulsos[Math.max(0, i - 1)];
  const b = pulsos[i];
  if (!a) return 3;
  if (!b || a === b) return a.cuerda;
  const dura = Math.min(VIAJE, (b.t - a.t) * 0.8);
  const k = suave(Math.min(1, Math.max(0, (t - (b.t - 0.02 - dura)) / dura)));
  return a.cuerda + (b.cuerda - a.cuerda) * k;
}

/**
 * La derecha del bajo: el pulgar descansa en la cuerda más grave y el índice y el medio pulsan
 * tirando hacia ella, hasta apoyarse en la de al lado.
 */
export class ManoPulsa extends ManoModelo {
  constructor(
    grupo: Group,
    private readonly borde: MaterialMano,
  ) {
    super(grupo, ejesPulsa());
  }

  actualizar(pulsos: readonly Pulso[], t: number, marco: MarcoMano, presente: number): void {
    this.presente = pulsos.length > 0 ? presente : 0;
    this.grupo.visible = this.presente > 0.01;
    if (!this.grupo.visible) return;
    const m = medidasDe(marco);
    const x = DONDE / marco.medida;
    const c = cuerdaPulsa(pulsos, t);
    // La mano acompaña a las cuerdas, pero menos que los dedos: el pulgar está apoyado.
    const z = m.cuerda(2.5 + (c - 2.5) * 0.6, x);
    const centro = new Vector3(x + 0.018, 0.047, z + 0.061);
    this.poner(centro);
    const arco = new Vector3(0, 1, 0.25);
    this.dedos.forEach((d, i) => {
      const yema = i < 2 ? this.yema(pulsos, i as 0 | 1, t, c, x, m) : this.recogido(i, x, z);
      this.doblar(d, yema, arco);
    });
    this.doblar(
      this.pulgar,
      new Vector3(x - 0.034, 0.0115, m.cuerda(marco.cuerdas, x) + 0.004),
      new Vector3(-0.5, 0.8, 0),
    );
    const { sube } = this.ejes;
    this.borde.muneca.value
      .copy(centro)
      .addScaledVector(sube, -0.085)
      .multiplyScalar(marco.medida);
    this.borde.sube.value.copy(sube);
    this.borde.cristal.opacity = this.presente;
    this.grupo.updateMatrixWorld(true);
  }

  /** Anular y meñique: recogidos y quietos, sin tocar nada. */
  private recogido(dedo: number, x: number, z: number): Vector3 {
    return new Vector3(x + 0.0115 * dedo - 0.0055, 0.0165 + 0.002 * dedo, z + 0.003 + 0.003 * dedo);
  }

  private yema(
    pulsos: readonly Pulso[],
    dedo: 0 | 1,
    t: number,
    c: number,
    x: number,
    m: Medidas,
  ): Vector3 {
    let a: Pulso | undefined;
    let b: Pulso | undefined;
    for (const p of pulsos) {
      if (p.dedo !== dedo) continue;
      if (p.t <= t) a = p;
      else {
        b = p;
        break;
      }
    }
    const px = x + (dedo === 0 ? -0.0085 : 0.0095);
    const punto = new Vector3(px, ESPERA, m.cuerda(c, px) - 0.003);
    if (a) {
      const u = (t - a.t) / CRUZA;
      const s = m.cuerda(a.cuerda, px);
      const fin = new Vector3(px, TOCA + 0.001, s + 0.011);
      if (u < 1) {
        punto.set(px, TOCA, s - 0.003).lerp(fin, suave(u));
        punto.y -= 0.0015 * Math.sin(Math.PI * u);
      } else {
        const k = Math.min(1, (t - a.t - CRUZA) / VUELVE);
        const sube = Math.sin(Math.PI * k) * 0.005;
        punto.lerpVectors(fin, punto.clone(), suave(k));
        punto.y += sube;
      }
    }
    if (b) {
      const dura = Math.min(BAJA, a ? Math.max(0.02, (b.t - a.t - CRUZA) * 0.8) : BAJA);
      const k = suave(Math.min(1, Math.max(0, (t - (b.t - dura)) / dura)));
      if (k > 0) punto.lerp(new Vector3(px, TOCA, m.cuerda(b.cuerda, px) - 0.003), k);
    }
    return punto;
  }
}
