import { Euler, Vector3 } from 'three';
import { FIJAS_KIT, bombosDe } from '@impromptu/core';
import type { AjustePieza, ConfigBateria, KitBateria } from '@impromptu/core';

/**
 * Dónde va cada pieza de la batería 3D, en metros: x a la derecha del baterista, y arriba, z hacia
 * él (se sienta en +z, mirando a −z). Para diestro, con medidas reales. Hay cuatro kits de fábrica y
 * cada pieza se puede quitar, poner, mover y cambiar de tamaño (Jacobo, 2026-12-25).
 */
export interface Pieza3D {
  id: string;
  tipo: 'tambor' | 'platillo' | 'bombo' | 'pie' | 'cencerro';
  /** Centro del parche o del platillo. */
  centro: Vector3;
  r: number;
  /** Alto del casco (tambores) o fondo (bombo). */
  casco: number;
  /** Inclinación hacia el baterista y hacia los lados (rad). */
  inclina: number;
  lado: number;
  /** Dónde pega la baqueta, como fracción del radio, desde el centro hacia el baterista. */
  golpe: number;
}

const p = (
  id: string,
  tipo: Pieza3D['tipo'],
  [x, y, z]: [number, number, number],
  r: number,
  casco: number,
  inclina: number,
  lado: number,
  golpe: number,
): Pieza3D => ({ id, tipo, centro: new Vector3(x, y, z), r, casco, inclina, lado, golpe });

/** Kit de rock de cinco cuerpos: bombo de 22", caja de 14", toms de 10" y 12", piso de 16". */
const ROCK: readonly Pieza3D[] = [
  // El golpe del bombo se ve sobre el aro, entre la caja y los toms: el parche queda tapado.
  p('bombo', 'bombo', [0.05, 0.3, -0.1], 0.28, 0.42, 0, 0, 0),
  p('hihat-pie', 'pie', [-0.62, 0.06, 0.3], 0.05, 0, 0, 0, 0),
  p('caja', 'tambor', [-0.27, 0.64, 0.24], 0.178, 0.14, 0.08, 0, 0.1),
  p('tom-agudo', 'tambor', [-0.13, 0.86, -0.2], 0.127, 0.19, 0.34, -0.06, 0.1),
  p('tom-medio', 'tambor', [0.23, 0.86, -0.2], 0.152, 0.21, 0.34, 0.06, 0.1),
  p('tom-piso', 'tambor', [0.55, 0.62, 0.2], 0.203, 0.38, 0.06, 0.03, 0.1),
  p('hihat', 'platillo', [-0.66, 0.88, 0.12], 0.178, 0, 0, 0, 0.66),
  p('crash', 'platillo', [-0.5, 1.16, -0.34], 0.216, 0, 0.3, -0.1, 0.7),
  p('ride', 'platillo', [0.72, 0.98, -0.27], 0.266, 0, 0.26, 0.12, 0.5),
];

/** Bebop: bombo de 18", un tom de 12", piso de 14" y platillos grandes, bajos y casi planos. */
const JAZZ: readonly Pieza3D[] = [
  p('bombo', 'bombo', [0.06, 0.25, -0.1], 0.229, 0.36, 0, 0, 0),
  p('hihat-pie', 'pie', [-0.62, 0.06, 0.3], 0.05, 0, 0, 0, 0),
  p('caja', 'tambor', [-0.25, 0.64, 0.24], 0.178, 0.14, 0.05, 0, 0.1),
  p('tom-agudo', 'tambor', [0, 0.79, -0.16], 0.152, 0.2, 0.24, 0, 0.1),
  p('tom-piso', 'tambor', [0.49, 0.62, 0.18], 0.178, 0.36, 0.05, 0.03, 0.1),
  p('hihat', 'platillo', [-0.66, 0.88, 0.12], 0.19, 0, 0, 0, 0.66),
  p('crash', 'platillo', [-0.42, 1.1, -0.36], 0.229, 0, 0.2, -0.08, 0.68),
  p('ride', 'platillo', [0.6, 0.93, -0.26], 0.279, 0, 0.18, 0.08, 0.5),
  p('ride-2', 'platillo', [0.96, 0.9, 0.2], 0.254, 0, 0.1, 0.2, 0.55),
];

