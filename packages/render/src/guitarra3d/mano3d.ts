import { Vector3 } from 'three';
import type { Group } from 'three';
import { ManoModelo } from '../mano/modelo';
import type { Ejes, MaterialMano } from '../mano/modelo';
import { anchoEn, centroTraste, cuerdaZ } from './geometria';
import type { Anchos } from './geometria';
import { NUDILLOS, tramoDe } from './dedos3d';
import type { PlanMano, Pisada, Posicion } from './dedos3d';
import { suave } from './tecnicas3d';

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

export interface MarcoMano {
  cuerdas: number;
  anchos: Anchos;
  /** Cuánto mide en la escena un metro de verdad (1 en la guitarra): la mano se calcula en metros reales. */
  medida: number;
  /** Cuánto se corre la yema de la nota `i` (bend y slide). */
  corrimiento: (nota: number, t: number) => { x: number; z: number };
}

/** El mástil en metros reales, que es donde se calcula la mano. */
export interface Medidas {
  traste: (f: number) => number;
  cuerda: (c: number, x: number) => number;
  ancho: (x: number) => number;
}

export function medidasDe({ cuerdas, anchos, medida: k }: MarcoMano): Medidas {
  return {
    traste: (f) => centroTraste(f) / k,
    cuerda: (c, x) => cuerdaZ(c, cuerdas, x * k, anchos) / k,
    ancho: (x) => anchoEn(x * k, anchos) / k,
  };
}

/** Por dónde entra y sale la derecha: desde las pastillas, por encima (m). */
const FUERA = new Vector3(0.1, 0.035, 0.04);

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
export class ManoGuitarra extends ManoModelo {
  constructor(
    grupo: Group,
    private readonly borde: MaterialMano,
    private readonly lado: 'izquierda' | 'derecha' = 'izquierda',
  ) {
    super(grupo, lado === 'derecha' ? ejesDerecha() : ejesIzquierda(0));
  }

  /** Pone la mano como va en el segundo `t`. */
  actualizar(plan: PlanMano, t: number, marco: MarcoMano): void {
    const lugar = lugarMano(plan.posiciones, t, marco.medida);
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
      const tope = this.alcance(d) * 0.94;
      const sobra = (hacia.length() - tope) * y.pisa;
      if (sobra > falta.length()) falta.copy(hacia.setLength(sobra));
    });
    if (falta.lengthSq() > 0) this.poner(centro.add(falta));
    const derecha = this.lado === 'derecha';
    const arco = derecha ? new Vector3(0, 1, 0.1) : new Vector3(0, 1, -0.35);
    this.dedos.forEach((d, i) => this.doblar(d, yemas[i]!.punto, arco));
    this.doblar(this.pulgar, ...this.apoyoPulgar(centro, lugar, marco));
    const { sube } = this.ejes;
    this.borde.muneca.value.copy(centro).addScaledVector(sube, -0.085).multiplyScalar(marco.medida);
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
    const antes = lugarMano(plan.posiciones, t + ADELANTO, marco.medida) ?? lugar;
    const empuje = yemas.reduce((m, y) => (Math.abs(y.empuja) > Math.abs(m) ? y.empuja : m), 0);
    this.ejes = ejesIzquierda(grave(antes) * (1 - 0.35 * lugar.cejilla), empuje * 28);
    const g = grave(lugar);
    const filo = -medidasDe(marco).ancho(lugar.x) / 2;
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
    return new Vector3(lugar.x, PISA, medidasDe(marco).cuerda(lugar.cuerda, lugar.x))
      .addScaledVector(new Vector3(sube.x, 0, sube.z), -0.046)
      .add(new Vector3(0, 0.062, 0))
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
    return [new Vector3(centro.x - 0.012, marco.medida < 1 ? -0.0265 : -0.0225, 0.011 - 0.014 * g), new Vector3(0.2, -1, 0.35)];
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
    const abierto = (dedo - 1.5) * lugar.paso * 0.9;
    const x =
      lugar.x +
      (this.lado === 'derecha' ? abierto : NUDILLOS[dedo]! + (abierto - NUDILLOS[dedo]!) * 0.35);
    const cuerda = Math.min(marco.cuerdas, Math.max(1, lugar.cuerda - 0.15 * dedo));
    const punto = new Vector3(
      x,
      AIRE + 0.0015 * dedo,
      medidasDe(marco).cuerda(cuerda, x),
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
        const alto = b.golpea
          ? GOLPE * (this.lado === 'derecha' ? 0.75 : 1)
          : ARCO * Math.min(1, cuerdas / 2);
        if (!mismo && !b.desliza) punto.y += alto * Math.sin(Math.PI * Math.min(1, u * 1.02));
        pisa = Math.max(pisa, k);
      }
    }
    return { punto, pisa, empuja };
  }

  /** Cuánto empuja la cuerda a lo ancho esta pisada (solo el bend: en el slide viaja la mano). */
  private empuje(p: Pisada, t: number, marco: MarcoMano): number {
    const c = marco.corrimiento(p.nota!, t);
    return Math.abs(c.x) < 1e-6 ? c.z / marco.medida : 0;
  }

  private sobre(p: Pisada, t: number, marco: MarcoMano): Vector3 {
    const m = medidasDe(marco);
    const x = m.traste(p.traste) + (p.dx ?? 0);
    // La cejilla se acuesta: la yema pasa un poco de la cuerda más grave que tapa.
    const z = m.cuerda(p.cuerda, x) + (p.hasta ? 0.004 : 0);
    const c = p.nota !== undefined ? marco.corrimiento(p.nota, t) : { x: 0, z: 0 };
    return new Vector3(x + c.x / marco.medida, PISA, z + c.z / marco.medida);
  }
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
export function lugarMano(
  posiciones: readonly Posicion[],
  t: number,
  medida = 1,
): LugarMano | null {
  if (posiciones.length === 0) return null;
  const de = (p: Posicion): LugarMano => {
    const a = centroTraste(p.traste) / medida;
    const b = centroTraste(p.traste + tramoDe(p.traste, medida)) / medida;
    return { x: p.x, paso: (b - a) / 3, cuerda: p.cuerda, cejilla: p.cejilla ? 1 : 0 };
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
