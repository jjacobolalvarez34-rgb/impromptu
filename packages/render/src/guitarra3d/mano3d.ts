import {
  Color,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three';
import type { Bone, Group, Mesh, Object3D, SkinnedMesh } from 'three';
import { anchoEn, centroTraste, cuerdaZ } from './geometria';
import type { Anchos } from './geometria';
import type { PlanMano, Pisada, Posicion } from './dedos3d';
import { suave } from './tecnicas3d';

/** Largo del dedo medio (m), del nudillo a la punta: una mano adulta. */
const LARGO_MEDIO = 0.092;
/** Altura de la yema al pisar y en el aire (m). */
const PISA = 0.0085;
const AIRE = 0.021;
/** Segundos que un dedo tarda en bajar a su nota (más lo que pida la distancia) y en soltarla. */
const BAJA = 0.11;
const BAJA_POR_CUERDA = 0.022;
const SUELTA = 0.13;
/** Lo que un dedo se levanta al cruzar cuerdas o al caer de golpe (m). */
const ARCO = 0.007;
const GOLPE = 0.013;
/** Cuánto antes gira la muñeca para que el dedo llegue detrás de ella (s). */
const ADELANTO = 0.05;
/** Cuánto antes entra la derecha a hacer tapping y cuánto se queda después (s). */
const ENTRA = 0.5;
const ESPERA = 0.8;

/** Un dedo del modelo: sus tres falanges y cómo estaban en la pose de medida (en el espacio de la mano). */
interface DedoModelo {
  huesos: [Bone, Bone, Bone];
  base: Vector3;
  largos: [number, number, number];
  dir: [Vector3, Vector3, Vector3];
  giro: [Quaternion, Quaternion, Quaternion];
  bisagra: Vector3;
  /** Giro del hueso del que cuelga la primera falange. */
  padre: Quaternion;
}

export interface MarcoMano {
  cuerdas: number;
  anchos: Anchos;
  /** Cuánto se corre la yema de la nota `i` (bend y slide). */
  corrimiento: (nota: number, t: number) => { x: number; z: number };
}

/** Por dónde entra y sale la derecha: desde las pastillas, por encima (m). */
const FUERA = new Vector3(0.1, 0.035, 0.04);

/** Hacia dónde miran la muñeca y la palma: del índice al meñique, de la muñeca a los nudillos y la palma. */
interface Ejes {
  ancho: Vector3;
  sube: Vector3;
  palma: Vector3;
}

/**
 * Izquierda: sube por fuera del mástil, del lado de las agudas. En las agudas la muñeca queda
 * detrás del mástil y la mano va sesgada (el meñique más lejos); para llegar a las graves la muñeca
 * sale hacia adelante, los nudillos pasan por encima del borde y la mano se endereza.
 */
export function ejesIzquierda(grave: number, giro = 0): Ejes {
  const g = -0.33 + 0.47 * grave + giro;
  const sesgo = 0.2 * (1 - grave);
  const ancho = new Vector3(Math.cos(sesgo), 0, -Math.sin(sesgo));
  const sube = new Vector3(0, Math.cos(g), Math.sin(g));
  const palma = new Vector3().crossVectors(ancho, sube).normalize();
  return { ancho, sube: sube.crossVectors(palma, ancho), palma };
}

/** Derecha en tapping: entra por encima, del lado del cuerpo y las graves, con la palma al diapasón. */
export function ejesDerecha(): Ejes {
  const sube = new Vector3(-0.42, -0.2, -0.88).normalize();
  const palma = new Vector3(0, -1, 0).addScaledVector(sube, sube.y).normalize();
  return { ancho: new Vector3().crossVectors(palma, sube), sube, palma };
}

/**
 * La mano izquierda que toca: la palma va detrás del mástil siguiendo la posición y cada dedo se
 * dobla (tres falanges, como uno de verdad) hasta que su yema llega a la cuerda y el traste que le
 * tocan. El modelo es una mano derecha: al ponerla con el índice hacia la cejuela y la palma hacia
 * el mástil queda reflejada, o sea, izquierda. La derecha es el mismo modelo sin reflejar y entra
 * por encima del diapasón cuando hay tapping.
 */
export class ManoGuitarra {
  private readonly dedos: DedoModelo[];
  private readonly pulgar: DedoModelo;
  private readonly aMundo = new Matrix4();
  private readonly aMano = new Matrix4();
  private readonly nudillos = new Vector3();
  private readonly local: Matrix4;
  private ejes: Ejes;
  /** Cuánto está la mano en escena (la derecha entra y sale con el tapping), de 0 a 1. */
  presente = 1;
  private readonly escala: number;

  constructor(
    readonly grupo: Group,
    private readonly borde: MaterialMano,
    private readonly lado: 'izquierda' | 'derecha' = 'izquierda',
  ) {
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
    // La palma está del lado hacia donde se cierran los dedos.
    const cierra = new Vector3();
    for (const d of [i, m, a]) cierra.add(d.dir[1]).add(d.dir[2]);
    if (palma.dot(cierra) < 0) palma.negate();
    this.escala = LARGO_MEDIO / (m.largos[0] + m.largos[1] + m.largos[2]);
    this.local = new Matrix4().makeBasis(ancho, arriba, palma).transpose();
    this.ejes = lado === 'derecha' ? ejesDerecha() : ejesIzquierda(0);
  }

  /** Pone la mano como va en el segundo `t`. */
  actualizar(plan: PlanMano, t: number, marco: MarcoMano): void {
    const lugar = lugarMano(plan.posiciones, t);
    this.presente = !lugar ? 0 : this.lado === 'derecha' ? presenciaTapping(plan.posiciones, t) : 1;
    this.grupo.visible = this.presente > 0;
    if (!lugar || this.presente <= 0) return;
    const yemas = plan.dedos.map((lista, i) => this.yema(lista, i, t, lugar, marco));
    const centro =
      this.lado === 'derecha'
        ? this.centroDerecha(lugar, marco)
        : this.centroIzquierda(plan, t, lugar, marco, yemas);
    this.poner(centro);
    // Si algún dedo que pisa no llega, la mano entera se acerca lo que falte.
    const falta = new Vector3();
    yemas.forEach((y, i) => {
      if (y.pisa <= 0) return;
      const d = this.dedos[i]!;
      const hacia = y.punto.clone().sub(d.base.clone().applyMatrix4(this.aMundo));
      const tope = largo(d) * this.escala * 0.94;
      const sobra = (hacia.length() - tope) * y.pisa;
      if (sobra > falta.length()) falta.copy(hacia.setLength(sobra));
    });
    if (falta.lengthSq() > 0) this.poner(centro.add(falta));
    const derecha = this.lado === 'derecha';
    const arco = derecha ? new Vector3(0, 1, 0.1) : new Vector3(0, 1, -0.35);
    this.dedos.forEach((d, i) => this.doblar(d, yemas[i]!.punto, arco));
    this.doblar(this.pulgar, ...this.apoyoPulgar(centro, lugar, marco));
    const { sube } = this.ejes;
    this.borde.muneca.value.copy(centro).addScaledVector(sube, -0.085);
    this.borde.sube.value.copy(sube);
    this.borde.cristal.opacity = this.presente;
    this.grupo.updateMatrixWorld(true);
  }

  /** Nudillos fuera del borde de las agudas; para alcanzar las graves suben y se meten al mástil. */
  private centroIzquierda(
    plan: PlanMano,
    t: number,
    lugar: LugarMano,
    marco: MarcoMano,
    yemas: readonly { empuja: number }[],
  ): Vector3 {
    const grave = (l: LugarMano) => Math.min(1, Math.max(0, (l.cuerda - 1) / (marco.cuerdas - 1)));
    // La muñeca manda: gira un poco antes y el dedo llega detrás. En un bend es ella la que empuja.
    const antes = lugarMano(plan.posiciones, t + ADELANTO) ?? lugar;
    const empuje = yemas.reduce((m, y) => (Math.abs(y.empuja) > Math.abs(m) ? y.empuja : m), 0);
    this.ejes = ejesIzquierda(grave(antes) * (1 - 0.35 * lugar.cejilla), empuje * 28);
    const g = grave(lugar);
    const filo = -anchoEn(lugar.x, marco.anchos) / 2;
    return new Vector3(
      lugar.x,
      -0.012 + 0.016 * g - 0.006 * lugar.cejilla,
      filo - 0.031 + 0.02 * g - 0.012 * lugar.cejilla + empuje * 0.6,
    );
  }

  /** Nudillos por encima y detrás de donde caen las yemas; al salir se va hacia las pastillas. */
  private centroDerecha(lugar: LugarMano, marco: MarcoMano): Vector3 {
    const { sube } = this.ejes;
    const fuera = 1 - this.presente;
    return new Vector3(lugar.x, PISA, cuerdaZ(lugar.cuerda, marco.cuerdas, lugar.x, marco.anchos))
      .addScaledVector(new Vector3(sube.x, 0, sube.z), -0.052)
      .add(new Vector3(0, 0.052, 0))
      .addScaledVector(FUERA, fuera);
  }

  /** El pulgar: detrás del mástil frente al medio, más abajo en las graves; en la derecha, suelto. */
  private apoyoPulgar(centro: Vector3, lugar: LugarMano, marco: MarcoMano): [Vector3, Vector3] {
    if (this.lado === 'derecha') {
      const { ancho, sube, palma } = this.ejes;
      const punto = centro
        .clone()
        .addScaledVector(ancho, -0.036)
        .addScaledVector(sube, 0.012)
        .addScaledVector(palma, 0.04);
      return [punto, new Vector3(-0.4, 0.6, 0)];
    }
    const g = Math.min(1, Math.max(0, (lugar.cuerda - 1) / (marco.cuerdas - 1)));
    return [new Vector3(centro.x - 0.012, -0.0225, 0.011 - 0.014 * g), new Vector3(0.2, -1, 0.35)];
  }

  private poner(centro: Vector3): void {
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

  /** Dónde va la yema de un dedo ahora: pisando, esperando sobre su traste o de camino. */
  private yema(
    lista: readonly Pisada[],
    dedo: number,
    t: number,
    lugar: LugarMano,
    marco: MarcoMano,
  ): { punto: Vector3; pisa: number; empuja: number } {
    const i = buscar(lista, t);
    const a = i >= 0 ? lista[i] : undefined;
    const b = lista[i + 1];
    // Espera sobre la cuerda donde está la mano, no sobre su próxima nota: estirarse antes de que
    // la mano llegue se veía forzado (Jacobo, 2026-12-23). El meñique descansa más abierto.
    const x = lugar.x + (dedo - 1.5) * lugar.paso * 0.9;
    const cuerda = Math.min(marco.cuerdas, Math.max(1, lugar.cuerda - 0.15 * dedo));
    const punto = new Vector3(
      x,
      AIRE + 0.0015 * dedo,
      cuerdaZ(cuerda, marco.cuerdas, x, marco.anchos),
    );
    if (this.lado === 'derecha') {
      punto.y += 0.006;
      punto.addScaledVector(FUERA, 1 - this.presente);
    }
    let pisa = 0;
    let empuja = 0;
    if (a) {
      const k = t <= a.fin ? 1 : 1 - suave(Math.min(1, (t - a.fin) / SUELTA));
      if (k > 0) {
        const suelo = this.sobre(a, Math.min(t, a.fin), marco);
        punto.lerp(suelo, k);
        // El pull-off suelta tirando de la cuerda hacia el piso.
        if (a.tira) punto.z -= 0.008 * Math.sin(Math.PI * k);
        if (a.nota !== undefined) empuja = this.empuje(a, Math.min(t, a.fin), marco) * k;
      }
      pisa = k;
    }
    if (b) {
      const cuerdas = a && b.ini - a.fin < 0.6 ? Math.abs(b.cuerda - a.cuerda) : 0;
      const libre = a ? b.ini - a.fin : Infinity;
      const dur = Math.max(0.02, Math.min(BAJA + cuerdas * BAJA_POR_CUERDA, libre));
      const u = Math.max(0, Math.min(1, (t - (b.ini - dur)) / dur));
      if (u > 0) {
        // Un hammer o un tapping se levanta y cae acelerando; lo demás entra y sale suave.
        const k = b.golpea ? u * u * u : suave(u);
        const mismo = a && a.cuerda === b.cuerda && a.traste === b.traste && libre < 0.03;
        punto.lerp(this.sobre(b, b.ini, marco), k);
        const alto = b.golpea ? GOLPE : ARCO * Math.min(1, cuerdas / 2);
        if (!mismo && !b.desliza) punto.y += alto * Math.sin(Math.PI * Math.min(1, u * 1.02));
        pisa = Math.max(pisa, k);
      }
    }
    return { punto, pisa, empuja };
  }

  /** Cuánto empuja la cuerda a lo ancho esta pisada (solo el bend: en el slide viaja la mano). */
  private empuje(p: Pisada, t: number, marco: MarcoMano): number {
    const c = marco.corrimiento(p.nota!, t);
    return Math.abs(c.x) < 1e-6 ? c.z : 0;
  }

  private sobre(p: Pisada, t: number, marco: MarcoMano): Vector3 {
    const x = centroTraste(p.traste);
    // La cejilla se acuesta: la yema pasa un poco de la cuerda más grave que tapa.
    const z = cuerdaZ(p.cuerda, marco.cuerdas, x, marco.anchos) + (p.hasta ? 0.004 : 0);
    const c = p.nota !== undefined ? marco.corrimiento(p.nota, t) : { x: 0, z: 0 };
    return new Vector3(x + c.x, PISA, z + c.z);
  }

  /**
   * Dobla un dedo hasta un punto del mundo. La punta se flexiona 0,6 veces lo que la del medio, como
   * en un dedo real, así que queda un solo ángulo por buscar: el que da la distancia pedida.
   */
  private doblar(d: DedoModelo, punto: Vector3, arcoMundo: Vector3): void {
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

export interface LugarMano {
  /** Entre el dedo medio y el anular, a lo largo del mástil (m). */
  x: number;
  /** Separación entre dedos: un traste (m). */
  paso: number;
  /** Cuerda media de lo que pisa (con decimales mientras viaja). */
  cuerda: number;
  cejilla: number;
}

/** Posición de la mano en `t`: quieta mientras toca y viajando justo antes de la siguiente. */
export function lugarMano(posiciones: readonly Posicion[], t: number): LugarMano | null {
  if (posiciones.length === 0) return null;
  const de = (p: Posicion): LugarMano => {
    const a = centroTraste(p.traste);
    const b = centroTraste(p.traste + 3);
    return { x: (a + b) / 2, paso: (b - a) / 3, cuerda: p.cuerda, cejilla: p.cejilla ? 1 : 0 };
  };
  const i = buscar(posiciones, t);
  const a = posiciones[Math.max(0, i)]!;
  const b = posiciones[i + 1];
  const la = de(a);
  if (i < 0 || !b) return la;
  const lb = de(b);
  const { sale } = b;
  // En un slide llega justo con la nota; en lo demás, un poco antes que el dedo.
  const llega = b.desliza ? b.ini : b.ini - 0.03;
  const k = suave(Math.max(0, Math.min(1, (t - sale) / Math.max(0.02, llega - sale))));
  if (k <= 0) return la;
  const mezcla = (u: number, v: number) => u + (v - u) * k;
  return {
    x: mezcla(la.x, lb.x),
    paso: mezcla(la.paso, lb.paso),
    cuerda: mezcla(la.cuerda, lb.cuerda),
    cejilla: mezcla(la.cejilla, lb.cejilla),
  };
}

/** Cuánto está la derecha sobre el mástil: entra antes del primer tapping y se va si no hay más. */
export function presenciaTapping(posiciones: readonly Posicion[], t: number): number {
  const i = buscar(posiciones, t);
  const a = i >= 0 ? posiciones[i] : undefined;
  const b = posiciones[i + 1];
  if (a && b && b.ini - a.fin < ENTRA * 2 + ESPERA) return 1;
  const llega = b ? 1 - Math.min(1, Math.max(0, (b.ini - t - 0.12) / ENTRA)) : 0;
  const queda = a ? 1 - Math.min(1, Math.max(0, (t - a.fin - ESPERA) / ENTRA)) : 0;
  return suave(Math.max(llega, queda));
}

/** Índice del último que ya empezó en `t` (-1 si ninguno). */
function buscar(lista: readonly { ini: number }[], t: number): number {
  let lo = 0;
  let hi = lista.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (lista[m]!.ini <= t) lo = m + 1;
    else hi = m;
  }
  return lo - 1;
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
export function materialMano(color: number): MaterialMano {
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
         diffuseColor.a = opacity * brazo * (0.17 + 0.78 * contorno);
         outgoingLight *= 0.42 + 1.1 * contorno;
         #include <opaque_fragment>`,
      );
  };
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