/** Metal: dos bombos, tres toms al aire, dos de piso, china y platillos altos. */
const METAL: readonly Pieza3D[] = [
  p('bombo', 'bombo', [0.31, 0.3, -0.14], 0.28, 0.44, 0, 0, 0),
  p('bombo-2', 'bombo', [-0.31, 0.3, -0.14], 0.28, 0.44, 0, 0, 0),
  p('hihat-pie', 'pie', [-0.76, 0.06, 0.3], 0.05, 0, 0, 0, 0),
  p('caja', 'tambor', [-0.02, 0.64, 0.28], 0.178, 0.14, 0.08, 0, 0.1),
  p('tom-agudo', 'tambor', [-0.32, 0.88, -0.2], 0.127, 0.19, 0.36, -0.08, 0.1),
  p('tom-2', 'tambor', [0, 0.88, -0.22], 0.152, 0.2, 0.36, 0, 0.1),
  p('tom-medio', 'tambor', [0.36, 0.88, -0.2], 0.165, 0.22, 0.36, 0.08, 0.1),
  p('tom-piso', 'tambor', [0.66, 0.62, 0.2], 0.203, 0.4, 0.06, 0.03, 0.1),
  p('tom-piso-2', 'tambor', [0.86, 0.6, 0.62], 0.229, 0.42, 0.04, 0.08, 0.1),
  p('hihat', 'platillo', [-0.78, 0.9, 0.12], 0.178, 0, 0, 0, 0.66),
  p('crash', 'platillo', [-0.62, 1.24, -0.36], 0.229, 0, 0.34, -0.12, 0.7),
  p('splash', 'platillo', [-0.16, 1.2, -0.44], 0.127, 0, 0.34, 0, 0.66),
  p('crash-2', 'platillo', [0.3, 1.27, -0.46], 0.241, 0, 0.36, 0.05, 0.7),
  p('ride', 'platillo', [0.86, 1.06, -0.24], 0.279, 0, 0.3, 0.16, 0.5),
  p('china', 'platillo', [1.18, 1.26, 0.22], 0.229, 0, 0.16, 0.36, 0.72),
];

/** Fusión: el kit grande para cosas complejas, con cuatro toms, tres crash, dos rides y cencerro. */
const FUSION: readonly Pieza3D[] = [
  p('bombo', 'bombo', [0.31, 0.29, -0.14], 0.254, 0.42, 0, 0, 0),
  p('bombo-2', 'bombo', [-0.31, 0.29, -0.14], 0.254, 0.42, 0, 0, 0),
  p('hihat-pie', 'pie', [-0.76, 0.06, 0.3], 0.05, 0, 0, 0, 0),
  p('caja', 'tambor', [-0.02, 0.64, 0.28], 0.178, 0.14, 0.06, 0, 0.1),
  p('tom-agudo', 'tambor', [-0.42, 0.88, -0.16], 0.102, 0.16, 0.36, -0.12, 0.1),
  p('tom-2', 'tambor', [-0.17, 0.88, -0.23], 0.127, 0.18, 0.36, -0.04, 0.1),
  p('tom-medio', 'tambor', [0.13, 0.88, -0.23], 0.152, 0.2, 0.36, 0.04, 0.1),
  p('tom-4', 'tambor', [0.47, 0.87, -0.15], 0.165, 0.22, 0.34, 0.12, 0.1),
  p('tom-piso', 'tambor', [0.68, 0.62, 0.24], 0.178, 0.36, 0.06, 0.03, 0.1),
  p('tom-piso-2', 'tambor', [0.86, 0.6, 0.64], 0.203, 0.4, 0.04, 0.08, 0.1),
  p('hihat', 'platillo', [-0.78, 0.9, 0.12], 0.178, 0, 0, 0, 0.66),
  p('crash', 'platillo', [-0.66, 1.2, -0.32], 0.203, 0, 0.32, -0.14, 0.7),
  p('splash', 'platillo', [-0.25, 1.2, -0.46], 0.127, 0, 0.34, -0.03, 0.66),
  p('crash-2', 'platillo', [0.22, 1.26, -0.48], 0.229, 0, 0.36, 0.04, 0.7),
  p('ride', 'platillo', [0.88, 1.02, -0.2], 0.279, 0, 0.26, 0.16, 0.5),
  p('china', 'platillo', [1.2, 1.26, 0.24], 0.229, 0, 0.16, 0.36, 0.72),
  p('ride-2', 'platillo', [-1.16, 1.06, 0.2], 0.241, 0, 0.2, -0.08, 0.6),
  p('cencerro', 'cencerro', [0.62, 1.1, -0.44], 0.06, 0.05, 0.3, 0, 0),
];

const KITS: Readonly<Record<KitBateria, readonly Pieza3D[]>> = {
  rock: ROCK,
  jazz: JAZZ,
  metal: METAL,
  fusion: FUSION,
};

/** Kit de fábrica por defecto. */
export const KIT3D = ROCK;

/** Lugares para poner algo que el kit no trae, en un kit de un solo bombo. */
const SUELTAS: readonly Pieza3D[] = [
  p('tom-2', 'tambor', [0.05, 0.94, -0.42], 0.127, 0.18, 0.42, 0, 0.1),
  p('tom-4', 'tambor', [0.55, 0.84, -0.1], 0.152, 0.2, 0.34, 0.14, 0.1),
  p('tom-piso-2', 'tambor', [0.84, 0.6, 0.62], 0.203, 0.4, 0.04, 0.08, 0.1),
  p('splash', 'platillo', [0.04, 1.2, -0.46], 0.127, 0, 0.34, 0, 0.66),
  p('crash-2', 'platillo', [0.44, 1.28, -0.5], 0.229, 0, 0.36, 0.06, 0.7),
  p('china', 'platillo', [1.1, 1.24, 0.14], 0.229, 0, 0.16, 0.34, 0.72),
  p('ride-2', 'platillo', [-1.06, 1.04, 0.16], 0.241, 0, 0.2, -0.08, 0.6),
  p('cencerro', 'cencerro', [0.32, 1.04, -0.42], 0.06, 0.05, 0.3, 0, 0),
];

