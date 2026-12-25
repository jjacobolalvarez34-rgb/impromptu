import {
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import type { BufferGeometry, Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bombosDe } from '@impromptu/core';
import type { AcabadoPlatillos, ConfigBateria } from '@impromptu/core';
import { armarKit, giro } from './kit';
import type { Pieza3D } from './kit';

export type LacaBateria = 'negra' | 'roja' | 'azul' | 'ambar';

export const LACAS_BATERIA: Readonly<Record<LacaBateria, number>> = {
  negra: 0x24222b,
  roja: 0xb3121c,
  azul: 0x1248c0,
  ambar: 0xe8820f,
};

const ARRIBA = new Vector3(0, 1, 0);

/** Junta las piezas quietas por material: la batería entera se dibuja en pocas llamadas. */
class Taller {
  private readonly partes = new Map<Material, BufferGeometry[]>();

  poner(material: Material, geo: BufferGeometry, m: Matrix4 = new Matrix4()): void {
    const lista = this.partes.get(material) ?? [];
    lista.push((geo.index ? geo.toNonIndexed() : geo).applyMatrix4(m));
    this.partes.set(material, lista);
  }

  tubo(material: Material, a: Vector3, b: Vector3, r: number): void {
    const eje = b.clone().sub(a);
    const m = new Matrix4().compose(
      a.clone().add(b).multiplyScalar(0.5),
      new Quaternion().setFromUnitVectors(ARRIBA, eje.clone().normalize()),
      new Vector3(1, 1, 1),
    );
    this.poner(material, new CylinderGeometry(r, r, eje.length(), 14), m);
  }

  terminar(grupo: Group): void {
    for (const [material, lista] of this.partes) {
      const malla = new Mesh(mergeGeometries(lista), material);
      for (const g of lista) g.dispose();
      malla.castShadow = malla.receiveShadow = true;
      grupo.add(malla);
    }
  }
}

/** Dibujos que no cambian: se pintan una vez aunque la batería se arme de nuevo al editarla. */
const pintados = new Map<string, HTMLCanvasElement>();

function lienzo(
  ancho: number,
  alto: number,
  pintar: (c: CanvasRenderingContext2D) => void,
  clave?: string,
) {
  let c = clave ? pintados.get(clave) : undefined;
  if (!c) {
    c = document.createElement('canvas');
    c.width = ancho;
    c.height = alto;
    pintar(c.getContext('2d')!);
    if (clave) pintados.set(clave, c);
  }
  const t = new CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

function sorteo(semilla: number): () => number {
  let s = semilla;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

/** Laca con chispas de metal dentro, como los acabados "sparkle" de las baterías. */
function chispeado(): CanvasTexture {
  const azar = sorteo(7);
  const t = lienzo(
    512,
    512,
    (c) => {
      c.fillStyle = '#dedede';
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 26000; i++) {
        const v = Math.floor(170 + azar() * 85);
        c.fillStyle = `rgb(${v},${v},${v})`;
        c.fillRect(azar() * 512, azar() * 512, 1 + azar(), 1 + azar());
      }
    },
    'chispeado',
  );
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(4, 1);
  return t;
}

/** Surcos del torno: anillos finos y desiguales del centro al borde del platillo. */
function surcos(): CanvasTexture {
  const azar = sorteo(21);
  const t = lienzo(
    8,
    1024,
    (c) => {
      for (let y = 0; y < 1024; y++) {
        const v = Math.floor(165 + 12 * Math.sin(y * 0.33) + azar() * 60);
        c.fillStyle = `rgb(${v},${v},${v})`;
        c.fillRect(0, y, 8, 1);
      }
    },
    'surcos',
  );
  t.wrapS = RepeatWrapping;
  return t;
}

/** Parche delantero del bombo, con el nombre de la app. */
function parcheConNombre(nombre: string): CanvasTexture {
  const t = lienzo(1024, 1024, (c) => {
    c.fillStyle = '#0c0b10';
    c.fillRect(0, 0, 1024, 1024);
    c.strokeStyle = '#ff9f1c';
    c.lineWidth = 10;
    c.beginPath();
    c.arc(512, 512, 418, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = '#f4efe6';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 124px "Space Grotesk", "Archivo", sans-serif';
    c.fillText(nombre, 512, 520, 720);
  });
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Perfil de un platillo de radio `r`: campana, cuerpo curvo y borde fino. */
function platillo(r: number): LatheGeometry {
  const campana = r * 0.2;
  const alto = r * 0.17;
  const puntos: Vector2[] = [];
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const x = 0.006 + ((r - 0.006) * i) / n;
    const y =
      x < campana
        ? alto * 0.55 + alto * 0.45 * Math.sqrt(Math.max(0, 1 - (x / campana) ** 2))
        : alto * 0.55 * (1 - ((x - campana) / (r - campana)) ** 1.6);
    puntos.push(new Vector2(x, y));
  }
  puntos.push(new Vector2(r, -0.0012), new Vector2(r * 0.97, -0.0014));
  return new LatheGeometry(puntos, 96);
}

/** Platillo chino: campana recta, cuerpo plano y el borde doblado hacia el otro lado. */
function chino(r: number): LatheGeometry {
  const puntos = [
    [0.006, 0.17],
    [r * 0.17, 0.17],
    [r * 0.2, 0.09],
    [r * 0.45, 0.07],
    [r * 0.78, 0.015],
    [r * 0.82, 0.012],
    [r * 0.9, 0.05],
    [r, 0.12],
    [r * 0.985, 0.113],
  ].map(([x, y]) => new Vector2(x, y! * r));
  return new LatheGeometry(puntos, 96);
}

const ACABADOS: Readonly<
  Record<AcabadoPlatillos, { color: number; emissive: number; brillo: number }>
> = {
  bronce: { color: 0xffdd95, emissive: 0x4a2a08, brillo: 2.3 },
  negro: { color: 0x77747f, emissive: 0x1c1a21, brillo: 2.1 },
  plata: { color: 0xe9edf2, emissive: 0x14161a, brillo: 1.7 },
};

export interface Cuerpo {
  grupo: Group;
  piezas: readonly Pieza3D[];
  /** Lo que se mece: cada platillo gira sobre su campana. */
  platillos: Map<string, Group>;
  /** El platillo de arriba del hi-hat, que sube al abrir. */
  hihatArriba: Group;
  /** Las mazas de los pedales, por pie: giran en x (0 = tocando el parche). */
  mazas: Partial<Record<'R' | 'L', Group>>;
  laca: MeshPhysicalMaterial;
  destruir(): void;
}

/** La batería entera, hecha con código: no hay ningún modelo descargado ni licencia que cuidar. */
export function armarBateria(config: ConfigBateria = {}): Cuerpo {
  const piezas = armarKit(config);
  const bombos = bombosDe(config);
  const pieza = (id: string) => piezas.find((x) => x.id === id);
  const grupo = new Group();
  const taller = new Taller();
  const chispas = chispeado();
  const anillos = surcos();
  const nombre = parcheConNombre(config.nombre?.trim() || 'Impromptu');
  const laca = new MeshPhysicalMaterial({
    color: LACAS_BATERIA.roja,
    map: chispas,
    metalness: 0.25,
    roughness: 0.42,
    envMapIntensity: 1.5,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  });
  const cromo = new MeshStandardMaterial({
    color: 0xe6e8ec,
    metalness: 1,
    roughness: 0.2,
    envMapIntensity: 1.9,
  });
  const cobre = new MeshStandardMaterial({
    color: 0xd08a52,
    metalness: 1,
    roughness: 0.38,
    envMapIntensity: 1.8,
    side: DoubleSide,
  });
  const goma = new MeshStandardMaterial({ color: 0x141318, metalness: 0, roughness: 0.75 });
  const parche = new MeshStandardMaterial({ color: 0xf1ede4, metalness: 0, roughness: 0.62 });
  const frontal = new MeshStandardMaterial({ map: nombre, metalness: 0, roughness: 0.35 });
  const acabado = ACABADOS[config.platillos ?? 'bronce'];
  const bronce = new MeshStandardMaterial({
    color: acabado.color,
    metalness: 1,
    roughness: 0.5,
    roughnessMap: anillos,
    bumpMap: anillos,
    bumpScale: 0.08,
    envMapIntensity: acabado.brillo,
    // Un fondo cálido: de frente a la sala oscura el bronce se veía verdoso y apagado.
    emissive: acabado.emissive,
    emissiveIntensity: 0.55,
    side: DoubleSide,
  });
  // Un platillo de frente a una luz de borde la refleja entera y el resplandor lo quemaba.
  bronce.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      'outgoingLight = min(outgoingLight, vec3(0.85));\n#include <opaque_fragment>',
    );
  };

  for (const x of piezas) {
    if (x.tipo === 'tambor') ponerTambor(taller, x, laca, cromo, parche);
  }

  // Bombos: acostados, con el parche de golpe hacia el baterista y el del nombre hacia el público.
  for (const b of piezas) {
    if (b.tipo !== 'bombo') continue;
    const acostado = (dz: number) =>
      new Matrix4().compose(
        new Vector3(b.centro.x, b.centro.y, b.centro.z + dz),
        new Quaternion().setFromEuler(new Euler(Math.PI / 2, 0, 0)),
        new Vector3(1, 1, 1),
      );
    taller.poner(
      laca,
      new CylinderGeometry(b.r, b.r, b.casco, 72, 1, true),
      acostado(-b.casco / 2),
    );
    for (const dz of [0, -b.casco])
      taller.poner(
        laca,
        new CylinderGeometry(b.r + 0.014, b.r + 0.014, 0.034, 72, 1, false),
        acostado(dz + (dz === 0 ? -0.012 : 0.012)),
      );
    const atras = new CircleGeometry(b.r, 64);
    taller.poner(
      parche,
      atras,
      new Matrix4().makeTranslation(b.centro.x, b.centro.y, b.centro.z + 0.0065),
    );
    const cara = new Mesh(new CircleGeometry(b.r, 64), frontal);
    cara.position.set(b.centro.x, b.centro.y, b.centro.z - b.casco - 0.0065);
    cara.rotation.y = Math.PI;
    grupo.add(cara);
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      const lugar = (z: number) =>
        new Vector3(
          b.centro.x + Math.cos(a) * (b.r + 0.02),
          b.centro.y + Math.sin(a) * (b.r + 0.02),
          b.centro.z + z,
        );
      taller.tubo(cromo, lugar(0.012), lugar(-b.casco - 0.012), 0.0035);
      for (const z of [-0.09, -b.casco + 0.09])
        taller.tubo(cromo, lugar(z + 0.025), lugar(z - 0.025), 0.009);
    }
    for (const s of [-1, 1]) {
      const pie = new Vector3(b.centro.x + s * 0.36, 0.012, b.centro.z - b.casco - 0.02);
      taller.tubo(cromo, new Vector3(b.centro.x + s * 0.27, 0.24, b.centro.z - 0.3), pie, 0.008);
      taller.poner(goma, new SphereGeometry(0.014, 12, 10), new Matrix4().setPosition(pie));
    }
  }

  // Los toms salen de una torre sobre el bombo más cercano, dos por torre; los demás, de su base.
  const torres = piezas
    .filter((x) => x.tipo === 'bombo')
    .map((b) => {
      const base = new Vector3(b.centro.x, b.centro.y + b.r, b.centro.z - 0.17);
      return { base, toms: [] as Pieza3D[] };
    });
  const alAire = piezas.filter((x) => x.tipo === 'tambor' && /^tom-(?!piso)/.test(x.id));
  const parejas = alAire
    .flatMap((tom) => torres.map((torre) => ({ tom, torre, d: lejosDe(tom, torre.base) })))
    .sort((x, y) => x.d - y.d);
  const colgados = new Set<Pieza3D>();
  for (const { tom, torre, d } of parejas)
    if (!colgados.has(tom) && torre.toms.length < 2 && d < 0.42) {
      torre.toms.push(tom);
      colgados.add(tom);
    }
  const debajo = (x: Pieza3D) =>
    new Vector3(0, -x.casco * 0.6, 0).applyEuler(giro(x)).add(x.centro);
  for (const { base, toms } of torres) {
    if (toms.length === 0) continue;
    const alto = base.clone().add(new Vector3(0, 0.16, 0));
    taller.tubo(cromo, base, alto, 0.014);
    taller.poner(
      cromo,
      new CylinderGeometry(0.035, 0.04, 0.02, 24),
      new Matrix4().setPosition(base.clone().add(new Vector3(0, 0.006, 0))),
    );
    for (const x of toms) {
      const abajo = debajo(x);
      const hacia = alto.clone().sub(abajo).setY(0).normalize();
      taller.tubo(cromo, alto, abajo.addScaledVector(hacia, x.r), 0.009);
    }
  }
  for (const x of alAire) {
    if (colgados.has(x)) continue;
    const abajo = debajo(x);
    const nudo = haciaAfuera(x, x.r + 0.1).setY(x.centro.y - 0.06);
    const hacia = nudo.clone().sub(abajo).setY(0).normalize();
    taller.tubo(cromo, nudo, abajo.addScaledVector(hacia, x.r), 0.009);
    tripode(taller, cromo, goma, nudo, 0.22, 0.5);
  }

  // Tom de piso: tres patas.
  for (const piso of piezas.filter((x) => x.id.startsWith('tom-piso')))
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const x = piso.centro.x + Math.cos(a) * (piso.r + 0.02);
      const z = piso.centro.z + Math.sin(a) * (piso.r + 0.02);
      taller.tubo(cromo, new Vector3(x, piso.centro.y - 0.2, z), new Vector3(x, 0.015, z), 0.006);
      taller.poner(
        goma,
        new SphereGeometry(0.013, 12, 10),
        new Matrix4().makeTranslation(x, 0.013, z),
      );
    }

  // Caja: base con tres brazos.
  const caja = pieza('caja')!;
  const copa = new Vector3(caja.centro.x, caja.centro.y - caja.casco - 0.1, caja.centro.z);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    const punta = new Vector3(Math.cos(a) * caja.r, -caja.casco - 0.002, Math.sin(a) * caja.r)
      .applyEuler(giro(caja))
      .add(caja.centro);
    taller.tubo(cromo, copa, punta, 0.006);
    taller.tubo(goma, punta, punta.clone().add(new Vector3(0, 0.03, 0)), 0.008);
  }
  tripode(taller, cromo, goma, copa, 0.2, 0.9);

  // Platillos con su base.
  const platillos = new Map<string, Group>();
  const poner = (x: Pieza3D, y = 0, voltear = false): Group => {
    const g = new Group();
    g.position.copy(x.centro);
    g.position.y += y;
    g.rotation.copy(giro(x));
    const m = new Mesh(x.id === 'china' ? chino(x.r) : platillo(x.r), bronce);
    m.castShadow = m.receiveShadow = true;
    if (voltear) m.rotation.x = Math.PI;
    g.add(m);
    grupo.add(g);
    return g;
  };
  piezas
    .filter((x) => x.tipo === 'platillo' && x.id !== 'hihat')
    .forEach((x, i) => {
      platillos.set(x.id, poner(x));
      const campana = new Vector3(0, x.r * 0.17, 0).applyEuler(giro(x)).add(x.centro);
      const arriba = new Vector3(0, x.r * 0.17 + 0.03, 0).applyEuler(giro(x)).add(x.centro);
      const nudo = haciaAfuera(x, 0.17);
      nudo.y -= 0.2;
      taller.tubo(cromo, arriba, nudo, 0.005);
      taller.tubo(goma, arriba.clone(), campana, 0.011);
      taller.poner(cromo, new SphereGeometry(0.017, 16, 12), new Matrix4().setPosition(nudo));
      tripode(taller, cromo, goma, nudo, 0.24, 0.2 + i * 0.5);
    });
  const cencerro = pieza('cencerro');
  if (cencerro) {
    const x = cencerro;
    const q = new Quaternion().setFromEuler(giro(x));
    // Más angosto atrás que en la boca, como uno de verdad.
    const caja_ = new CylinderGeometry(x.r * 0.9, x.r * 0.6, x.r * 3, 4, 1, true)
      .rotateY(Math.PI / 4)
      .scale(1, 1, 0.55)
      .rotateX(Math.PI / 2);
    taller.poner(
      cobre,
      caja_,
      new Matrix4().compose(
        x.centro.clone().add(new Vector3(0, -x.r * 0.35, 0).applyQuaternion(q)),
        q,
        new Vector3(1, 1, 1),
      ),
    );
    const nudo = haciaAfuera(x, 0.12);
    nudo.y -= 0.12;
    taller.tubo(cromo, x.centro.clone().add(new Vector3(0, -x.r * 0.6, 0)), nudo, 0.005);
    tripode(taller, cromo, goma, nudo, 0.2, 0.9);
  }
  const hh = pieza('hihat')!;
  const hihatArriba = poner(hh);
  platillos.set('hihat', hihatArriba);
  poner(hh, -0.006, true);
  taller.tubo(
    cromo,
    new Vector3(hh.centro.x, hh.centro.y + 0.14, hh.centro.z),
    new Vector3(hh.centro.x, hh.centro.y - 0.05, hh.centro.z),
    0.0035,
  );
  tripode(
    taller,
    cromo,
    goma,
    new Vector3(hh.centro.x, hh.centro.y - 0.05, hh.centro.z),
    0.22,
    0.2,
  );

  // Pedales: el del bombo, con su maza, y el del hi-hat.
  const pedal = (x: number, z: number) => {
    taller.poner(
      cromo,
      new BoxGeometry(0.085, 0.008, 0.27),
      new Matrix4().compose(
        new Vector3(x, 0.05, z + 0.14),
        new Quaternion().setFromEuler(new Euler(0.22, 0, 0)),
        new Vector3(1, 1, 1),
      ),
    );
    taller.poner(
      goma,
      new BoxGeometry(0.1, 0.012, 0.32),
      new Matrix4().makeTranslation(x, 0.008, z + 0.14),
    );
  };
  pedal(hh.centro.x, hh.centro.z + 0.04);
  const fieltro = new MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.95 });
  /** Pedal con su maza: el eje va en `x`; con doble pedal, la zurda pega al lado de la derecha. */
  const conMaza = (b: Pieza3D, x: number, lejos: number): Group => {
    const eje = new Vector3(x, 0.12, b.centro.z + 0.075);
    pedal(x + lejos, b.centro.z + 0.05);
    taller.tubo(
      cromo,
      eje.clone().setX(x + Math.min(-0.05, lejos - 0.05)),
      eje.clone().setX(x + Math.max(0.05, lejos + 0.05)),
      0.007,
    );
    for (const s of [-0.05, 0.05])
      taller.tubo(
        cromo,
        new Vector3(eje.x + lejos + s, eje.y, eje.z),
        new Vector3(eje.x + lejos + s, 0.012, eje.z),
        0.007,
      );
    const maza = new Group();
    maza.position.copy(eje);
    const largo = b.centro.y - 0.11;
    const vara = new Mesh(new CylinderGeometry(0.004, 0.004, largo, 10), cromo);
    vara.position.y = largo / 2;
    const cabeza = new Mesh(
      new CylinderGeometry(0.026, 0.026, 0.05, 20).rotateX(Math.PI / 2),
      fieltro,
    );
    cabeza.position.set(0, largo, -0.02);
    maza.add(vara, cabeza);
    grupo.add(maza);
    return maza;
  };
  const derecho = pieza('bombo')!;
  const zurdo = pieza('bombo-2');
  const mazas: Cuerpo['mazas'] = {
    R: conMaza(derecho, derecho.centro.x + (bombos === 'pedal' ? 0.035 : 0), 0),
  };
  if (bombos === 'pedal') mazas.L = conMaza(derecho, derecho.centro.x - 0.035, -0.34);
  else if (zurdo) mazas.L = conMaza(zurdo, zurdo.centro.x, 0);

  taller.terminar(grupo);
  return {
    grupo,
    piezas,
    platillos,
    hihatArriba,
    mazas,
    laca,
    destruir() {
      const materiales = new Set<Material>();
      grupo.traverse((o) => {
        const m = o as Mesh<BufferGeometry, Material>;
        if (!m.isMesh) return;
        m.geometry.dispose();
        materiales.add(m.material);
      });
      for (const m of materiales) m.dispose();
      for (const t of [chispas, anillos, nombre]) t.dispose();
    },
  };
}

