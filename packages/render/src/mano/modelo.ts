import {
  AnimationMixer,
  Color,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three';
import type { Bone, ColorRepresentation, Group, Mesh, Object3D, SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Segundo de la animación del modelo en que los dedos están en garra. */
const POSE_GARRA = 1.2;
/** Color del cristal si no se elige otro. */
export const CRISTAL = '#bfefff';

/** El modelo de la mano (una derecha), con los dedos en garra, listo para medirlo. */
export async function cargarMano(base: string): Promise<Object3D> {
  const gltf = await new GLTFLoader().loadAsync(`${base}mano/scene.gltf`);
  const clip = gltf.animations[0];
  if (clip) {
    const mixer = new AnimationMixer(gltf.scene);
    mixer.clipAction(clip).play();
    mixer.setTime(POSE_GARRA);
  }
  return gltf.scene;
}

/** Largo del dedo medio (m), del nudillo a la punta: una mano adulta. */
const LARGO_MEDIO = 0.092;

/** Un dedo del modelo: sus tres falanges y cómo estaban en la pose de medida (en el espacio de la mano). */
export interface DedoModelo {
  huesos: [Bone, Bone, Bone];
  base: Vector3;
  largos: [number, number, number];
  dir: [Vector3, Vector3, Vector3];
  giro: [Quaternion, Quaternion, Quaternion];
  bisagra: Vector3;
  /** Giro del hueso del que cuelga la primera falange. */
  padre: Quaternion;
}

/** Hacia dónde miran la muñeca y la palma: del índice al meñique, de la muñeca a los nudillos y la palma. */
export interface Ejes {
  ancho: Vector3;
  sube: Vector3;
  palma: Vector3;
}

/**
 * Una mano que se puede poner donde haga falta y cuyos dedos se doblan hasta un punto. La usan la
 * guitarra y el piano. El modelo es una derecha: si los ejes que se le dan son los de una
 * izquierda, queda reflejada.
 */
export class ManoModelo {
  protected readonly dedos: DedoModelo[];
  protected readonly pulgar: DedoModelo;
  protected readonly aMundo = new Matrix4();
  protected readonly aMano = new Matrix4();
  protected readonly nudillos = new Vector3();
  private readonly local: Matrix4;
  private readonly escala: number;
  /** Cuánto está la mano en escena (la derecha entra y sale con el tapping), de 0 a 1. */
  presente = 1;

  constructor(
    readonly grupo: Group,
    protected ejes: Ejes,
    /** Largo del dedo medio (m) y cuánto más grande que en el modelo va el pulgar. */
    { medio = LARGO_MEDIO, pulgar = 1 }: { medio?: number; pulgar?: number } = {},
  ) {
    if (pulgar !== 1) hueso(grupo, 'thumb_01R_0').scale.multiplyScalar(pulgar);
    grupo.matrixAutoUpdate = false;
    grupo.matrix.identity();
    grupo.updateMatrixWorld(true);
    this.dedos = ['index', 'middle', 'ring', 'pinky'].map((n) => medirDedo(grupo, n));
    this.pulgar = medirDedo(grupo, 'thumb');
    const [i, m, a, me] = this.dedos as [DedoModelo, DedoModelo, DedoModelo, DedoModelo];
    for (const d of this.dedos) this.nudillos.addScaledVector(d.base, 0.25);
    const muneca = hueso(grupo, 'handR_').getWorldPosition(new Vector3());
    const ancho = me.base.clone().sub(i.base).normalize();
    const arriba = this.nudillos.clone().sub(muneca);
    arriba.addScaledVector(ancho, -arriba.dot(ancho)).normalize();
    const palma = new Vector3().crossVectors(ancho, arriba);
    // La palma está del lado hacia donde sale la primera falange. Las otras no sirven: con el puño
    // cerrado ya vienen de vuelta, y midiéndolas la mano quedaba volteada respecto a sus dedos.
    const cierra = new Vector3();
    for (const d of [i, m, a]) cierra.add(d.dir[0]);
    if (palma.dot(cierra) < 0) palma.negate();
    this.escala = medio / (m.largos[0] + m.largos[1] + m.largos[2]);
    this.local = new Matrix4().makeBasis(ancho, arriba, palma).transpose();
  }

  /** Hasta dónde llega un dedo estirado, desde su nudillo (m). */
  protected alcance(d: DedoModelo): number {
    return largo(d) * this.escala;
  }

  /** Dónde está en el mundo el nudillo de un dedo. */
  protected nudillo(d: DedoModelo): Vector3 {
    return d.base.clone().applyMatrix4(this.aMundo);
  }

  /** Lleva el centro de los nudillos a un punto, con los ejes de `ejes`. */
  protected poner(centro: Vector3): void {
    const { ancho, sube, palma } = this.ejes;
    const m = this.aMundo
      .makeBasis(ancho, sube, palma)
      .multiply(this.local)
      .scale(new Vector3(this.escala, this.escala, this.escala));
    const k = this.nudillos.clone().applyMatrix4(m);
    m.setPosition(centro.x - k.x, centro.y - k.y, centro.z - k.z);
    this.aMano.copy(m).invert();
    this.grupo.matrix.copy(m);
  }

  /**
   * Dobla un dedo hasta un punto del mundo. La punta se flexiona 0,6 veces lo que la del medio, como
   * en un dedo real, así que queda un solo ángulo por buscar: el que da la distancia pedida.
   */
  protected doblar(d: DedoModelo, punto: Vector3, arcoMundo: Vector3): void {
    const hacia = punto.clone().applyMatrix4(this.aMano).sub(d.base);
    const total = largo(d);
    const dist = Math.min(total * 0.995, Math.max(total * 0.3, hacia.length()));
    const e = hacia.normalize();
    const u = arcoMundo.clone().transformDirection(this.aMano);
    u.addScaledVector(e, -u.dot(e)).normalize();
    const f = flexion(d.largos, dist);
    const bisagra = new Vector3().crossVectors(
      e.clone().multiplyScalar(Math.cos(f[0])).addScaledVector(u, Math.sin(f[0])),
      e.clone().multiplyScalar(Math.cos(f[1])).addScaledVector(u, Math.sin(f[1])),
    );
    if (bisagra.lengthSq() < 1e-10) bisagra.crossVectors(u, e);
    bisagra.normalize();
    let padre = d.padre;
    d.huesos.forEach((h, k) => {
      const dir = e.clone().multiplyScalar(Math.cos(f[k]!)).addScaledVector(u, Math.sin(f[k]!));
      const giro = llevar(d.dir[k]!, d.bisagra, dir, bisagra).multiply(d.giro[k]!);
      h.quaternion.copy(padre).invert().multiply(giro);
      padre = giro;
    });
  }
}

/** Ángulos (sobre la línea nudillo-yema) de las tres falanges para que la yema quede a `dist`. */
export function flexion(
  largos: readonly [number, number, number],
  dist: number,
): [number, number, number] {
  const punta = (w: number): [number, number] => {
    const [a, b, c] = largos;
    return [a + b * Math.cos(w) + c * Math.cos(1.6 * w), -b * Math.sin(w) - c * Math.sin(1.6 * w)];
  };
  let lo = 0;
  let hi = 1.95;
  for (let i = 0; i < 26; i++) {
    const m = (lo + hi) / 2;
    if (Math.hypot(...punta(m)) > dist) lo = m;
    else hi = m;
  }
  const w = (lo + hi) / 2;
  const [x, y] = punta(w);
  const alza = -Math.atan2(y, x);
  return [alza, alza - w, alza - 1.6 * w];
}

function largo(d: DedoModelo): number {
  return d.largos[0] + d.largos[1] + d.largos[2];
}

function hueso(raiz: Object3D, nombre: string): Object3D {
  let r: Object3D | null = null;
  raiz.traverse((o) => {
    if (!r && o.name.startsWith(nombre)) r = o;
  });
  if (!r) throw new Error(`La mano no trae el hueso ${nombre}`);
  return r;
}

/** Lee un dedo del modelo, con los dedos en garra para saber hacia dónde dobla. */
function medirDedo(raiz: Object3D, nombre: string): DedoModelo {
  const huesos = [1, 2, 3].map((k) => hueso(raiz, `${nombre}_0${k}R_0`) as Bone) as [
    Bone,
    Bone,
    Bone,
  ];
  const punta = hueso(huesos[2], `${nombre}_03R_end`);
  const p = [...huesos, punta].map((h) => h.getWorldPosition(new Vector3()));
  const tramos = [0, 1, 2].map((k) => p[k + 1]!.clone().sub(p[k]!)) as [Vector3, Vector3, Vector3];
  const largos = tramos.map((v) => v.length()) as [number, number, number];
  const dir = tramos.map((v) => v.clone().normalize()) as [Vector3, Vector3, Vector3];
  return {
    huesos,
    base: p[0]!,
    largos,
    dir,
    giro: huesos.map((h) => h.getWorldQuaternion(new Quaternion())) as [
      Quaternion,
      Quaternion,
      Quaternion,
    ],
    bisagra: new Vector3().crossVectors(dir[0], dir[1]).normalize(),
    padre: huesos[0].parent!.getWorldQuaternion(new Quaternion()),
  };
}

/** Giro que lleva una dirección (y su bisagra) a otra, sin torcer el dedo sobre sí mismo. */
function llevar(de: Vector3, ejeDe: Vector3, a: Vector3, ejeA: Vector3): Quaternion {
  const marco = (d: Vector3, eje: Vector3) => {
    const e = eje.clone().addScaledVector(d, -eje.dot(d)).normalize();
    return new Matrix4().makeBasis(d, e, new Vector3().crossVectors(d, e));
  };
  const m = marco(a, ejeA).multiply(marco(de, ejeDe).transpose());
  return new Quaternion().setFromRotationMatrix(m);
}

/** Uniformes del cristal de la mano: dónde se desvanece el antebrazo. */
export interface MaterialMano {
  cristal: MeshStandardMaterial;
  fondo: MeshBasicMaterial;
  muneca: { value: Vector3 };
  sube: { value: Vector3 };
}

/**
 * Mano de cristal: casi transparente por el centro y con el contorno encendido, para que cada dedo
 * se distinga sin tapar los números. El antebrazo se desvanece.
 */
export function materialMano(
  color: ColorRepresentation,
  /** Qué tan lleno se ve el centro y qué tan claro; sobre teclas blancas hace falta más cuerpo. */
  { cuerpo = 0.17, sombra = 0.42 }: { cuerpo?: number; sombra?: number } = {},
): MaterialMano {
  const muneca = { value: new Vector3() };
  const sube = { value: new Vector3(0, 1, 0) };
  const cristal = new MeshStandardMaterial({
    color,
    emissive: new Color(color),
    emissiveIntensity: 0.5,
    roughness: 0.45,
    transparent: true,
    opacity: 1,
    depthWrite: false,
  });
  cristal.onBeforeCompile = (s) => {
    s.uniforms.uMuneca = muneca;
    s.uniforms.uSube = sube;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMano;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvMano = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vMano;\nuniform vec3 uMuneca;\nuniform vec3 uSube;',
      )
      .replace(
        '#include <opaque_fragment>',
        `float canto = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
         float contorno = smoothstep(0.3, 0.92, canto);
         float brazo = smoothstep(0.005, 0.07, dot(vMano - uMuneca, uSube));
         diffuseColor.a = opacity * brazo * (${cuerpo.toFixed(3)} + ${(0.95 - cuerpo).toFixed(3)} * contorno);
         outgoingLight *= ${sombra.toFixed(3)} + ${(1.52 - sombra).toFixed(3)} * contorno;
         #include <opaque_fragment>`,
      );
  };
  cristal.customProgramCacheKey = () => `mano-${cuerpo}-${sombra}`;
  // Primero solo la profundidad: así no se ven los dedos de atrás a través de los de adelante.
  const fondo = new MeshBasicMaterial({ colorWrite: false, transparent: true });
  return { cristal, fondo, muneca, sube };
}

/** Viste la malla con el cristal: una copia para la profundidad y encima la que se ve. */
export function vestirMano(raiz: Object3D, material: MaterialMano): void {
  const mallas: SkinnedMesh[] = [];
  raiz.traverse((o) => {
    if ((o as Mesh).isMesh) mallas.push(o as SkinnedMesh);
  });
  for (const m of mallas) {
    const fondo = m.clone();
    if (m.isSkinnedMesh) fondo.bind(m.skeleton, m.bindMatrix);
    fondo.material = material.fondo;
    fondo.renderOrder = 20;
    m.material = material.cristal;
    m.renderOrder = 21;
    for (const x of [fondo, m]) x.frustumCulled = false;
    m.parent!.add(fondo);
  }
}