/** Donde el lugar general choca con algo del kit: los platillos bajos del jazz, los toms del metal. */
const SUELTAS_DE: Partial<Record<KitBateria, readonly Pieza3D[]>> = {
  jazz: [
    p('tom-medio', 'tambor', [0.31, 0.79, -0.14], 0.152, 0.21, 0.26, 0.05, 0.1),
    p('tom-4', 'tambor', [0.62, 0.78, -0.12], 0.152, 0.2, 0.26, 0.12, 0.1),
  ],
  metal: [p('tom-4', 'tambor', [0.69, 0.85, -0.1], 0.152, 0.2, 0.34, 0.14, 0.1)],
};

/** Las piezas del kit con todos los cambios aplicados. */
export function armarKit(c: ConfigBateria = {}): Pieza3D[] {
  const kit = c.kit ?? 'rock';
  const quitar = new Set((c.quitar ?? []).filter((id) => !FIJAS_KIT.includes(id)));
  const piezas = KITS[kit].filter((x) => !quitar.has(x.id) && x.id !== 'bombo-2');
  const hay = new Set(piezas.map((x) => x.id));
  const dos = bombosDe(c) === 'dos';
  const grande = kit === 'metal' || kit === 'fusion';
  for (const id of c.poner ?? []) {
    if (hay.has(id) || quitar.has(id)) continue;
    const x = [
      ...(SUELTAS_DE[kit] ?? []),
      ...(grande ? FUSION : SUELTAS),
      ...SUELTAS,
      ...ROCK,
    ].find((q) => q.id === id);
    if (x && x.id !== 'bombo-2') piezas.push(x);
  }
  // Con dos bombos la caja va en el medio y el hi-hat más afuera; con uno, al revés.
  const lugares: Record<string, [number, number, number]> = {};
  const bombo = piezas.find((x) => x.id === 'bombo')!;
  if (dos && !grande) {
    const x = bombo.r + 0.03;
    Object.assign(lugares, {
      bombo: [x, bombo.centro.y, -0.14],
      caja: [-0.02, 0.64, 0.28],
      hihat: [-0.78, 0.9, 0.12],
      'hihat-pie': [-0.76, 0.06, 0.3],
      crash: [-0.6, 1.2, -0.36],
      'tom-piso': [0.66, 0.62, 0.22],
      // El ride del jazz ya va entre los toms y el segundo ride: ahí se queda.
      ...(kit === 'rock' ? { ride: [0.84, 1, -0.24] } : {}),
    });
  } else if (!dos && grande) Object.assign(lugares, { bombo: [0.14, bombo.centro.y, -0.12] });
  const armado = piezas.map((x) => {
    const lugar = lugares[x.id];
    return lugar ? { ...x, centro: new Vector3(...lugar) } : x;
  });
  if (dos) {
    const uno = armado.find((x) => x.id === 'bombo')!;
    const centro = uno.centro.clone().setX(-uno.centro.x);
    armado.push({ ...uno, id: 'bombo-2', centro });
  }
  return armado.map((x) => ajustar(x, c.ajustes?.[x.id === 'hihat-pie' ? 'hihat' : x.id]));
}

function ajustar(x: Pieza3D, a: AjustePieza | undefined): Pieza3D {
  if (!a) return x;
  const talla = Math.max(0.6, Math.min(1.5, a.talla ?? 1));
  const centro = x.centro.clone();
  centro.x += a.x ?? 0;
  centro.z += a.z ?? 0;
  if (x.tipo === 'pie') return { ...x, centro };
  // El bombo se apoya en el piso: solo sube si crece.
  if (x.tipo === 'bombo') centro.y *= talla;
  else centro.y = Math.max(0.3, centro.y + (a.y ?? 0));
  return {
    ...x,
    centro,
    r: x.r * talla,
    casco: x.casco * (x.tipo === 'tambor' ? Math.sqrt(talla) : 1),
    inclina: x.tipo === 'bombo' ? 0 : x.inclina + (a.inclina ?? 0),
  };
}

export function giro(x: Pieza3D): Euler {
  return new Euler(x.inclina, 0, -x.lado);
}

/** Hacia arriba desde el parche. */
export function normal(x: Pieza3D): Vector3 {
  return new Vector3(0, 1, 0).applyEuler(giro(x));
}

/** El punto exacto donde pega la baqueta (y donde cae el golpe). */
export function puntoGolpe(x: Pieza3D): Vector3 {
  if (x.tipo === 'bombo') return new Vector3(x.centro.x, x.centro.y + x.r + 0.035, x.centro.z);
  return new Vector3(0, x.tipo === 'platillo' ? 0.004 : 0.003, x.golpe * x.r)
    .applyEuler(giro(x))
    .add(x.centro);
}

/** La campana de un platillo: arriba, en el centro. */
export function puntoCampana(x: Pieza3D): Vector3 {
  return new Vector3(0, x.r * 0.17 + 0.004, x.r * 0.08).applyEuler(giro(x)).add(x.centro);
}