function lejosDe(x: Pieza3D, base: Vector3): number {
  return Math.hypot(x.centro.x - base.x, x.centro.z - base.z);
}

/** Un punto detrás de la pieza, alejándose del baterista: ahí va su base, sin estorbar. */
function haciaAfuera(x: Pieza3D, cuanto: number): Vector3 {
  const d = new Vector3(x.centro.x, 0, x.centro.z - 0.45);
  if (d.lengthSq() < 1e-4) d.set(0, 0, -1);
  return x.centro.clone().addScaledVector(d.normalize(), cuanto);
}

function ponerTambor(
  taller: Taller,
  x: Pieza3D,
  laca: Material,
  cromo: Material,
  parche: Material,
): void {
  const q = new Quaternion().setFromEuler(giro(x));
  const uno = new Vector3(1, 1, 1);
  const en = (v: Vector3, extra?: Euler) =>
    new Matrix4().compose(
      v.applyQuaternion(q).add(x.centro),
      extra ? q.clone().multiply(new Quaternion().setFromEuler(extra)) : q,
      uno,
    );
  taller.poner(
    x.id === 'caja' ? cromo : laca,
    new CylinderGeometry(x.r, x.r, x.casco - 0.012, 64, 1, true),
    en(new Vector3(0, -x.casco / 2, 0)),
  );
  for (const y of [0, -x.casco]) {
    // El parche va un poco hundido dentro del aro.
    taller.poner(
      parche,
      new CylinderGeometry(x.r - 0.001, x.r - 0.001, 0.002, 64),
      en(new Vector3(0, y, 0)),
    );
    const aro = new LatheGeometry(
      [
        new Vector2(x.r + 0.001, -0.014),
        new Vector2(x.r + 0.009, -0.014),
        new Vector2(x.r + 0.009, -0.009),
        new Vector2(x.r + 0.005, -0.006),
        new Vector2(x.r + 0.005, 0.009),
        new Vector2(x.r + 0.007, 0.011),
        new Vector2(x.r + 0.003, 0.013),
        new Vector2(x.r + 0.001, 0.009),
        new Vector2(x.r + 0.001, -0.014),
      ],
      72,
    );
    taller.poner(
      cromo,
      aro,
      en(new Vector3(0, y, 0), y < 0 ? new Euler(Math.PI, 0, 0) : undefined),
    );
  }
  const cuantos = x.r > 0.17 ? 8 : 6;
  for (let i = 0; i < cuantos; i++) {
    const a = ((i + 0.5) / cuantos) * Math.PI * 2;
    const lugar = (y: number) =>
      new Vector3(Math.cos(a) * (x.r + 0.013), y, Math.sin(a) * (x.r + 0.013));
    taller.poner(
      cromo,
      new CylinderGeometry(0.0028, 0.0028, x.casco + 0.012, 8),
      en(lugar(-x.casco / 2)),
    );
    for (const y of x.casco > 0.15 ? [-0.055, -x.casco + 0.055] : [-x.casco / 2])
      taller.poner(cromo, new CylinderGeometry(0.0075, 0.0075, 0.045, 12), en(lugar(y)));
  }
}

