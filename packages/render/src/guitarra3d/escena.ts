import {
  CLAVE_AFINACION,
  acordesDeGuitarra,
  afinacionSegun,
  asignarTrastes,
  beatGrid,
  conTecnicas,
} from '@impromptu/core';
import type {
  AfinacionesElegidas,
  ConfigGuitarra,
  InstrumentoCuerdas,
  NoteEvent,
  Take,
  Tecnica,
} from '@impromptu/core';
import type { Object3D } from 'three';
import {
  ACESFilmicToneMapping,
  AmbientLight,
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  FogExp2,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  LinearFilter,
  PointLight,
  RingGeometry,
  Scene,
  Shape,
  SRGBColorSpace,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  Raycaster,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { COLOR_CUERDA } from '../instrumentos';
import { rasgueos } from '../rasgueo';
import { destacado, golpeActual, marcarRepetidos } from './rasgueos3d';
import type { Rasgueo3D } from './rasgueos3d';
import { PanelAcordes, lugarPanel } from './panel';
import { planearMano } from './dedos3d';
import type { PlanMano } from './dedos3d';
import { CRISTAL, cargarMano, materialMano, vestirMano } from '../mano/modelo';
import { ManoGuitarra } from './mano3d';
import { ManoPulsa, planearPulsos } from './pulsa3d';
import type { Pulso } from './pulsa3d';
import type { MaterialMano } from '../mano/modelo';
import { Pintura } from './pintura';
import type { PiezasPintadas } from './pintura';
import { presencia } from './presencia';
import { aperturaEn, focoEn, zonasCamara } from './zonas';
import type { ZonaCamara } from './zonas';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as clonarConHuesos } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { alinear } from './alinear';
import { leerRecorridos, puntoCuerda, radioCuerda, trazoCuerda, tuboCuerda } from './cuerdas';
import type { Recorridos } from './cuerdas';
import { espacio } from './espacio';
import { estudio } from './estudio';
import { madera as crearMadera } from './madera';
import { desplazamientoBend, nombreTecnica, suave, tramoSlide } from './tecnicas3d';
import { ponerNeon } from './neon';
import { PasoEscena } from './pasoEscena';
import { Ritmo } from './ritmo';
import type { Neon } from './neon';
import {
  ANCHOS_REALES,
  ESCALA,
  GRUESO_CEJUELA,
  MARCAS,
  TRASTES,
  anchoEn,
  centroTraste,
  cuerdaZ,
  posicionNota,
  trasteX,
} from './geometria';
import type { Anchos } from './geometria';
import { MODELOS_GUITARRA, MODELO_DE, medidaDe } from './modelos';
import { ManoRasguea, planearPasadas } from './rasguea3d';
import type { Pasada } from './rasguea3d';
import type { ModeloGuitarra } from './modelos';

/**
 * Vista 3D de guitarra, bajo y ukelele (pedido 63, como Whammy con cámara y modelo propios): la guitarra
 * vista desde una cámara a elegir, las notas cayendo hasta su traste y cuerda, y la cuerda que
 * suena encendida en neón. Mientras llegan los modelos reales (P25), la guitarra es provisional,
 * armada por código.
 */
export type CamaraGuitarra = 'baja' | 'frente' | 'arriba';

/** Encuadre manual (solo pruebas): posición, punto al que mira, campo de visión y "arriba". */
interface AjusteCamara {
  pos: [number, number, number];
  mira: [number, number, number];
  fov?: number;
  arriba?: [number, number, number];
  entorno?: number;
  exposicion?: number;
  /** Puntos rojos donde la escena pone cada traste de cada cuerda (para comparar con el modelo). */
  guias?: boolean;
  /** Oculta notas y vibraciones (para medir el modelo sin que tapen). */
  sinNotas?: boolean;
}

export interface OpcionesGuitarra3D {
  width: number;
  height: number;
  resolution?: number;
  /** En pantalla y en tiempo real: baja la calidad si el equipo no alcanza a ir fluido. */
  enVivo?: boolean;
}

/** Segundos que se ve una nota antes de llegar. */
const VENTANA = 2.2;
/** Altura (m) desde la que cae una nota al comienzo de la ventana. */
const ALTURA_CAIDA = 0.32;
const MAX_NOTAS = 96;
/** Reflejo del estudio por omisión (cada modelo puede pedir otro). */
const ENTORNO = 0.9;
/** Segundos que dura la intro de cámara. */
const INTRO = 3.2;
/** Segundos entre que la cámara llega y suena la primera nota: se ve la guitarra quieta y caer. */
const RESPIRO = 1.4;
/** Desde aquí (s antes de sonar) una nota que cae crece y muestra su número. */
const CERCA = 1;
/** Desde aquí una nota lleva número aunque otra de su cuerda llegue antes (0-1-0 rápido). */
const YA_VIENE = 0.4;
/** Puntos a lo largo de la cinta de una técnica. */
const SEG_CINTA = 24;
const BLANCO = new Color(0xffffff);
/** Puntos a lo largo de la banda de vibración de una cuerda. */
const SEG_VIBRA = 48;

interface NotaVisible {
  disco: Mesh<BufferGeometry, MeshStandardMaterial>;
  numero: Sprite;
  estela: Mesh<BoxGeometry, MeshBasicMaterial>;
  anillo: Mesh<RingGeometry, MeshBasicMaterial>;
  /** Nombre de la técnica (bend, slide, hammer, pull, tap) sobre la nota. */
  etiqueta: Sprite;
  /** Cinta de la técnica: arco del ligado, riel del slide o flecha del bend. */
  cinta: Mesh<BufferGeometry, MeshBasicMaterial>;
}

interface NotaCuerda {
  start: number;
  end: number;
  cuerda: number;
  traste: number;
  tecnica?: Tecnica;
  /** Semitonos que sube el bend. */
  bend?: number;
  /** Traste de la nota anterior en la misma cuerda (de donde viene un slide o un ligado). */
  desde?: number;
  /** Traste al que se desliza esta nota al terminar (la siguiente es un slide). */
  hacia?: number;
  /** Cuándo empieza la nota a la que se desliza. */
  llega?: number;
  /** Golpe de rasgueo al que pertenece (índice en `golpes`). */
  golpe?: number;
  /** Técnicas y acordes: la ficha se queda mientras suenan; las sueltas se van pronto. */
  fija: boolean;
  /** La nota que sigue en la misma cuerda (le quita el lugar a esta). */
  siguiente?: NotaCuerda;
}

export class Guitarra3D {
  readonly canvas: HTMLCanvasElement;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(38, 16 / 9, 0.01, 20);
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly guitarra = new Group();
  /** Piezas de la guitarra provisional (se esconden con un modelo real). */
  private readonly piezas = new Group();
  /** El modelo real elegido, ya alineado a las medidas de la escena. */
  private modelo: Object3D | null = null;
  /** Lo que se eligió en Ajustes (null: la sencilla); el bajo y el ukelele traen su propio modelo. */
  private elegido: ModeloGuitarra['id'] | null = null;
  private modeloId: ModeloGuitarra['id'] | null = null;
  private readonly modelos = new Map<string, ModeloListo>();
  /**
   * Forma de las notas: ficha para las pisadas y aro para las cuerdas al aire. Del ancho que hay
   * entre dos cuerdas: más grandes, en un acorde se tapaban entre sí (Jacobo, 2026-12-23).
   */
  private readonly ficha = new CylinderGeometry(0.0043, 0.0043, 0.0025, 28);
  private readonly aro = new TorusGeometry(0.004, 0.0009, 12, 36).rotateX(Math.PI / 2);
  /** Ancho del mástil con el que se reparten las cuerdas (el del modelo, si hay uno). */
  private anchos: Anchos = ANCHOS_REALES;
  private cuerdas: Mesh<BufferGeometry, MeshStandardMaterial>[] = [];
  /** Banda de vibración de cada cuerda (del traste pisado al puente). */
  private vibraciones: Mesh<BufferGeometry, MeshBasicMaterial>[] = [];
  private colores: ConfigGuitarra = {};
  private pintura: Pintura | null = null;
  private readonly vidrios: MaterialMano[] = [];
  private toma: Take | null = null;
  private afinaciones: AfinacionesElegidas = {};
  private instrumento: InstrumentoCuerdas = 'guitar';
  private numCuerdas = 6;
  private notas: NotaCuerda[] = [];
  /** Rasgueos de la guitarra y sus flechas junto al mástil. */
  private golpes: Rasgueo3D[] = [];
  private readonly flechas: Sprite[] = [];
  private verFlechas = true;
  private readonly visibles: NotaVisible[] = [];
  private readonly texturasNumero = new Map<number, CanvasTexture>();
  private readonly texturasEtiqueta = new Map<string, CanvasTexture>();
  private camara: CamaraGuitarra = 'baja';
  private intro = true;
  /** Borde de neón del cuerpo (Whammy). */
  private neon: Neon = { fuerza: { value: 1 } };
  /** Mano translúcida que pisa (Whammy): se baja solo si se pide. */
  private mano: Group | null = null;
  private manoPedida = false;
  private cargandoMano = false;
  private base = '';
  private manoQueToca: ManoGuitarra | null = null;
  /** Qué dedo pisa cada nota y dónde va la mano, para toda la pieza. */
  private planMano: PlanMano | null = null;
  /** La derecha, que entra sobre el mástil en el tapping, y sus dedos. */
  private manoTapping: ManoGuitarra | null = null;
  private planTapping: PlanMano | null = null;
  /** La derecha del bajo, que pulsa con índice y medio. */
  private manoPulsa: ManoPulsa | null = null;
  private pulsos: Pulso[] = [];
  /** La derecha del ukelele, que rasguea. */
  private manoRasguea: ManoRasguea | null = null;
  private pasadas: Pasada[] = [];
  /** Púa translúcida: va a la cuerda que se pulsa y la cruza en cada golpe (con la mano). */
  private pua: Mesh | null = null;
  private puaZ = 0;
  private puaCuerda = 3;
  private puaGolpe = -10;
  private puaSentido = 1;
  private tAnterior = 0;
  /** Cuadros de 60 fps desde el anterior (ver `render`). */
  private pasos = 1;
  private readonly pasoEscena: PasoEscena;
  private ritmo: Ritmo | null = null;
  private foco = 0.25;
  private zonas: ZonaCamara[] = [];
  /** Segundos antes del inicio de la pieza que ocupa la intro. */
  private antes = 0;
  /** Acorde y tablatura, dibujados encima del cuadro ya terminado. */
  private readonly panel = new PanelAcordes();
  private readonly escenaPanel = new Scene();
  private readonly camaraPanel = new OrthographicCamera(0, 1, 0, -1, -1, 1);
  private readonly hojaPanel: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private verPanel = true;
  /** Por dónde van las cuerdas del modelo (vacío: rectas, como en la Sencilla). */
  private recorridos: Recorridos = [];
  private guias: { grupo: Group; anchos: Anchos } | null = null;

