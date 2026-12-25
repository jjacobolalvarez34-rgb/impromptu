import {
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { Object3D } from 'three';
import { clone as clonarConHuesos } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Hand, Take } from '@impromptu/core';
import { ManoModelo, cargarMano, materialMano, vestirMano } from '../mano/modelo';
import type { Ejes, MaterialMano } from '../mano/modelo';
import type { KeyboardLayout } from '../keyboard-layout';
import type { FrameLayout } from '../scene';
import { REPOSO, TECLA, buscar, dedoEn, manoEn, planearManosPiano } from './plan';
import type { PlanPiano, Toque } from './plan';

/**
 * Desde dónde se miran las manos: casi de arriba, un poco del lado del pianista. Es una vista sin
 * perspectiva, así cada yema cae exactamente sobre su tecla dibujada.
 */
const MIRA = (64 * Math.PI) / 180;
const SEN = Math.sin(MIRA);
const COS = Math.cos(MIRA);
/** Altura de los nudillos sobre las teclas, y cuánto quedan detrás de las yemas (m). */
const NUDILLO_ALTO = 0.043;
const NUDILLO_ATRAS = 0.054;
/** Al estirarse para una octava la mano se aplana: baja y se acerca a las teclas (m). */
const APLANA = 0.012;
const ACERCA = 0.016;
/** Una mano de pianista: algo más larga que la de la guitarra. */
const MANO = { medio: 0.1, pulgar: 1.22 };
/** Altura de la yema: en la tecla hundida, apoyada y en el aire (m). */
const HUNDIDA = 0.004;
const EN_EL_AIRE = 0.017;
const NEGRA_ALTA = 0.01;
/** A qué parte del largo visible de la tecla cae el dedo medio (0 = línea de luz, 1 = borde). */
const MEDIO_BLANCA = 0.655;
const MEDIO_NEGRA = 0.4;
/** Cuánto más cerca del pianista caen los demás, del pulgar al meñique (m). */
const DELANTE_BLANCA = [0.025, 0.0035, 0, 0.002, 0.008] as const;
const DELANTE_NEGRA = [0.017, 0.0025, 0, 0.001, 0.005] as const;
/** Lo menos que hay entre dos yemas vecinas (m). */
const SEPARA = 0.0145;
/** Medio ancho entre los codos (m) y a qué distancia quedan de las teclas. */
const CODOS = 0.23;
const BRAZO = 0.42;

/** Medidas de la pantalla en metros del teclado de verdad. */
interface Marco {
  /** Metros por píxel. */
  m: number;
  /** Largo visible de una tecla blanca (m). */
  largo: number;
}

class ManoPiano extends ManoModelo {
  private readonly s: number;
  readonly yemas = REPOSO.map(() => new Vector3());

  constructor(
    grupo: Group,
    readonly vidrio: MaterialMano,
    readonly mano: Hand,
  ) {
    const s = mano === 'R' ? 1 : -1;
    super(grupo, ejesPiano(s, 0, 0), MANO);
    this.s = s;
  }