/** Base de tres patas que baja desde `arriba` hasta el piso. */
function tripode(
  taller: Taller,
  cromo: Material,
  goma: Material,
  arriba: Vector3,
  abre: number,
  gira: number,
): void {
  const nudo = Math.min(0.36, arriba.y * 0.6);
  taller.tubo(cromo, arriba, new Vector3(arriba.x, 0.1, arriba.z), 0.011);
  taller.tubo(
    cromo,
    new Vector3(arriba.x, nudo + 0.02, arriba.z),
    new Vector3(arriba.x, nudo - 0.02, arriba.z),
    0.018,
  );
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + gira;
    const pie = new Vector3(arriba.x + Math.cos(a) * abre, 0.012, arriba.z + Math.sin(a) * abre);
    taller.tubo(cromo, new Vector3(arriba.x, nudo, arriba.z), pie, 0.007);
    // Tirante: del pie del poste a media pata.
    const media = new Vector3(arriba.x, nudo, arriba.z).lerp(pie, 0.55);
    taller.tubo(cromo, new Vector3(arriba.x, 0.11, arriba.z), media, 0.005);
    taller.poner(goma, new SphereGeometry(0.014, 12, 10), new Matrix4().setPosition(pie));
  }
}

/** Radio de la tarima de fábrica; con un kit grande se agranda. */
export const RADIO_TARIMA = 1.28;

