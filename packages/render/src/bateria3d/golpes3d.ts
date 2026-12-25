import { Vector3 } from 'three';

/**
 * Cómo se mueve la batería 3D. Todo sale solo del tiempo de la pieza (el último golpe y el que
 * sigue), sin guardar nada entre cuadros: rebobinar, saltar o exportar da siempre lo mismo.
 */
export interface Golpe3D {
  t: number;
  pieza: string;
  /** 0 a 1. */
  fuerza: number;
  abierto?: boolean;
}

/** Largo de la baqueta del agarre a la punta (m) y cuánto baja la punta al golpear (rad). */
export const LARGO_BAQUETA = 0.35;
const INCLINA = 0.2;
/** Con más de esto entre dos golpes, la mano espera en el aire. */
const ESPERA = 1.2;

/** Índice del último golpe en `t` o antes (-1 si no hay). */
export function ultimo(golpes: readonly Golpe3D[], t: number): number {
  let lo = 0;
  let hi = golpes.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (golpes[m]!.t <= t) lo = m + 1;
    else hi = m;
  }
  return lo - 1;
}

/** Destello de un parche: 1 al golpe y se apaga en `dura` segundos. */
export function destello(golpes: readonly Golpe3D[], t: number, dura = 0.32): number {
  const g = golpes[ultimo(golpes, t)];
  if (!g) return 0;
  const k = Math.max(0, 1 - (t - g.t) / dura);
  return k * k * (0.45 + 0.55 * g.fuerza);
}

/** Inclinación (rad) de un platillo golpeado: se va hacia atrás y se mece cada vez menos. */
export function mecer(golpes: readonly Golpe3D[], t: number, tope: number): number {
  const i = ultimo(golpes, t);
  let suma = 0;
  // Los últimos golpes se suman: en corcheas el platillo no vuelve a quedar quieto de repente.
  for (let k = i; k >= 0 && k > i - 4; k--) {
    const dt = t - golpes[k]!.t;
    if (dt > 3) break;
    suma += (0.3 + 0.7 * golpes[k]!.fuerza) * Math.exp(-1.9 * dt) * Math.sin(10.5 * dt + 0.35);
  }
  return tope * Math.max(-1.4, Math.min(1.4, suma));
}

/** Hi-hat: separación de los platillos, de 0 (cerrado) a 1; abre con el golpe abierto. */
export function apertura(golpes: readonly Golpe3D[], t: number): number {
  const i = ultimo(golpes, t);
  const a = golpes[i];
  const b = golpes[i + 1];
  const antes = b?.abierto ? Math.max(0, 1 - (b.t - t) / 0.08) : 0;
  if (!a?.abierto) return antes;
  const cierra = b && !b.abierto ? Math.min(1, Math.max(0, (b.t - t) / 0.06)) : 1;
  return Math.max(antes, Math.min(cierra, Math.max(0, 1 - Math.max(0, t - a.t - 0.5) / 0.4)));
}

/** Maza del bombo: 0 tocando el parche, 1 en reposo. */
export function maza(golpes: readonly Golpe3D[], t: number): number {
  const i = ultimo(golpes, t);
  const a = golpes[i];
  const b = golpes[i + 1];
  const vuelve = a ? (t - a.t) / 0.16 : 1;
  const va = b ? (b.t - t) / 0.11 : 1;
  const k = Math.max(0, Math.min(1, vuelve, va));
  return Math.sin((k * Math.PI) / 2);
}

/** Bombos más seguidos que esto (s) ya no son de un solo pie. */
const DOS_PIES = 0.2;

/**
 * Qué golpes de bombo hace el pie izquierdo (con doble pedal o dos bombos): los rápidos se alternan
 * derecho, izquierdo, derecho; después de una pausa vuelve a empezar el derecho.
 */
export function pies(tiempos: readonly number[], dos: boolean): boolean[] {
  let izquierdo = false;
  return tiempos.map((t, i) => {
    izquierdo = dos && i > 0 && t - tiempos[i - 1]! < DOS_PIES ? !izquierdo : false;
    return izquierdo;
  });
}

export interface LugarGolpe {
  /** Donde pega la punta. */
  punto: Vector3;
  /** Hacia el baterista, en horizontal y unitario. */
  haciaMi: Vector3;
}

export interface PoseBaqueta {
  punta: Vector3;
  /** Donde la agarra la mano. */
  mano: Vector3;
}

/** Dirección horizontal de un parche a la mano que lo toca. */
export function haciaLaMano(punto: Vector3, hombro: Vector3): Vector3 {
  return new Vector3(hombro.x - punto.x, 0, hombro.z - punto.z).normalize();
}

/**
 * La baqueta de una mano en `t`: pega justo en cada golpe, rebota, cambia de pieza por el aire y
 * levanta más cuanto más tiempo tiene. `reposo` es donde espera si no hay nada que tocar.
 */
export function moverBaqueta(
  golpes: readonly Golpe3D[],
  t: number,
  lugar: (pieza: string, golpe?: Golpe3D) => LugarGolpe,
  reposo: LugarGolpe,
): PoseBaqueta {
  const i = ultimo(golpes, t);
  const a = golpes[i];
  const b = golpes[i + 1];
  const ta = a?.t ?? (b ? Math.min(t, b.t) - ESPERA : t - ESPERA);
  const tb = b?.t ?? Math.max(t, ta) + ESPERA;
  const de = a ? lugar(a.pieza, a) : reposo;
  const a_ = b ? lugar(b.pieza, b) : reposo;
  const pausa = tb - ta;
  let k: number;
  if (pausa <= ESPERA) k = (t - ta) / Math.max(1e-4, pausa);
  else if (t - ta < ESPERA / 2) k = (t - ta) / ESPERA;
  else if (tb - t < ESPERA / 2) k = 1 - (tb - t) / ESPERA;
  else k = 0.5;
  const s = suaviza(Math.min(1, k / 0.8));
  const alza =
    Math.min(1.05, 0.22 + 0.95 * Math.min(pausa, ESPERA)) * (0.75 + 0.25 * (b?.fuerza ?? 0.5));
  const alto = Math.pow(Math.sin(Math.PI * Math.pow(k, 0.8)), 0.9);
  const punto = de.punto.clone().lerp(a_.punto, s);
  // Entre dos piezas pasa por encima, no en línea recta por dentro de los tambores.
  punto.y += Math.sin(Math.PI * s) * 0.25 * de.punto.distanceTo(a_.punto);
  const mia = de.haciaMi.clone().lerp(a_.haciaMi, s).normalize();
  const mano = punto
    .clone()
    .addScaledVector(mia, LARGO_BAQUETA * Math.cos(INCLINA))
    .add(new Vector3(0, LARGO_BAQUETA * Math.sin(INCLINA) + 0.05 * alto, 0));
  const e = -INCLINA + alza * (Number.isFinite(alto) ? alto : 0);
  const punta = mano
    .clone()
    .addScaledVector(mia, -LARGO_BAQUETA * Math.cos(e))
    .add(new Vector3(0, LARGO_BAQUETA * Math.sin(e), 0));
  return { punta, mano };
}

function suaviza(k: number): number {
  return k * k * (3 - 2 * k);
}