  actualizar(plan: PlanPiano, t: number, marco: Marco, centroTeclado: number): void {
    const { s } = this;
    const e = manoEn(plan.pasos, t);
    // El antebrazo viene del codo; la muñeca compensa buena parte, y más en una octava.
    const codo = centroTeclado + s * CODOS;
    const giro =
      Math.max(-0.22, Math.min(0.22, Math.atan2(e.x - codo, BRAZO) * 0.32)) * (1 - 0.7 * e.abre);
    this.ejes = ejesPiano(s, giro, e.peso * 0.11);
    const gesto = this.gesto(plan, t);

    const hondo = (negra: boolean, dedo: number) =>
      negra
        ? Math.min(0.6 * marco.largo, MEDIO_NEGRA * marco.largo + DELANTE_NEGRA[dedo]!)
        : // Con la mano metida en las negras, las blancas se tocan más adentro.
          Math.min(0.98 * marco.largo, MEDIO_BLANCA * marco.largo + DELANTE_BLANCA[dedo]!) *
          (1 - 0.13 * e.dentro);
    // Lo que se ve en la pantalla es la altura en el teclado menos lo que sube el punto.
    const enTecla = (q: Toque, dedo: number, alto: number) =>
      new Vector3(
        q.x,
        alto + (q.negra ? NEGRA_ALTA : 0),
        hondo(q.negra, dedo) + ((alto + (q.negra ? NEGRA_ALTA : 0)) * COS) / SEN,
      );
    const medio = MEDIO_BLANCA * marco.largo * (1 - e.dentro) + hondo(true, 2) * e.dentro;
    const atras = NUDILLO_ATRAS - ACERCA * e.abre;
    const centro = new Vector3(
      e.x - Math.sin(giro) * atras * 0.5,
      NUDILLO_ALTO - APLANA * e.abre + gesto + e.salto + 0.006 * e.dentro,
      medio + atras,
    );

    const c = Math.cos(giro);
    const n = Math.sin(giro);
    const hundido = plan.dedos.map((lista) => dedoEn(lista, t));
    const pisa: number[] = [];
    this.yemas.forEach((yema, i) => {
      const d = hundido[i]!;
      // Reposo: bajo la mano, en abanico, y algo contagiado por el vecino que baja.
      const vecino = Math.max(hundido[i - 1]?.baja ?? 0, hundido[i + 1]?.baja ?? 0);
      const rx = s * REPOSO[i]! * 0.94;
      const rz = DELANTE_BLANCA[i]!;
      const alto = EN_EL_AIRE + 0.004 * e.dentro - 0.004 * vecino * (i === 0 ? 0.4 : 1) + e.salto;
      yema.set(e.x + rx * c + rz * n, alto, medio + rz * c - rx * n + (alto * COS) / SEN);
      const aire = EN_EL_AIRE * 0.85 + e.salto * 0.6;
      const altura = aire + (HUNDIDA - aire) * d.baja;
      // Mientras la mano viaja, el dedo va con ella: apunta a la tecla cuando ya la tiene cerca.
      const cerca = (q: Toque) =>
        1 - Math.min(1, Math.max(0, (Math.abs(q.x - (e.x + rx)) - 0.03) / 0.04));
      if (d.deja && d.queda > 0) {
        const k = t <= d.deja.fin ? 1 : d.queda * cerca(d.deja);
        yema.lerp(enTecla(d.deja, i, altura), k);
      }
      if (d.toque && d.va > 0)
        yema.lerp(enTecla(d.toque, i, altura), Math.max(d.va * cerca(d.toque), d.cae));
      pisa.push(Math.max(d.baja, d.queda));
    });

    this.poner(centro);
    // Si un dedo que toca no llega, la mano entera se acerca lo que falte.
    const falta = new Vector3();
    const lista = [this.pulgar, ...this.dedos];
    lista.forEach((d, i) => {
      if (pisa[i]! <= 0) return;
      const hacia = this.yemas[i]!.clone().sub(this.nudillo(d));
      const sobra = (hacia.length() - this.alcance(d) * 0.95) * pisa[i]!;
      if (sobra > falta.length()) falta.copy(hacia.setLength(sobra));
    });
    if (falta.lengthSq() > 0) this.poner(centro.add(falta));

    this.acomodarLibres(pisa);

    const arriba = new Vector3(0, 1, 0.12);
    this.dedos.forEach((d, i) => this.doblar(d, this.yemas[i + 1]!, arriba));
    // El pulgar trabaja acostado: su nudillo sale hacia afuera, no hacia arriba.
    this.doblar(this.pulgar, this.yemas[0]!, new Vector3(-0.75 * s, 0.45, 0.35));

    this.vidrio.muneca.value.copy(centro).addScaledVector(this.ejes.sube, -0.094);
    this.vidrio.sube.value.copy(this.ejes.sube);
    this.vidrio.cristal.opacity = this.presente;
    this.grupo.updateMatrixWorld(true);
  }