/** La tarima redonda con su filo de neón. Devuelve también el filo, que late con el bombo. */
export function armarTarima(): { grupo: Group; filo: MeshStandardMaterial } {
  const grupo = new Group();
  const r = RADIO_TARIMA;
  const tapete = lienzo(1024, 1024, (c) => {
    const azar = sorteo(3);
    c.fillStyle = '#17141d';
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 60000; i++) {
      const v = 18 + azar() * 22;
      c.fillStyle = `rgba(${v + 4},${v},${v + 10},0.6)`;
      c.fillRect(azar() * 1024, azar() * 1024, 2, 2);
    }
    c.strokeStyle = 'rgba(255,159,28,0.22)';
    for (const [radio, w] of [
      [440, 5],
      [424, 2],
      [250, 2],
    ] as const) {
      c.lineWidth = w;
      c.beginPath();
      c.arc(512, 512, radio, 0, Math.PI * 2);
      c.stroke();
    }
  });
  tapete.colorSpace = SRGBColorSpace;
  const tapa = new Mesh(
    new CircleGeometry(r, 96).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({ map: tapete, roughness: 0.88, metalness: 0 }),
  );
  tapa.receiveShadow = true;
  const canto = new Mesh(
    new CylinderGeometry(r, r - 0.03, 0.07, 96, 1, true).translate(0, -0.035, 0),
    new MeshStandardMaterial({ color: 0x1b1922, metalness: 0.8, roughness: 0.35 }),
  );
  const filo = new MeshStandardMaterial({
    color: 0x000000,
    emissive: 0xff9f1c,
    emissiveIntensity: 0.9,
  });
  const borde = new Mesh(new TorusGeometry(r, 0.006, 10, 128).rotateX(Math.PI / 2), filo);
  grupo.add(tapa, canto, borde);
  return { grupo, filo };
}
