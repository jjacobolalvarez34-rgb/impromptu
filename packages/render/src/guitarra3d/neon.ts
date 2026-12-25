import { BackSide, Box3, Color, Matrix4, Mesh, ShaderMaterial, Vector3 } from 'three';
import type { Object3D } from 'three';

/**
 * Borde de neón del cuerpo (como Whammy): detrás de cada pieza ancha del cuerpo va una copia
 * inflada 2 mm de la que solo se ven las caras traseras, así que asoma como una línea alrededor de
 * la silueta. El bloom la convierte en un contorno de luz. Va de cian (lado del mástil) a magenta (cola del cuerpo) y no
 * prende en el mástil ni en el clavijero.
 */
export interface Neon {
  /** 0 apagado, 1 normal. */
  fuerza: { value: number };
}

const VERTICE = /* glsl */ `
uniform mat4 uAGuitarra;
uniform float uGrosor;
varying float vX;
varying float vY;
varying float vZ;
void main() {
  vec4 mundo = modelMatrix * vec4(position, 1.0);
  vec4 g = uAGuitarra * vec4(position, 1.0);
  vX = g.x;
  vY = g.y;
  vZ = g.z;
  // Casco invertido: la cara trasera, inflada a lo largo de la normal, asoma solo en la silueta.
  mundo.xyz += normalize(mat3(modelMatrix) * normal) * uGrosor;
  gl_Position = projectionMatrix * viewMatrix * mundo;
}`;

const FRAGMENTO = /* glsl */ `
uniform float uFuerza;
uniform vec3 uCian;
uniform vec3 uMagenta;
varying float vX;
varying float vY;
varying float vZ;
void main() {
  // Del último traste hacia la cola, y los cuernos (más anchos que el mástil) desde antes.
  float zona = max(smoothstep(0.44, 0.54, vX), smoothstep(0.24, 0.32, vX) * smoothstep(0.036, 0.046, abs(vZ)));
  // Solo del cuerpo hacia abajo de la tapa: cuerdas, trastes y pastillas quedan encima (en la
  // Negra todo es una sola malla).
  float cuerpo = zona * smoothstep(0.0015, -0.0015, vY) * uFuerza;
  if (cuerpo < 0.01) discard;
  vec3 color = mix(uCian, uMagenta, smoothstep(0.55, 0.95, vX));
  gl_FragColor = vec4(color * 1.8 * cuerpo, 1.0);
}`;

/**
 * Pone la capa de neón sobre las piezas del cuerpo de `raiz` (ya acomodada a la escena: x a lo
 * largo del mástil, cejuela en 0). `guitarra` es el grupo que la contiene, para medir x aunque
 * la guitarra flote.
 */
export function ponerNeon(raiz: Object3D, guitarra: Object3D, neon: Neon): void {
  raiz.updateMatrixWorld(true);
  const raizInv = raiz.parent ? raiz.parent.matrixWorld.clone().invert() : new Matrix4();
  const mallas: Mesh[] = [];
  raiz.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh || !m.visible || m.userData.neon || m.userData.sinNeon) return;
    const caja = new Box3().setFromObject(m).applyMatrix4(raizInv);
    const tam = caja.getSize(new Vector3());
    // Solo lo ancho como el cuerpo: cuerdas, trastes y clavijas no.
    if (tam.z > 0.12 && caja.max.x > 0.6) mallas.push(m);
  });
  const cian = new Color(0x2ee6ff);
  const magenta = new Color(0xff4fd8);
  const inversa = new Matrix4();
  for (const m of mallas) {
    const aGuitarra = { value: new Matrix4() };
    const material = new ShaderMaterial({
      uniforms: {
        uAGuitarra: aGuitarra,
        uFuerza: neon.fuerza,
        uCian: { value: cian },
        uMagenta: { value: magenta },
        uGrosor: { value: 0.002 },
      },
      vertexShader: VERTICE,
      fragmentShader: FRAGMENTO,
      side: BackSide,
    });
    const capa = new Mesh(m.geometry, material);
    capa.userData.neon = true;
    capa.frustumCulled = false;
    capa.onBeforeRender = () => {
      inversa.copy(guitarra.matrixWorld).invert();
      aGuitarra.value.multiplyMatrices(inversa, capa.matrixWorld);
    };
    m.add(capa);
  }
}
