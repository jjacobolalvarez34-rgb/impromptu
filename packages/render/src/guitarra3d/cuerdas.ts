import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { InstrumentoCuerdas } from '@impromptu/core';
import { ESCALA, TRASTES, cuerdaZ, trasteX } from './geometria';
import type { Anchos } from './geometria';

/** Altura (m) de las cuerdas sobre el diapasón cuando el modelo no trae la suya. */
const ALTURA = 0.004;

/** Por dónde pasa cada cuerda del modelo, de la clavija al puente (`scripts/guitarras3d/cuerdas.py`). */
export type Recorridos = readonly (readonly Vector3[])[];

/** Lee los puntos `Impromptu_cuerda_<n>_<k>` del modelo ya acomodado (vacío si no trae). */
export function leerRecorridos(raiz: Object3D): Recorridos {
  const salida: Vector3[][] = [];
  for (let s = 1; s <= 6; s++) {
    const puntos: Vector3[] = [];
    for (let k = 0; ; k++) {
      const nodo = raiz.getObjectByName(`Impromptu_cuerda_${s}_${k}`);
      if (!nodo) break;
      puntos.push(nodo.getWorldPosition(new Vector3()));
    }
    // El bajo y el ukelele traen cuatro.
    if (puntos.length < 2) break;
    salida.push(puntos);
  }
  return salida.length < 4 ? [] : ordenarRecorridos(salida);
}

/** De la 1.ª a la 6.ª cuerda como en `cuerdaZ` (la aguda en z negativo), venga como venga el modelo. */
export function ordenarRecorridos(r: Vector3[][]): Vector3[][] {
  return [...r].sort((a, b) => a[a.length - 1]!.z - b[b.length - 1]!.z);
}

/**
 * Radio (m) de cada cuerda. De verdad van de 0,13 a 0,6 mm: aquí un poco más gruesas, para que la
 * más fina no desaparezca vista desde la cámara, pero guardando la diferencia entre ellas.
 */
export function radioCuerda(s: number, instrumento: InstrumentoCuerdas): number {
  if (instrumento === 'ukulele') return NAILON[s - 1] ?? NAILON[0]!;
  return instrumento === 'bass' ? 0.0006 + s * 0.00016 : 0.00026 + s * 0.00008;
}

/** Las del ukelele: la 4.ª es aguda, así que es delgada (igual que en `ukelele.py`). */
const NAILON = [0.0006, 0.00072, 0.00086, 0.00064];

/**
 * Punto de la cuerda `s` a la distancia `x` de la cejuela. Sobre el diapasón va donde caen las
 * notas (`cuerdaZ`); después del último traste se acerca a su silleta del puente, y antes de la
 * cejuela, a su clavija. La altura es la del modelo.
 */
export function puntoCuerda(
  s: number,
  x: number,
  cuerdas: number,
  anchos: Anchos,
  recorridos: Recorridos,
): Vector3 {
  const r = recorridos[Math.round(((s - 1) * (recorridos.length - 1)) / (cuerdas - 1))];
  if (!r) return new Vector3(x, ALTURA, cuerdaZ(s, cuerdas, x, anchos));
  const primero = r[0]!;
  const ultimo = r[r.length - 1]!;
  let y = x <= primero.x ? primero.y : ultimo.y;
  for (let k = 1; k < r.length; k++) {
    const a = r[k - 1]!;
    const b = r[k]!;
    if (x >= a.x && x <= b.x) y = a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x || 1);
  }
  const fin = trasteX(TRASTES);
  let z = cuerdaZ(s, cuerdas, x, anchos);
  if (x > fin) z += (ultimo.z - z) * Math.min(1, (x - fin) / (ultimo.x - fin));
  else if (x < 0) z += (primero.z - z) * Math.min(1, x / primero.x);
  return new Vector3(x, y, z);
}

/** Puntos por donde se dibuja la cuerda completa: clavija, cejuela, último traste y puente. */
export function trazoCuerda(
  s: number,
  cuerdas: number,
  anchos: Anchos,
  recorridos: Recorridos,
): Vector3[] {
  const r = recorridos[Math.round(((s - 1) * (recorridos.length - 1)) / (cuerdas - 1))];
  const xs = r ? [r[0]!.x, 0, trasteX(TRASTES), r[r.length - 1]!.x] : [0, trasteX(TRASTES), ESCALA];
  return xs.map((x) => puntoCuerda(s, x, cuerdas, anchos, recorridos));
}

const LADOS = 10;

/** Tubo recto entre puntos (las cuerdas van tensas: solo doblan en la cejuela y el puente). */
export function tuboCuerda(puntos: readonly Vector3[], radio: number): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  puntos.forEach((p, i) => {
    for (let k = 0; k <= LADOS; k++) {
      const a = (k / LADOS) * Math.PI * 2;
      const y = Math.cos(a);
      const z = Math.sin(a);
      pos.push(p.x, p.y + y * radio, p.z + z * radio);
      nor.push(0, y, z);
      if (i > 0 && k > 0) {
        const c = i * (LADOS + 1) + k;
        const b = c - (LADOS + 1);
        idx.push(b - 1, c - 1, b, b, c - 1, c);
      }
    }
  });
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  geo.setIndex(idx);
  return geo;
}