  /** Los dedos libres le abren campo al vecino que pisa y no se encogen debajo de la mano. */
  private acomodarLibres(pisa: readonly number[]): void {
    const { s, yemas } = this;
    for (let i = 1; i < 5; i++) {
      const libre = 1 - pisa[i]!;
      if (libre <= 0) continue;
      const yema = yemas[i]!;
      let u = yema.x * s;
      if (i > 1) u = Math.max(u, yemas[i - 1]!.x * s + SEPARA);
      if (i < 4 && pisa[i + 1]! > 0.5) u = Math.min(u, yemas[i + 1]!.x * s - SEPARA);
      yema.x += (u * s - yema.x) * libre;
      const d = this.dedos[i - 1]!;
      const base = this.nudillo(d);
      const minimo = this.alcance(d) * 0.6;
      const lado2 = (yema.x - base.x) ** 2 + (yema.y - base.y) ** 2;
      const largo = Math.sqrt(Math.max(0, minimo * minimo - lado2));
      if (base.z - yema.z < largo) yema.z += (base.z - largo - yema.z) * libre;
    }
  }

  /** La muñeca respira: sube antes del ataque, cede con el peso y se levanta en los silencios. */
  private gesto(plan: PlanPiano, t: number): number {
    const i = buscar(plan.pasos, t);
    const a = plan.pasos[i];
    const b = plan.pasos[i + 1];
    let y = 0;
    if (a) {
      const dt = t - a.ini;
      y -= 0.005 * a.fuerza * Math.exp(-dt / 0.16) * (1 - Math.exp(-dt / 0.03));
    }
    if (b) {
      const falta = b.ini - t;
      const junto = a ? Math.min(1, (b.ini - a.ini) / 0.4) : 1;
      y += 0.005 * b.fuerza * junto * Math.exp(-(((falta - 0.12) / 0.07) ** 2));
    }
    const silencio = Math.min(a ? t - a.ini : Infinity, b ? b.ini - t : Infinity);
    return y + 0.008 * Math.min(1, Math.max(0, (silencio - 0.8) / 0.8));
  }
}

/** La mano sobre el teclado: palma abajo, dedos hacia las notas; `giro` y `ladeo` en radianes. */
function ejesPiano(s: number, giro: number, ladeo: number): Ejes {
  // Los nudillos quedan un poco más altos que la muñeca.
  const sube = new Vector3(Math.sin(giro), 0.1, -Math.cos(giro)).normalize();
  const plano = new Vector3(Math.cos(giro) * s, 0, Math.sin(giro) * s);
  const lado = new Vector3().crossVectors(sube, plano).normalize();
  if (lado.y > 0) lado.negate();
  // De costado, la mano cae un poco hacia el meñique y más hacia el dedo que carga.
  const a = 0.1 + ladeo;
  const ancho = plano.clone().multiplyScalar(Math.cos(a)).addScaledVector(lado, Math.sin(a));
  const palma = lado.clone().multiplyScalar(Math.cos(a)).addScaledVector(plano, -Math.sin(a));
  return { ancho, sube, palma };
}

/** Las manos del pianista en una capa transparente que el visualizador pone sobre las teclas. */
export class ManosPiano {
  readonly canvas: HTMLCanvasElement;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camara = new OrthographicCamera();
  private readonly manos: ManoPiano[];
  private readonly sombras = new Map<ManoPiano, Mesh[]>();
  private planes: PlanPiano[] = [];
  private medidas = '';

  private constructor(raiz: Object3D) {
    this.renderer = new WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(1);
    this.renderer.setClearColor(0, 0);
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.canvas = this.renderer.domElement;
    // La luz viene de las notas, por delante de las manos, y un relleno frío de arriba.
    this.scene.add(new HemisphereLight(0xdfefff, 0x20304a, 1.1));
    const notas = new DirectionalLight(0xfff0d8, 2.2);
    notas.position.set(0, 0.6, -1);
    this.scene.add(notas);

    const mancha = texturaSombra();
    // La copia va antes de vestirla: cada mano lleva su esqueleto y su cristal.
    const otra = clonarConHuesos(raiz);
    this.manos = (
      [
        [raiz, 'L'],
        [otra, 'R'],
      ] as const
    ).map(([modelo, mano]) => {
      const vidrio = materialMano('#cfe6ff', { cuerpo: 0.62, sombra: 0.2 });
      vestirMano(modelo, vidrio);
      const grupo = new Group();
      grupo.add(modelo);
      this.scene.add(grupo);
      const m = new ManoPiano(grupo, vidrio, mano);
      const sombras = REPOSO.map(() => {
        const s = new Mesh(
          new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
          new MeshBasicMaterial({ map: mancha, transparent: true, depthWrite: false }),
        );
        s.renderOrder = 1;
        this.scene.add(s);
        return s;
      });
      this.sombras.set(m, sombras);
      return m;
    });
  }

