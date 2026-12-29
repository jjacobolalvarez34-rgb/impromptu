import type { BufferGeometry } from 'three';
import { BufferAttribute, LatheGeometry, Vector2 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Los golpes que caen en la batería 3D: cada uno es una miniatura de su pieza (metros). El color de
 * la pieza multiplica el de cada vértice: claro en los filos, oscuro en el parche. Así se lee la
 * forma sin tener que encenderla entera.
 */

/** Torno con un tono por punto del perfil: [radio, altura, tono]. */
function torno(perfil: readonly (readonly [number, number, number])[]): BufferGeometry {
  const lados = 40;
  const g = new LatheGeometry(
    perfil.map(([r, y]) => new Vector2(r, y)),
    lados,
  );
  const tonos = new Float32Array((lados + 1) * perfil.length * 3);
  for (let i = 0; i <= lados; i++)
    perfil.forEach(([, , tono], j) =>
      tonos.fill(tono, (i * perfil.length + j) * 3, (i * perfil.length + j + 1) * 3),
    );
  g.setAttribute('color', new BufferAttribute(tonos, 3));
  return g;
}

/** Tambor chato: aro brillante, parche hundido y casco. */
export const fichaTambor = (): BufferGeometry =>
  torno([
    [0.0001, -0.012, 0.3],
    [0.041, -0.012, 0.3],
    [0.043, -0.01, 0.5],
    [0.043, 0.001, 0.5],
    [0.047, 0.001, 1],
    [0.047, 0.006, 1],
    [0.041, 0.006, 1],
    [0.04, 0.002, 0.3],
    [0.036, 0.002, 0.24],
    [0.013, 0.002, 0.24],
    [0.011, 0.0022, 0.6],
    [0.0001, 0.0022, 0.6],
  ]);

const plato = (): BufferGeometry =>
  torno([
    [0.0565, -0.003, 1],
    [0.057, -0.0022, 1],
    [0.053, -0.001, 1],
    [0.05, -0.0004, 0.5],
    [0.034, 0.002, 0.42],
    [0.017, 0.004, 0.42],
    [0.0135, 0.0085, 0.8],
    [0.007, 0.0115, 1],
    [0.0001, 0.012, 1],
  ]);

/** Platillo: disco fino con su campana. */
export const fichaPlatillo = plato;

/** Hi-hat: dos platillos enfrentados; abierto, con aire entre los dos y la varilla a la vista. */
export function fichaHihat(abierto: boolean): BufferGeometry {
  const hueco = abierto ? 0.0125 : 0.002;
  const partes = [
    plato().scale(0.86, 0.86, 0.86).translate(0, hueco, 0),
    plato().rotateX(Math.PI).scale(0.86, 0.86, 0.86).translate(0, -hueco, 0),
  ];
  if (abierto)
    partes.push(
      torno([
        [0.0025, -hueco, 1],
        [0.0025, hueco, 1],
      ]),
    );
  return mergeGeometries(partes);
}

/** Bombo: barra fina con el canto de arriba encendido. */
export function fichaBombo(): BufferGeometry {
  const g = new RoundedBoxGeometry(0.4, 0.014, 0.034, 2, 0.005);
  const pos = g.getAttribute('position');
  const tonos = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const arriba = pos.getY(i) > 0.004;
    const punta = Math.abs(pos.getX(i)) > 0.17;
    tonos.fill(arriba || punta ? 1 : 0.35, i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new BufferAttribute(tonos, 3));
  return g;
}