  private constructor(opts: OpcionesGuitarra3D) {
    this.renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(opts.resolution ?? Math.min(1.5, globalThis.devicePixelRatio || 1));
    this.renderer.setSize(opts.width, opts.height, false);
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.canvas = this.renderer.domElement;

    this.scene.background = new Color(0x0d0718);
    this.scene.fog = new FogExp2(0x0d0718, 0.55);
    // Reflejos de estudio en la laca, el metal y la madera (como Whammy): sin un entorno, los
    // modelos de material realista se ven casi negros.
    this.scene.environment = estudio(this.renderer);
    this.scene.environmentIntensity = ENTORNO;
    this.scene.add(new AmbientLight(0x7a6cff, 0.35));
    const sol = new DirectionalLight(0xfff1dd, 1.3);
    sol.position.set(0.6, 1.2, 0.8);
    this.scene.add(sol);
    const neon = new PointLight(0xff4fd8, 0.02, 1.2);
    neon.position.set(0.25, 0.18, -0.2);
    this.scene.add(neon);
    const cian = new PointLight(0x2ee6ff, 0.015, 1.2);
    cian.position.set(0.1, 0.15, 0.25);
    this.scene.add(cian);
    // Luces de borde por detrás (neón cian y magenta, como Whammy): recortan la guitarra contra el
    // espacio, sobre todo la negra, que si no se pierde en el fondo.
    const bordeCian = new DirectionalLight(0x2ee6ff, 0.75);
    bordeCian.position.set(-0.6, -0.3, -1);
    this.scene.add(bordeCian);
    const bordeMagenta = new DirectionalLight(0xff4fd8, 0.5);
    bordeMagenta.position.set(1.2, 0.2, -0.8);
    this.scene.add(bordeMagenta);

    this.scene.add(this.guitarra);
    this.scene.add(espacio());
    this.construirProvisional();
    ponerNeon(this.piezas, this.guitarra, this.neon);

    this.composer = new EffectComposer(this.renderer);
    // Con suavizado propio: al pasar por el brillo se perdía y los trastes salían con dientes.
    this.pasoEscena = new PasoEscena(this.scene, this.camera);
    this.composer.addPass(this.pasoEscena);
    if (opts.enVivo) this.ritmo = new Ritmo();
    this.bloom = new UnrealBloomPass(new Vector2(opts.width, opts.height), 0.5, 0.35, 0.97);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.hojaPanel = new Mesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({ transparent: true, depthTest: false, toneMapped: false }),
    );
    this.escenaPanel.add(this.hojaPanel);
    this.resize(opts.width, opts.height);
  }

  static async create(opts: OpcionesGuitarra3D): Promise<Guitarra3D> {
    return new Guitarra3D(opts);
  }

  /** Las afinaciones elegidas: recalcula cuerdas y trastes de la pieza si cambia la suya. */
  setAfinacion(elegidas: AfinacionesElegidas): void {
    const clave = CLAVE_AFINACION[this.instrumento];
    const cambia = this.afinaciones[clave] !== elegidas[clave];
    this.afinaciones = elegidas;
    if (this.toma && cambia) this.setTake(this.toma);
  }

  /** Las notas con cuerda y traste de la toma, y con ellas el instrumento que se ve. */
  setTake(take: Take | null): void {
    this.toma = take;
    const instrumento =
      (['bass', 'ukulele'] as const).find((i) => take?.tracks.some((t) => t.instrument === i)) ??
      'guitar';
    const bajo = instrumento === 'bass';
    const cuerdas = instrumento === 'guitar' ? 6 : 4;
    if (instrumento !== this.instrumento) {
      this.instrumento = instrumento;
      this.numCuerdas = cuerdas;
      this.construirProvisional();
      ponerNeon(this.piezas, this.guitarra, this.neon);
      if (this.base) void this.setModelo(this.elegido, this.base);
    }
    // Las piezas de demostración, las grabadas con el teclado y las del audio traen solo la altura:
    // la cuerda y el traste se calculan como en la vista 2D (las puestas a mano se respetan). Sin
    // esto la vista 3D no mostraba ninguna nota ni encendía cuerdas (Jacobo, 2026-12-20).
    const propias = (take?.tracks ?? []).filter((t) => t.instrument === instrumento);
    const fuente =
      propias.length > 0 ? propias : (take?.tracks ?? []).filter((t) => t.instrument !== 'drums');
    const afinacion = afinacionSegun(instrumento, this.afinaciones);
    const originales = fuente.flatMap((t) => t.notes as NoteEvent[]);
    const conTraste = conTecnicas(asignarTrastes(originales, afinacion));
    const pulsos = take ? beatGrid(take.tempoMap, take.timeSignature, take.duration + 2) : [];
    const golpes = bajo ? [] : rasgueos(conTraste, pulsos);
    const golpeDe = new Map(golpes.flatMap((g, i) => g.ids.map((id) => [id, i] as const)));
    const lista: NotaCuerda[] = [];
    for (const n of conTraste) {
      if (n.string === undefined || n.fret === undefined) continue;
      lista.push({
        start: n.start,
        end: n.end,
        cuerda: n.string,
        traste: n.fret,
        fija: n.tecnica !== undefined || golpeDe.has(n.id),
        ...(n.tecnica ? { tecnica: n.tecnica } : {}),
        ...(n.bend !== undefined ? { bend: n.bend } : {}),
        ...(golpeDe.has(n.id) ? { golpe: golpeDe.get(n.id)! } : {}),
      });
    }
    lista.sort((a, b) => a.start - b.start);
    // Slides y ligados vienen de la nota anterior en la misma cuerda (así los marca conTecnicas).
    const ultima = new Map<number, NotaCuerda>();
    for (const n of lista) {
      const previa = ultima.get(n.cuerda);
      if (previa) previa.siguiente = n;
      if (previa && n.tecnica && n.tecnica !== 'bend' && n.tecnica !== 'tap') {
        n.desde = previa.traste;
        if (n.tecnica.startsWith('slide')) {
          previa.hacia = n.traste;
          previa.llega = n.start;
          previa.fija = true;
        }
      }
      ultima.set(n.cuerda, n);
    }
    this.notas = lista;
    this.golpes = marcarRepetidos(
      golpes.map((g, i) => ({ ...g, notas: lista.filter((n) => n.golpe === i) })),
    );
    this.zonas = zonasCamara(
      lista.map((n) => ({
        start: n.start,
        x: centroTraste(n.traste),
        alAire: n.traste === 0,
        tap: n.tecnica === 'tap',
      })),
    );
    this.antes = Math.max(0, INTRO + RESPIRO - (lista[0]?.start ?? INTRO + RESPIRO));
    const acordes = bajo ? [] : acordesDeGuitarra(conTraste, afinacion, pulsos);
    const medida = medidaDe(instrumento);
    this.planMano = planearMano(lista, acordes, 'izquierda', medida);
    this.planTapping = planearMano(lista, [], 'derecha', medida);
    this.pulsos = bajo ? planearPulsos(lista) : [];
    this.pasadas = instrumento === 'ukulele' ? planearPasadas(lista, golpes) : [];
    this.panel.setDatos({
      cuerdas,
      soloTablatura: bajo,
      afinacion,
      notas: lista,
      acordes,
      golpes: this.golpes,
      compases: pulsos.filter((b) => b.beat === 1).map((b) => b.time),
    });
  }

  /**
   * Cambia la guitarra por un modelo real (P25) o vuelve a la provisional (null). `base` es la
   * dirección donde se sirven los modelos (`…/modelos3d/`).
   */
  async setModelo(elegido: ModeloGuitarra['id'] | null, base: string): Promise<void> {
    this.elegido = elegido;
    const propio = MODELO_DE[this.instrumento];
    const id = propio?.id ?? elegido;
    this.modeloId = id;
    this.base = base;
    if (this.manoPedida && !this.mano) void this.setMano(true);
    const info = propio ?? MODELOS_GUITARRA.find((m) => m.id === id);
    let cargado: ModeloListo | null = null;
    if (info) {
      cargado = this.modelos.get(info.id) ?? null;
      if (!cargado) {
        const gltf = await new GLTFLoader().loadAsync(
          `${base}${info.id}/${info.archivo ?? 'guitarra.gltf'}`,
        );
        const { obj, anchos, pintura } = this.alinearModelo(gltf.scene, info);
        cargado = { obj, anchos, pintura, recorridos: leerRecorridos(obj) };
        if (info.marcas !== undefined) ponerMarcas(obj, anchos, info.marcas);
        if (info.sinCejuela) ponerCejuela(obj, anchos, cargado.recorridos);
        if (info.poste) {
          const poste = new Mesh(
            new CylinderGeometry(0.0068, 0.0068, 0.0042, 28),
            new MeshStandardMaterial({ color: 0xb4b4ba, metalness: 0.6, roughness: 0.45 }),
          );
          poste.position.set(...info.poste);
          poste.rotation.z = 0.12; // la pala va inclinada hacia atrás
          obj.add(poste);
        }
        ponerNeon(cargado.obj, this.guitarra, this.neon);
        this.modelos.set(info.id, cargado);
      }
    }
    const nuevo = cargado?.obj ?? null;
    // Pudo cambiar de elección mientras bajaba.
    if (this.modeloId !== id) return;
    if (this.modelo) this.guitarra.remove(this.modelo);
    this.modelo = nuevo;
    this.pintura = cargado?.pintura ?? null;
    this.pintura?.aplicar(this.colores);
    if (nuevo) this.guitarra.add(nuevo);
    this.piezas.visible = !nuevo;
    this.scene.environmentIntensity = info?.entorno ?? ENTORNO;
    this.anchos = cargado?.anchos ?? ANCHOS_REALES;
    this.recorridos = cargado?.recorridos ?? [];
    this.construirCuerdas();
  }

  /** Lleva el modelo a las medidas de la escena (mástil en +x, cara en +y, cejuela en 0). */
  private alinearModelo(
    escena: Object3D,
    info: ModeloGuitarra,
  ): { obj: Object3D; anchos: Anchos; pintura: Pintura } {
    const deTextura = new Pintura(info.pintura ?? null);
    let pintura = deTextura;
    for (const nombre of info.ocultar ?? []) {
      const pieza = escena.getObjectByName(nombre);
      if (pieza) pieza.visible = false;
    }
    // Algunos modelos (la Negra) traen rugosidad 0 multiplicando su textura de rugosidad: toda la
    // guitarra queda espejo y refleja las luces del estudio (el brillo que vio Jacobo). Se usa la
    // textura tal cual.
    escena.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        const std = mat as MeshStandardMaterial;
        if (std.isMeshStandardMaterial && std.roughnessMap && std.roughness < 0.05)
          std.roughness = 1;
        // El metal pulido como espejo (las clavijas de la Azul, en su textura) concentra la luz en un
        // punto que el brillo convierte en estrella: se le pone un piso a la rugosidad, más alto en
        // el metal (de cerca, una paleta plana de cara a la luz deslumbraba entera).
        if (std.isMeshStandardMaterial && std.roughnessMap)
          std.onBeforeCompile = (sh) => {
            sh.fragmentShader = sh.fragmentShader.replace(
              '#include <metalnessmap_fragment>',
              '#include <metalnessmap_fragment>\n' +
                'roughnessFactor = max(roughnessFactor, mix(0.24, 0.58, metalnessFactor));',
            );
            deTextura.sumar(sh);
          };
      }
    });
    escena.updateMatrixWorld(true);
    // Los modelos preparados (`scripts/guitarras3d/hornear.py`) ya vienen acomodados a la escala de
    // la escena y traen puntos en la cejuela, cada traste y los bordes del diapasón: no hay que
    // adivinar nada.
    const ref = (nombre: string) => escena.getObjectByName(nombre)?.getWorldPosition(new Vector3());
    const [a0, g0, a12, g12] = ['00_agudo', '00_grave', '12_agudo', '12_grave'].map((n) =>
      ref(`Impromptu_borde_${n}`),
    );
    if (a0 && g0 && a12 && g12) {
      const w0 = a0.distanceTo(g0);
      const w12 = a12.distanceTo(g12);
      if (info.pintar) {
        const { cuerpo, veta } = info.pintar;
        pintura = new Pintura(
          null,
          info.porNombre ? pintarPorNombre(escena, cuerpo, veta) : pintarPorForma(escena, cuerpo),
        );
      }
      return {
        obj: escena,
        pintura,
        anchos: [w0, w0 + ((w12 - w0) * trasteX(TRASTES)) / trasteX(12)],
      };
    }
    // Un modelo nuevo, sin preparar: alineación automática (aproximada; ver scripts/guitarras3d).
    const puntos: number[] = [];
    const v = new Vector3();
    escena.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh || !visibleHastaArriba(m)) return;
      const pos = m.geometry.getAttribute('position');
      const paso = Math.max(1, Math.floor(pos.count / 20000));
      for (let i = 0; i < pos.count; i += paso) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        puntos.push(v.x, v.y, v.z);
      }
    });
    const a = alinear(puntos, {
      largo: info.largo,
      cejuela: info.cejuela,
      ...(info.frente ? { frente: info.frente } : {}),
      ...(info.trasteUnion ? { trasteUnion: info.trasteUnion } : {}),
    });
    const rot = new Matrix4().set(
      a.x[0],
      a.x[1],
      a.x[2],
      0,
      a.y[0],
      a.y[1],
      a.y[2],
      0,
      a.z[0],
      a.z[1],
      a.z[2],
      0,
      0,
      0,
      0,
      1,
    );
    const matriz = new Matrix4()
      .makeTranslation(a.desplazamiento[0], a.desplazamiento[1], a.desplazamiento[2])
      .multiply(new Matrix4().makeScale(a.escala, a.escala, a.escala))
      .multiply(rot);
    // Solo para calibrar los modelos (scripts de medición): la matriz con que se acomodó cada uno antes de la
    // calibración (`scripts/guitarras3d/`).
    const g = globalThis as { __medirGuitarra?: Record<string, number[]> };
    if (g.__medirGuitarra) g.__medirGuitarra[info.id] = [...matriz.elements];
    const envoltura = new Group();
    envoltura.matrixAutoUpdate = false;
    envoltura.matrix.copy(matriz);
    envoltura.add(escena);
    if (info.pintar) pintura = new Pintura(null, pintarPorForma(envoltura, info.pintar.cuerpo));
    return { obj: envoltura, anchos: a.anchos, pintura };
  }

  /** Colores a gusto: cuerpo, golpeador, mástil, diapasón, herrajes y el cristal de la mano. */
  setColores(c: ConfigGuitarra): void {
    this.colores = c;
    this.pintura?.aplicar(c);
    for (const v of this.vidrios) {
      v.cristal.color.set(c.mano ?? CRISTAL);
      v.cristal.emissive.set(c.mano ?? CRISTAL);
    }
  }

  setCamara(c: CamaraGuitarra): void {
    this.camara = c;
  }

  /** Intro de cámara: al empezar la pieza, la cámara llega desde lejos (como Whammy). */
  setIntro(on: boolean): void {
    this.intro = on;
  }

  /** Borde de neón en el contorno del cuerpo (como Whammy). */
  setNeon(on: boolean): void {
    this.neon.fuerza.value = on ? 1 : 0;
  }

  /** Flechas de rasgueo (abajo o arriba): en la tablatura o, sin panel, junto al mástil. */
  setRasgueos(on: boolean): void {
    this.verFlechas = on;
    this.panel.verFlechas = on;
  }

  /** Acorde y tablatura al lado (abajo en vertical). */
  setPanel(on: boolean): void {
    this.verPanel = on;
  }

  /** Segundos que la intro necesita antes del inicio de la pieza: el reloj arranca en `-entrada`. */
  get entrada(): number {
    return this.intro ? this.antes : 0;
  }

  /**
   * Mano translúcida (como Whammy, "la mano invisible si uno la pone"): la izquierda, con cada dedo
   * doblado hasta la cuerda y el traste que pisa (`dedos3d.ts` decide el dedo, `mano3d.ts` lo mueve).
   * Modelo "Rigged hand" de Elena FF (CC BY-SA 4.0).
   */
  async setMano(on: boolean): Promise<void> {
    this.manoPedida = on;
    if (on && !this.mano && this.base && !this.cargandoMano) {
      this.cargandoMano = true;
      const escena = await cargarMano(this.base).finally(() => (this.cargandoMano = false));
      this.mano = new Group();
      const vestida = (raiz: Object3D): [Group, MaterialMano] => {
        const vidrio = materialMano(CRISTAL);
        this.vidrios.push(vidrio);
        vestirMano(raiz, vidrio);
        const dedos = new Group();
        dedos.add(raiz);
        this.mano!.add(dedos);
        return [dedos, vidrio];
      };
      // La copia va antes de vestirla: cada mano lleva su esqueleto y su cristal.
      const otra = clonarConHuesos(escena);
      const tercera = clonarConHuesos(escena);
      this.manoQueToca = new ManoGuitarra(...vestida(escena), 'izquierda');
      this.manoTapping = new ManoGuitarra(...vestida(otra), 'derecha');
      const derecha = vestida(tercera);
      this.manoPulsa = new ManoPulsa(...derecha);
      this.manoRasguea = new ManoRasguea(...derecha);
      this.scene.add(this.mano);
      this.setColores(this.colores);
      this.pua = this.crearPua(
        new MeshStandardMaterial({
          color: 0x9fe8ff,
          emissive: 0x2ee6ff,
          emissiveIntensity: 0.25,
          roughness: 0.5,
          transparent: true,
          opacity: 0.4,
          depthWrite: false,
          side: 2,
        }),
      );
      this.scene.add(this.pua);
    }
    if (this.mano) this.mano.visible = this.manoPedida;
    if (this.pua) this.pua.visible = this.manoPedida;
  }

  /** Púa de 28 × 26 mm (tamaño real), con la punta hacia la cuerda y la cara contra ella. */
  private crearPua(material: MeshStandardMaterial): Mesh {
    const f = new Shape();
    f.moveTo(0, 0);
    f.bezierCurveTo(0.008, 0.004, 0.013, 0.014, 0.013, 0.021);
    f.bezierCurveTo(0.013, 0.03, -0.013, 0.03, -0.013, 0.021);
    f.bezierCurveTo(-0.013, 0.014, -0.008, 0.004, 0, 0);
    const geo = new ExtrudeGeometry(f, { depth: 0.0008, bevelEnabled: false });
    geo.translate(0, 0, -0.0004);
    const pua = new Mesh(geo, material);
    pua.frustumCulled = false;
    pua.visible = false;
    return pua;
  }

  private moverPua(t: number): void {
    const pua = this.pua;
    if (!pua || !this.manoPedida) return;
    // En el tapping la derecha está en el mástil: la púa se va con ella.
    // El bajo y el ukelele se tocan con los dedos.
    const queda = this.instrumento === 'guitar' ? 1 - (this.manoTapping?.presente ?? 0) : 0;
    pua.visible = queda > 0.02;
    (pua.material as MeshStandardMaterial).opacity = 0.4 * queda;
    if (!pua.visible) return;
    // Entre las dos pastillas, donde se pulsa de verdad.
    const x = ESCALA - 0.1;
    const objetivo = cuerdaZ(this.puaCuerda, this.numCuerdas, x, this.anchos);
    const g = Math.min(1, Math.max(0, (t - this.puaGolpe) / 0.12));
    // Antes del golpe espera a un lado de la cuerda; al pulsar la cruza (abajo o arriba, alternado).
    const cruce = (0.5 - suave(g)) * 0.009 * this.puaSentido;
    this.puaZ += (objetivo - this.puaZ) * this.seguir(0.3);
    const hunde = Math.sin(Math.PI * g) * 0.002;
    pua.position.set(x, 0.0035 - hunde, this.puaZ + cruce);
    // Inclinada hacia el puente, como se sostiene, y girando un poco al cruzar.
    pua.rotation.set(0, 0, -0.35 + cruce * 20);
  }

  private moverMano(t: number): void {
    if (!this.mano?.visible || !this.manoQueToca || !this.planMano) return;
    const medida = medidaDe(this.instrumento);
    this.mano.scale.setScalar(medida);
    const marco = {
      cuerdas: this.numCuerdas,
      anchos: this.anchos,
      medida,
      corrimiento: (i: number, u: number) => this.corrimiento(this.notas[i]!, u),
    };
    this.manoQueToca.actualizar(this.planMano, t, marco);
    if (this.planTapping) this.manoTapping?.actualizar(this.planTapping, t, marco);
    // Las dos comparten el modelo: pulsa el bajo o rasguea el ukelele.
    const libre = 1 - (this.manoTapping?.presente ?? 0);
    if (this.instrumento === 'ukulele') this.manoRasguea?.actualizar(this.pasadas, t, marco, libre);
    else this.manoPulsa?.actualizar(this.pulsos, t, marco, libre);
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloom.setSize(w, h);
    this.camera.aspect = w / h;
    // En vertical se ve más alto (todo el mástil y el cuerpo abajo, como en Whammy).
    this.camera.fov = w < h ? 38 : 30;
    this.camera.updateProjectionMatrix();
  }

  /** Fracción del camino que se recorre ahora si a 60 fps se recorre `k` por cuadro. */
  private seguir(k: number): number {
    return 1 - Math.pow(1 - k, this.pasos);
  }

  render(t: number): void {
    // Cuántos cuadros de 60 fps pasaron: así la cámara, la mano y la púa se mueven igual en
    // pantalla que en el video exportado (a 30 fps). Un salto o un rebobinado se toma como un
    // paso largo, para que lleguen enseguida.
    const dt = t - this.tAnterior;
    this.pasos = dt > 0 && dt < 0.5 ? dt * 60 : 30;
    this.tAnterior = t;
    this.actualizarNotas(t);
    this.moverMano(t);
    this.moverPua(t);
    this.colocarCamara(t);
    if (this.ritmo) this.pasoEscena.suavizado = this.ritmo.suavizado(t, performance.now());
    this.composer.render();
    this.dibujarPanel(t);
  }

  /** Cuánto de la intro va, de 0 a 1 (1 si no hay o ya pasó). */
  private avanceIntro(t: number): number {
    if (!this.intro) return 1;
    return suave(Math.max(0, Math.min(1, (t + this.antes) / INTRO)));
  }

  private dibujarPanel(t: number): void {
    // Aparece al final de la intro: primero se ve la guitarra sola.
    const alfa = Math.max(0, (this.avanceIntro(t) - 0.8) / 0.2);
    if (!this.verPanel || alfa === 0 || this.panel.vacio) return;
    const ancho = this.renderer.domElement.width;
    const alto = this.renderer.domElement.height;
    const c = lugarPanel(this.camera.aspect, this.camara);
    const material = this.hojaPanel.material;
    if (this.panel.medir(ancho * c.w, alto * c.h) || !material.map) {
      material.map?.dispose();
      material.map = new CanvasTexture(this.panel.lienzo);
      material.map.colorSpace = SRGBColorSpace;
      material.map.generateMipmaps = false;
      material.map.minFilter = LinearFilter;
      material.needsUpdate = true;
    }
    this.panel.dibujar(t);
    material.map.needsUpdate = true;
    material.opacity = alfa;
    this.hojaPanel.scale.set(c.w, c.h, 1);
    this.hojaPanel.position.set(c.x + c.w / 2, -(c.y + c.h / 2), 0);
    this.renderer.setRenderTarget(null);
    this.renderer.autoClear = false;
    this.renderer.render(this.escenaPanel, this.camaraPanel);
    this.renderer.autoClear = true;
  }

  /** Corre la imagen para que el mástil quede en el espacio que deja libre el panel. */
  private hacerLugar(k: number): void {
    const ancho = this.renderer.domElement.width;
    const alto = this.renderer.domElement.height;
    if (!this.verPanel || this.panel.vacio) {
      this.camera.clearViewOffset();
      return;
    }
    const c = lugarPanel(this.camera.aspect, this.camara);
    const abajo = c.y > 0.5;
    const dx = abajo ? 0 : c.w * 0.42 * k;
    const dy = abajo ? c.h * 0.42 * k : 0;
    this.camera.setViewOffset(ancho, alto, dx * ancho, dy * alto, ancho, alto);
  }

  destroy(): void {
    this.pasoEscena.dispose();
    this.composer.dispose();
    this.ficha.dispose();
    this.aro.dispose();
    this.scene.environment?.dispose();
    this.hojaPanel.material.map?.dispose();
    this.hojaPanel.material.dispose();
    this.hojaPanel.geometry.dispose();
    this.renderer.dispose();
    for (const tex of this.texturasNumero.values()) tex.dispose();
    for (const tex of this.texturasEtiqueta.values()) tex.dispose();
  }

  // ---------------------------------------------------------------- guitarra provisional

  /** Mástil, trastes, marcas, cuerdas y un cuerpo sencillo, con las medidas de una de verdad. */
  private construirProvisional(): void {
    this.guitarra.clear();
    this.piezas.clear();
    this.guitarra.add(this.piezas);
    if (this.modelo) this.guitarra.add(this.modelo);
    const fin = trasteX(TRASTES) + 0.01;
    const madera = crearMadera(0x8f5c36, 0x4a2a16);
    const diapason = new Mesh(new BoxGeometry(fin + 0.012, 0.006, ANCHO_MEDIO), madera);
    diapason.position.set(fin / 2 - 0.006, -0.003, 0);
    this.piezas.add(diapason);
    // El mástil se ensancha hacia el cuerpo: dos tapas laterales en ángulo lo simulan.
    const brillo = (color: number) =>
      new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9 });
    for (const lado of [1, -1] as const) {
      const borde = new Mesh(
        new BoxGeometry(fin, 0.004, 0.0018),
        brillo(lado > 0 ? 0x2ee6ff : 0xff4fd8),
      );
      borde.position.set(fin / 2, -0.002, (lado * anchoEn(fin / 2)) / 2);
      borde.rotation.y = -lado * Math.atan((ANCHO_FINAL_MITAD - ANCHO_CEJUELA_MITAD) / fin);
      this.piezas.add(borde);
    }
    const metal = new MeshStandardMaterial({ color: 0xdedad2, metalness: 0.9, roughness: 0.25 });
    for (let f = 0; f <= TRASTES; f++) {
      const x = trasteX(f);
      const ancho = anchoEn(x);
      const alambre = new Mesh(
        new BoxGeometry(f === 0 ? 0.005 : 0.0024, 0.003, ancho),
        f === 0 ? new MeshStandardMaterial({ color: 0xf2ead8 }) : metal,
      );
      alambre.position.set(x, 0.0012, 0);
      this.piezas.add(alambre);
    }
    const punto = new MeshStandardMaterial({ color: 0x1a1410, roughness: 0.4 });
    for (const f of MARCAS) {
      const x = (trasteX(f - 1) + trasteX(f)) / 2;
      const zs = f === 12 ? [anchoEn(x) * 0.22, -anchoEn(x) * 0.22] : [0];
      for (const z of zs) {
        const marca = new Mesh(new CylinderGeometry(0.0032, 0.0032, 0.001, 20), punto);
        marca.position.set(x, 0.0002, z);
        this.piezas.add(marca);
      }
    }
    // Clavijero: una pala con forma (no un bloque), las seis clavijas en línea del lado de las
    // graves, con su poste y su llave de metal, y las cuerdas que siguen de la cejuela a cada poste
    // (Jacobo: "donde están las perillas para girar se ve muy falso").
    const clavijero = new Mesh(
      new ExtrudeGeometry(formaClavijero(), {
        depth: 0.011,
        bevelEnabled: true,
        bevelSize: 0.0015,
        bevelThickness: 0.0015,
        bevelSegments: 3,
        curveSegments: 24,
      }),
      madera,
    );
    clavijero.rotation.x = Math.PI / 2;
    clavijero.position.set(0, -0.0035, 0);
    this.piezas.add(clavijero);
    const cromo = new MeshStandardMaterial({ color: 0xcfccc6, metalness: 1, roughness: 0.32 });
    const poste = new CylinderGeometry(0.0035, 0.0038, 0.011, 20);
    const buje = new CylinderGeometry(0.0052, 0.0052, 0.002, 24);
    const eje = new CylinderGeometry(0.0012, 0.0012, 0.016, 10);
    eje.rotateX(Math.PI / 2);
    const llave = new SphereGeometry(0.0075, 20, 12);
    const cuerdasClavijero = Math.min(6, this.numCuerdas);
    for (let i = 0; i < cuerdasClavijero; i++) {
      // La cuerda más grave (la última) va al poste más cercano a la cejuela.
      const s = cuerdasClavijero - i;
      const x = -0.05 - i * 0.024;
      const z = -0.016 - i * 0.0012;
      const p = new Mesh(poste, cromo);
      p.position.set(x, 0.0035, z);
      const b = new Mesh(buje, cromo);
      b.position.set(x, -0.0015, z);
      // El eje sale por el borde de la pala y termina en la llave (aplanada, como las de verdad).
      const e = new Mesh(eje, cromo);
      e.position.set(x, -0.009, z - 0.02);
      const l = new Mesh(llave, cromo);
      l.scale.set(0.75, 0.35, 1.25);
      l.position.set(x, -0.009, z - 0.034);
      this.piezas.add(p, b, e, l);
      // Tramo de cuerda de la cejuela al poste.
      // Las piezas se dibujan del otro lado y al final se reflejan (ver `piezas.scale`).
      const z0 = -cuerdaZ(s, this.numCuerdas, 0, this.anchos);
      const largo = Math.hypot(x, z - z0);
      const tramo = new Mesh(
        new CylinderGeometry(0.00045 + s * 0.00012, 0.00045 + s * 0.00012, largo, 6),
        new MeshStandardMaterial({ color: 0xd8d4cc, metalness: 0.85, roughness: 0.3 }),
      );
      tramo.geometry.rotateZ(Math.PI / 2);
      tramo.position.set(x / 2, 0.0045, (z + z0) / 2);
      tramo.rotation.y = -Math.atan2(z - z0, x);
      this.piezas.add(tramo);
    }
    const cuerpo = new Mesh(
      new ExtrudeGeometry(formaCuerpo(), {
        depth: 0.04,
        bevelEnabled: true,
        bevelSize: 0.006,
        bevelThickness: 0.006,
        bevelSegments: 4,
        curveSegments: 32,
      }),
      new MeshPhysicalMaterial({
        color: 0xb3123c,
        roughness: 0.25,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
      }),
    );
    cuerpo.rotation.x = Math.PI / 2;
    cuerpo.position.set(trasteX(16), -0.008, 0);
    // El cuerpo ya está dibujado de diestro: se compensa el reflejo de `piezas`.
    cuerpo.scale.y = -1;
    this.piezas.add(cuerpo);
    // Dos pastillas y el puente: lo que hace que el cuerpo se lea como guitarra eléctrica.
    const negro = new MeshStandardMaterial({ color: 0x111111, roughness: 0.45 });
    for (const x of [ESCALA - 0.155, ESCALA - 0.045]) {
      const pastilla = new Mesh(new BoxGeometry(0.02, 0.008, 0.072), negro);
      pastilla.position.set(x, 0.001, 0);
      this.piezas.add(pastilla);
    }
    const puente = new Mesh(new BoxGeometry(0.03, 0.009, 0.08), metal);
    puente.position.set(ESCALA + 0.012, 0.0005, 0);
    this.piezas.add(puente);
    // Guitarra de diestro: con el clavijero arriba, las graves y sus clavijas a la izquierda.
    this.piezas.scale.z = -1;

    this.construirCuerdas();
  }

  /** Cuerdas de la cejuela al puente, repartidas en el ancho del mástil de la guitarra elegida. */
  private construirCuerdas(): void {
    for (const c of this.cuerdas) {
      this.guitarra.remove(c);
      c.geometry.dispose();
      c.material.dispose();
    }
    this.cuerdas = [];
    for (const v of this.vibraciones) {
      this.guitarra.remove(v);
      v.geometry.dispose();
      v.material.dispose();
    }
    this.vibraciones = [];
    for (let s = 1; s <= this.numCuerdas; s++) {
      const color = new Color(COLOR_CUERDA[s - 1] ?? '#ffffff');
      // Acero las agudas; las graves van entorchadas en níquel: más oscuras, cálidas y mates.
      const nailon = this.instrumento === 'ukulele';
      const entorchada = this.instrumento === 'bass' || s > 3;
      const cuerda = new Mesh(
        tuboCuerda(
          trazoCuerda(s, this.numCuerdas, this.anchos, this.recorridos),
          radioCuerda(s, this.instrumento),
        ),
        new MeshStandardMaterial({
          color: nailon ? NAILON : entorchada ? 0xb5aa98 : 0xd9dadd,
          metalness: nailon ? 0 : 1,
          roughness: nailon ? 0.3 : entorchada ? 0.42 : 0.24,
          emissive: color,
          emissiveIntensity: 0,
        }),
      );
      this.guitarra.add(cuerda);
      this.cuerdas.push(cuerda);
      // La vibración: una cinta del color de la cuerda, ancha en el centro del tramo que suena y
      // fina en sus puntas (la envolvente de una cuerda que vibra), como en Whammy.
      const banda = new BufferGeometry();
      banda.setAttribute('position', new BufferAttribute(new Float32Array(SEG_VIBRA * 2 * 3), 3));
      const indices: number[] = [];
      for (let k = 0; k < SEG_VIBRA - 1; k++) {
        const a = k * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      banda.setIndex(indices);
      const vibra = new Mesh(
        banda,
        new MeshBasicMaterial({
          color,
          transparent: true,
          // Mezcla normal y no suma de luz: sumada sobre el arce claro, la cuerda se quemaba en
          // blanco y se perdía su color.
          opacity: 0.5,
          depthWrite: false,
          side: 2,
        }),
      );
      vibra.frustumCulled = false;
      vibra.visible = false;
      this.guitarra.add(vibra);
      this.vibraciones.push(vibra);
    }
  }

  /** Dibuja la envolvente de la cuerda s vibrando de x0 al puente, con su amplitud. */
  private vibrar(s: number, x0: number, amplitud: number, t: number): void {
    const vibra = this.vibraciones[s - 1];
    if (!vibra) return;
    const pos = vibra.geometry.getAttribute('position') as BufferAttribute;
    const largo = ESCALA - x0;
    // Parpadeo rápido: la cuerda pasa por el centro y vuelve, se ve como un borrón que respira.
    const osc = 0.55 + 0.45 * Math.abs(Math.sin(t * 52 + s * 1.7));
    for (let k = 0; k < SEG_VIBRA; k++) {
      const u = k / (SEG_VIBRA - 1);
      const x = x0 + u * largo;
      const { y, z } = puntoCuerda(s, x, this.numCuerdas, this.anchos, this.recorridos);
      const medio = Math.sin(Math.PI * u) * amplitud * osc;
      pos.setXYZ(k * 2, x, y + 0.0004, z - medio);
      pos.setXYZ(k * 2 + 1, x, y + 0.0004, z + medio);
    }
    pos.needsUpdate = true;
    vibra.visible = true;
  }

  // ---------------------------------------------------------------- notas

  private actualizarNotas(t: number): void {
    // Si se rebobina, el golpe guardado quedaría en el futuro y la púa se congelaría.
    if (this.puaGolpe > t) this.puaGolpe = -10;
    // Primera nota que todavía puede verse (búsqueda binaria por inicio).
    let lo = 0;
    let hi = this.notas.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (this.notas[m]!.end < t - 0.6) lo = m + 1;
      else hi = m;
    }
    // Cuerda que suena → desde dónde vibra (traste pisado) y cuándo empezó.
    const sonando = new Map<number, { x: number; desde: number }>();
    const esc = 1;
    /** Cuerdas que ya tienen una nota por llegar con su número (solo la próxima lo lleva). */
    const conNumero = new Set<number>();
    let tecnicaVista = false;
    let usadas = 0;
    const actual = golpeActual(this.golpes, t);
    const ventana = this.ventanaRasgueo();
    for (let i = Math.max(0, lo - 40); i < this.notas.length && usadas < MAX_NOTAS; i++) {
      const n = this.notas[i]!;
      if (n.start > t + VENTANA) break;
      if (n.end < t - 0.3) continue;
      // Desde arriba la altura no se ve: los golpes repetidos se amontonarían sobre el acorde.
      if (n.golpe !== undefined && n.start > t + ventana && this.golpes[n.golpe]!.repite) continue;
      const falta = n.start - t;
      const p = posicionNota(n.cuerda, n.traste, this.numCuerdas, this.anchos);
      const v = this.nota(usadas++);
      // Un rasgueo que repite el acorde cae pequeño y sin número: la forma ya está en el mástil.
      const grande = n.golpe === undefined || destacado(this.golpes, n.golpe, actual);
      // Lejos es solo un punto de color; al acercarse crece y muestra el número.
      const llega = falta <= 0 ? 1 : suave(Math.max(0, Math.min(1, (CERCA + 0.4 - falta) / 0.5)));
      const tamano = grande ? esc * (0.6 + 0.4 * llega) : esc * 0.5;
      const proxima = falta > 0 && falta < CERCA && !conNumero.has(n.cuerda);
      if (proxima && grande) conNumero.add(n.cuerda);
      const visto = falta > 0 ? 1 : presencia({ ...n, desliza: n.hacia !== undefined }, t);
      // Al irse se encoge: la ficha es opaca y taparía a la que llega.
      v.disco.scale.setScalar(tamano * Math.max(0.01, visto));
      v.numero.material.opacity = visto;
      // Al aire no se pisa nada: un aro sobre la cejuela, no una ficha dentro de un traste.
      v.disco.geometry = n.traste > 0 ? this.ficha : this.aro;
      v.numero.scale.set(0.0092 * esc, 0.0092 * esc, 1);
      v.numero.renderOrder = 50 - Math.max(0, falta) * 10;
      const color = new Color(COLOR_CUERDA[n.cuerda - 1] ?? '#ffffff');
      // Con el panel el nombre de la técnica se lee ahí; sin él, uno solo a la vez.
      const nombrar = !this.verPanel && !tecnicaVista;
      if (this.tecnica(v, n, t, color, esc, nombrar)) tecnicaVista = true;
      // La púa solo pulsa: los ligados, slides y taps no la mueven.
      if (falta <= 0 && n.desde === undefined && n.tecnica !== 'tap' && n.start > this.puaGolpe) {
        if (t - n.start < 0.5) {
          this.puaSentido = n.start - this.puaGolpe < 0.3 ? -this.puaSentido : 1;
          this.puaGolpe = n.start;
          this.puaCuerda = n.cuerda;
        }
      }
      if (falta > 0) {
        // Cae hasta su traste: más cerca, más rápido no; constante y legible.
        const y = 0.006 + (falta / VENTANA) * ALTURA_CAIDA;
        v.disco.position.set(p.x, y, p.z);
        v.disco.material.color.copy(color);
        v.disco.material.emissive.copy(color);
        v.disco.material.emissiveIntensity = 0.35;
        v.disco.visible = true;
        v.numero.position.set(p.x, y + 0.0015, p.z);
        v.numero.material.color.copy(color);
        v.numero.material.map = this.texturaNumero(n.traste);
        v.numero.visible = grande && (proxima || falta < YA_VIENE);
        // Estela de luz hacia arriba.
        const largo = Math.min(0.035, ALTURA_CAIDA - (y - 0.006));
        v.estela.scale.set(1, Math.max(0.001, largo) / 0.1, 1);
        v.estela.position.set(p.x, y + largo / 2, p.z);
        v.estela.material.color.copy(color);
        v.estela.material.opacity = 0.16;
        v.estela.visible = grande && largo > 0.005;
        // Anillo en el traste que se cierra cuando la nota está por llegar.
        const k = 1 - Math.min(1, falta / 0.8);
        v.anillo.visible = grande && proxima && k > 0;
        v.anillo.position.set(p.x, 0.0035, p.z);
        v.anillo.scale.setScalar((1.9 - 0.9 * k) * esc);
        v.anillo.material.color.copy(color);
        v.anillo.material.opacity = 0.7 * k;
      } else {
        // Sonando: la nota queda encendida sobre el traste y la cuerda se prende.
        const vive = n.end > t;
        if (vive) {
          const previa = sonando.get(n.cuerda);
          if (!previa || previa.desde < n.start)
            sonando.set(n.cuerda, { x: n.traste > 0 ? trasteX(n.traste) : 0, desde: n.start });
        }
        const corrido = this.corrimiento(n, t);
        v.disco.position.set(p.x + corrido.x, 0.006, p.z + corrido.z);
        v.disco.material.color.copy(color);
        v.disco.material.emissive.copy(color);
        v.disco.material.emissiveIntensity = 0.38;
        v.disco.visible = visto > 0;
        v.numero.position.set(p.x + corrido.x, 0.0075, p.z + corrido.z);
        v.numero.material.color.copy(color);
        v.numero.material.map = this.texturaNumero(n.traste);
        v.numero.visible = grande && visto > 0;
        v.estela.visible = false;
        const onda = Math.min(1, (t - n.start) / 0.35);
        // Un ligado (hammer, pull) o un slide no se pulsa con la púa: no hay golpe.
        const sinGolpe = n.desde !== undefined;
        v.anillo.visible = onda < 1 && visto > 0 && !sinGolpe;
        v.anillo.position.set(p.x, 0.0035, p.z);
        v.anillo.scale.setScalar((1 + onda * (n.tecnica === 'tap' ? 2.4 : 1.4)) * esc);
        v.anillo.material.color.copy(n.tecnica === 'tap' ? BLANCO : color);
        // Seis ondas a la vez taparían el acorde: en un rasgueo van tenues.
        v.anillo.material.opacity = (n.golpe === undefined ? 0.9 : 0.35) * (1 - onda) * visto;
      }
    }
    for (let i = usadas; i < this.visibles.length; i++) {
      const v = this.visibles[i]!;
      v.disco.visible = v.numero.visible = v.estela.visible = v.anillo.visible = false;
      v.etiqueta.visible = v.cinta.visible = false;
    }
    this.actualizarFlechas(t, Math.max(0, actual), esc);
    // Las cuerdas que suenan se encienden y tiemblan.
    this.cuerdas.forEach((c, i) => {
      const suena = sonando.get(i + 1);
      c.material.emissiveIntensity = suena ? 0.9 : 0;
      const vibra = this.vibraciones[i];
      if (!suena) {
        if (vibra) vibra.visible = false;
        return;
      }
      // Fuerte al pulsar y se calma en medio segundo, sin apagarse del todo mientras suena.
      const pasado = Math.max(0, t - suena.desde);
      const amplitud = 0.0018 + 0.0035 * Math.exp(-pasado * 4);
      this.vibrar(i + 1, suena.x, amplitud, t);
    });
    // Quieta donde se toca; salta cuando ya sonó la última nota de la zona.
    this.foco = focoEn(this.zonas, t) ?? this.foco;
  }

  /** Con cuánta anticipación se ven los rasgueos (desde arriba solo el que viene). */
  private ventanaRasgueo(): number {
    // El ritmo del rasgueo se lee en la tablatura: sobre el mástil cae solo el golpe que viene.
    if (this.verPanel) return 0.6;
    return this.camara === 'arriba' ? 0.3 : VENTANA;
  }

  /**
   * Una flecha por rasgueo, en una columna al lado de las cuerdas graves: cae a la par del acorde y
   * destella al llegar. Colores de la vista plana: ámbar abajo, menta arriba.
   */
  private actualizarFlechas(t: number, desde: number, esc: number): void {
    let usadas = 0;
    const ventana = this.ventanaRasgueo();
    const z = this.anchos[1] / 2 + 0.016;
    const ver = this.verFlechas && !this.verPanel;
    for (let i = desde; ver && i < this.golpes.length; i++) {
      const g = this.golpes[i]!;
      const falta = g.time - t;
      if (falta > ventana) break;
      const apaga = falta > 0 ? 1 - 0.6 * (falta / VENTANA) : 1 + falta / 0.2;
      if (apaga <= 0) continue;
      let f = this.flechas[usadas];
      if (!f) {
        f = new Sprite(new SpriteMaterial({ depthTest: false, transparent: true }));
        this.scene.add(f);
        this.flechas.push(f);
      }
      usadas++;
      f.material.map = this.texturaFlecha(g.dir);
      f.material.opacity = apaga;
      const cerca = falta > 0 ? 1 - 0.4 * Math.min(1, falta / 0.8) : 1.25;
      f.scale.setScalar(0.017 * esc * cerca);
      f.position.set(this.foco, 0.012 + (Math.max(0, falta) / VENTANA) * ALTURA_CAIDA, z);
      f.visible = true;
    }
    for (let i = usadas; i < this.flechas.length; i++) this.flechas[i]!.visible = false;
  }

  private nota(i: number): NotaVisible {
    let v = this.visibles[i];
    if (!v) {
      const disco = new Mesh(
        this.ficha,
        new MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, roughness: 0.3 }),
      );
      const numero = new Sprite(new SpriteMaterial({ depthTest: false, transparent: true }));
      numero.scale.set(0.012, 0.012, 1);
      const estela = new Mesh(
        new BoxGeometry(0.0022, 0.1, 0.0022),
        new MeshBasicMaterial({ transparent: true, depthWrite: false }),
      );
      const anillo = new Mesh(
        new RingGeometry(0.0052, 0.0062, 40),
        new MeshBasicMaterial({ transparent: true, depthWrite: false, side: 2 }),
      );
      anillo.rotation.x = -Math.PI / 2;
      const etiqueta = new Sprite(new SpriteMaterial({ depthTest: false, transparent: true }));
      const cintaGeo = new BufferGeometry();
      cintaGeo.setAttribute(
        'position',
        new BufferAttribute(new Float32Array(SEG_CINTA * 2 * 3), 3),
      );
      const idx: number[] = [];
      for (let k = 0; k < SEG_CINTA - 1; k++) {
        const a = k * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      cintaGeo.setIndex(idx);
      const cinta = new Mesh(
        cintaGeo,
        new MeshBasicMaterial({ transparent: true, depthWrite: false, side: 2 }),
      );
      cinta.frustumCulled = false;
      this.scene.add(disco, numero, estela, anillo, etiqueta, cinta);
      v = { disco, numero, estela, anillo, etiqueta, cinta };
      this.visibles.push(v);
    }
    return v;
  }

  /**
   * Cuánto se corre el disco de una nota que suena: el bend empuja la cuerda a lo ancho del
   * diapasón (las agudas hacia las graves y al revés, como se hace con la mano) y el slide lleva la
   * nota por la cuerda hasta el traste siguiente al final.
   */
  private corrimiento(n: NotaCuerda, t: number): { x: number; z: number } {
    const dur = Math.max(0.05, n.end - n.start);
    if (n.tecnica === 'bend') {
      const k = suave(Math.min(1, (t - n.start) / (dur * 0.4)));
      const lado = n.cuerda <= 3 ? 1 : -1;
      return { x: 0, z: lado * desplazamientoBend(n.bend) * k };
    }
    if (n.hacia !== undefined && n.llega !== undefined) {
      const [ini, fin] = tramoSlide(n, n.llega);
      const k = suave(Math.max(0, Math.min(1, (t - ini) / (fin - ini))));
      const a = posicionNota(n.cuerda, n.traste, this.numCuerdas, this.anchos);
      const b = posicionNota(n.cuerda, n.hacia, this.numCuerdas, this.anchos);
      return { x: (b.x - a.x) * k, z: (b.z - a.z) * k };
    }
    return { x: 0, z: 0 };
  }

  /**
   * Cómo se ve cada técnica (Jacobo: "el entendimiento de cada técnica y cómo se debería ver"):
   * - bend: flecha curva hacia donde se empuja la cuerda y cuánto sube (½, 1, 1½);
   * - slide: riel con flecha por la cuerda, del traste de antes al nuevo;
   * - hammer y pull: arco de la nota anterior a esta, sin golpe de púa (es la misma pulsación);
   * - tap: anillo blanco grande (lo pisa la otra mano).
   * El nombre va en el panel o, sin él, al lado del mástil. Devuelve si la técnica se está viendo.
   */
  private tecnica(
    v: NotaVisible,
    n: NotaCuerda,
    t: number,
    color: Color,
    esc: number,
    nombrar: boolean,
  ): boolean {
    const falta = n.start - t;
    // Los ligados vienen de a varios seguidos (tapping): sus arcos salen cuando ya va a sonar.
    const ligado = n.tecnica === 'hammer' || n.tecnica === 'pull';
    const previo = ligado ? 0.35 : 1.1;
    const ventana = falta < previo && t < n.end + (ligado ? 0.1 : 0.25);
    if (!n.tecnica || !ventana) {
      v.etiqueta.visible = v.cinta.visible = false;
      return false;
    }
    const aparece = Math.min(1, (previo - falta) / (ligado ? 0.12 : 0.3));
    const apaga = t > n.end ? Math.max(0, 1 - (t - n.end) / 0.25) : 1;
    const alfa = Math.max(0, Math.min(aparece, apaga));
    const p = posicionNota(n.cuerda, n.traste, this.numCuerdas, this.anchos);
    // Etiqueta afuera del mástil, del lado de las agudas: encima tapaba los números.
    const texto = nombreTecnica(n);
    v.etiqueta.material.map = this.texturaEtiqueta(texto);
    v.etiqueta.material.opacity = alfa;
    const ancho = 0.019 * esc * (0.6 + texto.length * 0.23);
    v.etiqueta.scale.set(ancho, 0.0135 * esc, 1);
    v.etiqueta.position.set(p.x, 0.008, -anchoEn(p.x, this.anchos) / 2 - 0.016);
    v.etiqueta.visible = nombrar && alfa > 0;
    // Cinta.
    const puntos: Vector3[] = [];
    let anchoCinta = 0.0017 * esc;
    if (n.tecnica === 'bend') {
      const lado = n.cuerda <= 3 ? 1 : -1;
      const d = desplazamientoBend(n.bend) + 0.004;
      for (let k = 0; k < SEG_CINTA; k++) {
        const u = k / (SEG_CINTA - 1);
        puntos.push(new Vector3(p.x, 0.0065 + Math.sin(u * Math.PI) * 0.006, p.z + lado * d * u));
      }
    } else if (n.desde !== undefined) {
      const a = posicionNota(n.cuerda, n.desde, this.numCuerdas, this.anchos);
      const alto = n.tecnica.startsWith('slide') ? 0.0005 : 0.011;
      for (let k = 0; k < SEG_CINTA; k++) {
        const u = k / (SEG_CINTA - 1);
        puntos.push(
          new Vector3(
            a.x + (p.x - a.x) * u,
            0.0062 + Math.sin(u * Math.PI) * alto,
            a.z + (p.z - a.z) * u,
          ),
        );
      }
      if (n.tecnica.startsWith('slide')) anchoCinta *= 1.4;
    }
    if (puntos.length === 0) {
      v.cinta.visible = false;
      return true;
    }
    trazarCinta(v.cinta.geometry, puntos, anchoCinta);
    // Más clara que la cuerda, para que se lea sobre maderas claras y oscuras.
    v.cinta.material.color.copy(color).lerp(BLANCO, 0.35);
    v.cinta.material.opacity = alfa;
    v.cinta.visible = alfa > 0;
    return true;
  }

  /** Nombre de la técnica en una pastilla oscura (una textura por texto). */
  private texturaEtiqueta(texto: string): CanvasTexture {
    let tex = this.texturasEtiqueta.get(texto);
    if (!tex) {
      const c = document.createElement('canvas');
      c.height = 64;
      c.width = Math.round(64 * (0.6 + texto.length * 0.23));
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(12,8,20,0.85)';
      ctx.beginPath();
      ctx.roundRect(2, 6, c.width - 4, 52, 26);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 32px Archivo, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(texto, c.width / 2, 34);
      tex = new CanvasTexture(c);
      tex.colorSpace = SRGBColorSpace;
      this.texturasEtiqueta.set(texto, tex);
    }
    return tex;
  }

  /** Flecha de rasgueo en un círculo del color de su sentido. */
  private texturaFlecha(dir: Rasgueo3D['dir']): CanvasTexture {
    let tex = this.texturasEtiqueta.get(`rasgueo-${dir}`);
    if (!tex) {
      const c = document.createElement('canvas');
      c.width = c.height = 96;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = dir === 'abajo' ? '#ff9f1c' : '#7fd1b9';
      ctx.beginPath();
      ctx.arc(48, 48, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(48, 48);
      if (dir === 'arriba') ctx.scale(1, -1);
      ctx.strokeStyle = '#14100a';
      ctx.lineWidth = 11;
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(0, 24);
      ctx.moveTo(-18, 6);
      ctx.lineTo(0, 24);
      ctx.lineTo(18, 6);
      ctx.stroke();
      tex = new CanvasTexture(c);
      tex.colorSpace = SRGBColorSpace;
      this.texturasEtiqueta.set(`rasgueo-${dir}`, tex);
    }
    return tex;
  }

  /** Número del traste en un disco blanco que se tiñe con el color de la cuerda. */
  private texturaNumero(traste: number): CanvasTexture {
    let tex = this.texturasNumero.get(traste);
    if (!tex) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(64, 64, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#14100a';
      ctx.stroke();
      ctx.fillStyle = '#14100a';
      ctx.font = `700 ${traste > 9 ? 66 : 84}px Archivo, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(traste), 64, 69);
      tex = new CanvasTexture(c);
      tex.colorSpace = SRGBColorSpace;
      this.texturasNumero.set(traste, tex);
    }
    return tex;
  }

  // ---------------------------------------------------------------- cámara

  private colocarCamara(t: number): void {
    const f = this.foco;
    const mira = new Vector3(f, 0, 0);
    if (this.camara === 'baja') {
      // El mismo ángulo de las capturas de Whammy que mandó Jacobo (2026-12-20): cámara alta detrás
      // del puente, corrida hacia las cuerdas graves, mirando a lo largo del mástil. Sigue a la
      // mano y se queda cerca, para que se lean los números ("está muy lejos", 2026-12-22): la
      // zona donde se toca va hacia la mitad y encima queda lugar para ver caer las notas.
      const x = Math.min(0.515, f);
      const cerca = (this.camera.aspect < 1 ? 0.52 : 0.42) * (1 + 0.22 * aperturaEn(this.zonas, t));
      const alto = 0.058;
      this.camera.position.set(x + 0.505 * cerca, alto + 0.66 * cerca, -0.02 - 0.07 * cerca);
      mira.set(x, alto, -0.02 * cerca);
    } else if (this.camara === 'frente') {
      this.camera.position.set(f + 0.02, 0.2, 0.22);
    } else {
      this.camera.position.set(f, 0.42, 0.0001);
    }
    // Intro (como Whammy): la guitarra flota en el espacio y la cámara llega desde lejos, rodeándola,
    // hasta donde se toca. Depende solo del tiempo de la pieza: sale igual en el video exportado.
    // Va antes de la primera nota: "la guitarra debería aparecer primero y luego comenzar a tocar".
    const e = this.avanceIntro(t);
    this.hacerLugar(e);
    if (e < 1) {
      const desde = new Vector3(-0.25, 0.42, 1.05);
      const mirarDesde = new Vector3(0.45, -0.02, 0);
      const fin = this.camera.position.clone();
      this.camera.position.lerpVectors(desde, fin, e);
      // Un arco: sube un poco a mitad de camino en vez de ir en línea recta.
      this.camera.position.y += Math.sin(e * Math.PI) * 0.12;
      mira.lerpVectors(mirarDesde, mira.clone(), e);
    }
    // Solo para afinar el encuadre desde las pruebas: globalThis.__camaraGuitarra.
    const ajuste = (globalThis as { __camaraGuitarra?: AjusteCamara }).__camaraGuitarra;
    if (ajuste) {
      this.camera.position.set(...ajuste.pos);
      mira.set(...ajuste.mira);
      if (ajuste.fov && this.camera.fov !== ajuste.fov) {
        this.camera.fov = ajuste.fov;
        this.camera.updateProjectionMatrix();
      }
      this.camera.up.set(...(ajuste.arriba ?? [0, 1, 0]));
      if (ajuste.entorno !== undefined) this.scene.environmentIntensity = ajuste.entorno;
      if (ajuste.exposicion !== undefined) this.renderer.toneMappingExposure = ajuste.exposicion;
      if (ajuste.sinNotas) {
        for (const v of this.visibles)
          v.disco.visible = v.numero.visible = v.estela.visible = v.anillo.visible = false;
        for (const v of this.vibraciones) v.visible = false;
      }
      if (ajuste.guias && this.guias?.anchos !== this.anchos) {
        if (this.guias) this.scene.remove(this.guias.grupo);
        const grupo = new Group();
        const rojo = new MeshBasicMaterial({ color: 0xff0000, depthTest: false });
        const bola = new CylinderGeometry(0.0012, 0.0012, 0.001, 8);
        for (let f = 0; f <= 15; f++) {
          for (let c = 1; c <= this.numCuerdas; c++) {
            const x = trasteX(f);
            const m = new Mesh(bola, rojo);
            m.position.set(x, 0.006, cuerdaZ(c, this.numCuerdas, x, this.anchos));
            m.renderOrder = 10;
            grupo.add(m);
          }
        }
        this.scene.add(grupo);
        this.guias = { grupo, anchos: this.anchos };
      }
    }
    this.camera.lookAt(mira);
  }
}

/**
 * Pinta un modelo que viene todo gris, por la forma de cada pieza (ya alineada): lo más ancho es
 * el cuerpo (laca del color pedido); lo largo y arriba, el diapasón (madera oscura); lo largo de
 * abajo y el clavijero, el mástil (madera clara); lo chico, herrajes (cromo) y pastillas (negro).
 */
function pintarPorForma(raiz: Object3D, colorCuerpo: number): PiezasPintadas {
  raiz.updateMatrixWorld(true);
  const laca = new MeshPhysicalMaterial({
    color: colorCuerpo,
    roughness: 0.28,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
  const diapason = crearMadera(0x3a2418, 0x1a0e08, 0);
  const arce = crearMadera(0xd19a5e, 0x9a6232);
  const cromo = new MeshStandardMaterial({
    color: 0xcfcfd2,
    metalness: 1,
    roughness: 0.22,
  });
  const negro = new MeshStandardMaterial({ color: 0x141414, roughness: 0.45 });
  const niquel = new MeshStandardMaterial({
    color: 0x8f8b84,
    metalness: 1,
    roughness: 0.4,
  });
  const caja = new Box3();
  const tam = new Vector3();
  const centro = new Vector3();
  raiz.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    caja.setFromObject(m);
    caja.getSize(tam);
    caja.getCenter(centro);
    if (tam.z > 0.15) m.material = laca;
    // Las cuerdas van de la cejuela al puente (más de 60 cm); los trastes, una pieza larga y baja
    // sobre el diapasón. Antes salían color madera (Jacobo: "se ve muy falso").
    else if (tam.x > 0.6) m.material = cromo;
    else if (tam.x > 0.25 && tam.y < 0.012 && centro.y > -0.008) m.material = niquel;
    else if (tam.x > 0.25) m.material = centro.y > -0.008 ? diapason : arce;
    // Clavijero (ancho) y, a su lado, las llaves de las clavijas (metal).
    else if (centro.x < 0 && tam.x > 0.08) m.material = tam.z > 0.06 ? arce : cromo;
    else if (tam.z > 0.03 && tam.x < 0.035 && tam.y < 0.03) m.material = negro;
    else m.material = cromo;
  });
  return { laca, mastil: arce, diapason, metal: cromo, plastico: negro };
}

/** Cuerdas de nailon: claras y sin brillo de metal. */
const NAILON = 0xe9e4d8;

/** Viste un modelo propio: cada malla trae escrito qué es (`scripts/guitarras3d/bajo.py`). */
function pintarPorNombre(raiz: Object3D, colorCuerpo: number, veta?: number): PiezasPintadas {
  const laca =
    veta !== undefined
      ? crearMadera(colorCuerpo, veta, 0.8)
      : new MeshPhysicalMaterial({
          color: colorCuerpo,
          roughness: 0.28,
          clearcoat: 1,
          clearcoatRoughness: 0.08,
        });
  const metal = new MeshStandardMaterial({ color: 0xcfcfd2, metalness: 1, roughness: 0.26 });
  const golpeador = new MeshPhysicalMaterial({
    color: 0x17171a,
    roughness: 0.34,
    clearcoat: 0.6,
    clearcoatRoughness: 0.2,
  });
  const piezas = {
    laca,
    golpeador,
    metal,
    mastil: crearMadera(0xd9a566, 0xa87038),
    diapason: crearMadera(0x4a2d1c, 0x22130b, 0),
    niquel: new MeshStandardMaterial({ color: 0xa8a49c, metalness: 1, roughness: 0.36 }),
    negro: new MeshStandardMaterial({ color: 0x0e0e10, roughness: 0.5 }),
    hueso: new MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.4 }),
    /** El interior del cuerpo, visto por la boca. */
    hueco: new MeshStandardMaterial({ color: 0x120a06, roughness: 1 }),
    nylon: new MeshStandardMaterial({ color: NAILON, roughness: 0.3 }),
  };
  raiz.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    const nombre = (m.material as MeshStandardMaterial).name as keyof typeof piezas;
    m.material = piezas[nombre] ?? metal;
    m.userData.sinNeon = nombre !== 'laca';
  });
  return { laca, mastil: piezas.mastil, diapason: piezas.diapason, metal, plastico: golpeador };
}

/** Una guitarra ya cargada y acomodada. */
interface ModeloListo {
  pintura: Pintura;
  obj: Object3D;
  anchos: Anchos;
  recorridos: Recorridos;
}

/**
 * Pone la cejuela de hueso al modelo que no la trae. Sin ella no se ve dónde termina el diapasón y
 * las notas del primer traste parecen caer en el clavijero (Jacobo, 2026-12-22).
 */
function ponerCejuela(raiz: Object3D, anchos: Anchos, recorridos: Recorridos): void {
  // Las cuerdas se apoyan en ella: el borde de arriba queda a la altura de su centro.
  const alto = Math.max(...[1, 6].map((s) => puntoCuerda(s, 0, 6, anchos, recorridos).y));
  const fondo = -0.003;
  const cejuela = new Mesh(
    new BoxGeometry(GRUESO_CEJUELA, alto - fondo, anchos[0]),
    new MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.45 }),
  );
  // Del lado del clavijero: su cara de adelante es donde empieza a medirse la cuerda.
  cejuela.position.set(-GRUESO_CEJUELA / 2, (alto + fondo) / 2, 0);
  raiz.add(cejuela);
}

/** Puntos de posición en el diapasón (3, 5, 7…), apoyados en su superficie, si el modelo no trae. */
function ponerMarcas(raiz: Object3D, anchos: Anchos, color: number): void {
  raiz.updateMatrixWorld(true);
  const material = new MeshStandardMaterial({ color, roughness: 0.3 });
  const disco = new CylinderGeometry(0.003, 0.003, 0.0006, 28);
  const rayo = new Raycaster();
  const marcas = new Group();
  for (const f of MARCAS) {
    const x = (trasteX(f - 1) + trasteX(f)) / 2;
    const lado = anchoEn(x, anchos) * 0.25;
    for (const z of f === 12 ? [lado, -lado] : [0]) {
      rayo.set(new Vector3(x, 0.03, z), new Vector3(0, -1, 0));
      const toca = rayo.intersectObject(raiz, true).find((i) => visibleHastaArriba(i.object));
      if (!toca) continue;
      const marca = new Mesh(disco, material);
      marca.position.copy(toca.point);
      marcas.add(marca);
    }
  }
  raiz.add(marcas);
}

function visibleHastaArriba(o: Object3D): boolean {
  for (let p: Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

const ANCHO_MEDIO = (0.043 + 0.057) / 2;
const ANCHO_CEJUELA_MITAD = 0.043 / 2;
const ANCHO_FINAL_MITAD = 0.057 / 2;

/**
 * Silueta del cuerpo de la guitarra "Sencilla": doble corte genérico (sin forma de marca), con los
 * dos cuernos hacia el mástil, cintura y una parte baja más ancha. x avanza hacia la cola desde la
 * unión con el mástil; y es el ancho (y > 0, lado de las graves).
 */
function formaCuerpo(): Shape {
  const s = new Shape();
  s.moveTo(0, 0.03);
  s.bezierCurveTo(-0.03, 0.04, -0.07, 0.07, -0.08, 0.1);
  s.bezierCurveTo(-0.085, 0.125, -0.06, 0.137, -0.03, 0.13);
  s.bezierCurveTo(0.02, 0.124, 0.05, 0.14, 0.09, 0.15);
  s.bezierCurveTo(0.17, 0.17, 0.3, 0.185, 0.38, 0.15);
  s.bezierCurveTo(0.46, 0.11, 0.48, 0.03, 0.46, -0.02);
  s.bezierCurveTo(0.44, -0.09, 0.39, -0.15, 0.31, -0.165);
  s.bezierCurveTo(0.22, -0.18, 0.13, -0.16, 0.08, -0.135);
  s.bezierCurveTo(0.04, -0.12, 0, -0.125, -0.03, -0.11);
  s.bezierCurveTo(-0.055, -0.1, -0.05, -0.075, -0.035, -0.06);
  s.bezierCurveTo(-0.02, -0.045, -0.005, -0.035, 0, -0.03);
  s.closePath();
  return s;
}

/**
 * Pala del clavijero de la "Sencilla", vista desde arriba (x hacia la cejuela en 0, z a lo ancho):
 * genérica, de seis en línea, sin la forma de ninguna marca.
 */
function formaClavijero(): Shape {
  const f = new Shape();
  f.moveTo(0.001, 0.0215);
  f.bezierCurveTo(-0.02, 0.0215, -0.03, 0.03, -0.055, 0.031);
  f.lineTo(-0.155, 0.026);
  f.bezierCurveTo(-0.18, 0.025, -0.196, 0.012, -0.195, -0.004);
  f.bezierCurveTo(-0.194, -0.02, -0.183, -0.03, -0.165, -0.031);
  f.lineTo(-0.04, -0.03);
  f.bezierCurveTo(-0.022, -0.03, -0.012, -0.0215, 0.001, -0.0215);
  f.closePath();
  return f;
}

/**
 * Escribe una cinta plana a lo largo de una línea de puntos. El ancho va perpendicular a la línea
 * y en horizontal, y al final se abre y se cierra en punta: una flecha.
 */
function trazarCinta(geo: BufferGeometry, puntos: readonly Vector3[], ancho: number): void {
  const pos = geo.getAttribute('position') as BufferAttribute;
  const arriba = new Vector3(0, 1, 0);
  const tan = new Vector3();
  const lado = new Vector3();
  const n = puntos.length;
  for (let k = 0; k < n; k++) {
    const a = puntos[Math.max(0, k - 1)]!;
    const b = puntos[Math.min(n - 1, k + 1)]!;
    tan.subVectors(b, a).normalize();
    lado.crossVectors(tan, arriba);
    if (lado.lengthSq() < 1e-8) lado.set(0, 0, 1);
    lado.normalize();
    const u = k / (n - 1);
    // Cuerpo de la flecha y, en el último 20 %, la punta.
    const w = u < 0.8 ? ancho : ancho * 2.6 * (1 - (u - 0.8) / 0.2);
    const q = puntos[k]!;
    pos.setXYZ(k * 2, q.x - lado.x * w, q.y - lado.y * w, q.z - lado.z * w);
    pos.setXYZ(k * 2 + 1, q.x + lado.x * w, q.y + lado.y * w, q.z + lado.z * w);
  }
  pos.needsUpdate = true;
}