  static async create(base: string): Promise<ManosPiano> {
    return new ManosPiano(await cargarMano(base));
  }

  setTake(take: Take | null, teclado: KeyboardLayout): void {
    this.planes = take ? planearManosPiano(take, teclado) : [];
  }

  /** ¿Hay algo que tocar? */
  get activas(): boolean {
    return this.planes.length > 0;
  }

  /** Cada mano, con un toque del color de sus notas. */
  setColores(derecha: string, izquierda: string): void {
    for (const m of this.manos) {
      const c = new Color('#cfe6ff').lerp(new Color(m.mano === 'R' ? derecha : izquierda), 0.22);
      m.vidrio.cristal.color.copy(c);
      m.vidrio.cristal.emissive.copy(c);
    }
  }

  /**
   * Dibuja las manos en el segundo `t`. Devuelve la franja de la pantalla que ocupa el lienzo
   * (px): desde un poco arriba de la línea de luz hasta abajo del todo.
   */
  render(
    t: number,
    L: FrameLayout,
    teclado: KeyboardLayout,
    resolucion: number,
  ): { y: number; alto: number } {
    const y = Math.max(0, Math.round(L.keyLineY - L.keyboardHeight * 0.35));
    const alto = L.height - y;
    const m = (teclado.whiteCount * TECLA) / L.width;
    const marco: Marco = { m, largo: (L.keyboardHeight * m) / SEN };
    const firma = [L.width, alto, L.keyLineY, L.keyboardHeight, m, resolucion].join();
    if (firma !== this.medidas) {
      this.medidas = firma;
      this.renderer.setSize(Math.round(L.width * resolucion), Math.round(alto * resolucion), false);
      const c = this.camara;
      c.left = (-L.width * m) / 2;
      c.right = -c.left;
      c.top = (alto * m) / 2;
      c.bottom = -c.top;
      c.near = 0.01;
      c.far = 4;
      const centro = new Vector3((L.width * m) / 2, 0, ((y + alto / 2 - L.keyLineY) * m) / SEN);
      c.position.copy(centro).add(new Vector3(0, SEN, COS).multiplyScalar(2));
      c.up.set(0, COS, -SEN);
      c.lookAt(centro);
      c.updateProjectionMatrix();
    }
    for (const mano of this.manos) {
      const plan = this.planes.find((p) => p.mano === mano.mano);
      mano.grupo.visible = plan !== undefined;
      const sombras = this.sombras.get(mano)!;
      if (plan) mano.actualizar(plan, t, marco, (L.width * m) / 2);
      sombras.forEach((s, i) => {
        s.visible = plan !== undefined;
        if (!plan) return;
        const p = mano.yemas[i]!;
        const cerca = Math.max(0, 1 - p.y / 0.03);
        const talla = 0.034 - 0.012 * cerca;
        s.position.set(p.x + 0.002, 0.0005, p.z - (p.y * COS) / SEN + 0.007);
        s.scale.set(talla, 1, talla * 1.7);
        (s.material as MeshBasicMaterial).opacity = 0.2 + 0.5 * cerca;
      });
    }
    this.renderer.render(this.scene, this.camara);
    return { y, alto };
  }

  destroy(): void {
    this.scene.traverse((o) => {
      const malla = o as Mesh;
      if (!malla.isMesh) return;
      malla.geometry.dispose();
      for (const x of [malla.material].flat()) x.dispose();
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

function texturaSombra(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(0,0,0,0.9)');
  r.addColorStop(0.5, 'rgba(0,0,0,0.4)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}
