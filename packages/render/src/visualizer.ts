import {
  Application,
  BitmapFont,
  BitmapText,
  BlurFilter,
  Container,
  FillGradient,
  Graphics,
  NineSliceSprite,
  PerspectiveMesh,
  RenderTexture,
  Sprite,
  Text,
  Texture,
} from 'pixi.js';
import {
  CLAVE_AFINACION,
  PIEZAS_BATERIA,
  SIMBOLO_TECNICA,
  beatGrid,
  esDeCuerdas,
} from '@impromptu/core';
import type {
  Beat,
  Instrument,
  KeyboardCalibration,
  NoteEvent,
  PedalEvent,
  Take,
} from '@impromptu/core';
import { calibratedKeyLine, calibratedKeyboard, coverRect } from './calibration';
import { layoutKeyboard } from './keyboard-layout';
import { COLOR_CUERDA, COLOR_PIEZA, KIT_REAL, carriles, instrumentoDe } from './instrumentos';
import { rasgueos, seRasguea } from './rasgueo';
import type { Rasgueo } from './rasgueo';
import type { Carriles } from './instrumentos';
import type { KeyboardLayout } from './keyboard-layout';
import {
  forEachNoteIn,
  frameLayout,
  indexNotes,
  isSounding,
  notasAntes,
  noteColor,
  noteRect,
  pedalLevels,
} from './scene';
import type { Direction, FrameLayout, NoteIndex, VisualSettings } from './scene';
import { SPARK_LIFE, noteSparks } from './sparks';
import { Pool, limpiar } from './pool';
import { Polvo, VIDA_POLVO } from './polvo';
import type { Grano } from './polvo';
import { Resplandor } from './resplandor';
import { colorSegunModo } from './colores';
import { DELGADEZ, HALO, PintorNotas, esEstiloNuevo } from './estilos-nota';
import type { Spark } from './sparks';
import { getTheme, hexToNumber } from './themes';
import type { Theme } from './themes';
import type { ManosPiano } from './manospiano';

/** 'theme', un color (0xRRGGBB) o 'transparent'. */
export type Background = 'theme' | 'transparent' | number;

export interface VisualizerOptions {
  /**
   * Animación de entrada al cambiar de instrumento o de teclado (teclas que suben, cuerdas que
   * se tienden, parches que saltan). Apagada al exportar: el video sale igual cuadro por cuadro.
   */
  animaciones?: boolean;
  canvas?: HTMLCanvasElement;
  width: number;
  height: number;
  /** Densidad de píxeles; por defecto la de la pantalla. */
  resolution?: number;
  /** Conservar la imagen tras dibujar, para que el codificador la lea (exportar). */
  preserveDrawingBuffer?: boolean;
}

export const DEFAULT_SETTINGS: VisualSettings = {
  themeId: 'ambar',
  effects: {
    sparks: 80,
    keyGlow: 80,
    fallSpeed: 1,
    octaveGuides: true,
    noteGlow: 70,
    noteStyle: 'vidrio',
    beatGuides: true,
  },
  layout: 'visualizer',
  show: { fingers: false, noteNames: false, pedals: ['sustain', 'sostenuto', 'soft'] },
  colors: { right: '#FF9F1C', left: '#E8E4DC', unassigned: '#9A968C' },
  estilo: {
    colorUnico: null,
    redondeo: 30, // Jacobo (2026-11-19): menos curva que el 55 de antes
    brilloInterno: 60,
    particulas: 'ambas',
    teclado: 'realista',
    elevacion: 0,
  },
};

/** Con las manos a la vista el teclado sube al menos esto (parte del alto), para que quepan. */
const ELEVACION_MANOS = 0.17;

const MAX_SPARKS = 4000;
/** Batería real (pedido 40): cuánto antes aparece el anillo y cuánto dura la onda (s). */
const ANILLO = 0.8;
const ONDA = 0.35;
/** Colores de la baqueta: derecha ámbar, izquierda crema, pies gris. */
const COLOR_BAQUETA: Record<'R' | 'L' | 'RF' | 'LF', number> = {
  R: 0xff9f1c,
  L: 0xe8e4dc,
  RF: 0x9a968c,
  LF: 0x9a968c,
};
/** Estallido al golpear (estilo Phigros): cuánto dura (s). */
const ESTALLIDO = 0.4;
/** Polvo de luz (pedido 41): cuántos puntos a la vez. */
const MAX_POLVO = 2600;
/** Notas en medio segundo que llevan todo su polvo y sus chispas. */
const NOTAS_A_FONDO = 12;
/** Parte del cuadro cubierta de notas desde la que el resplandor se modera para no quemar. */
const LUZ_LLENA = 0.2;

/** Número fijo por nota (el humo sale igual cada vez: video determinista). */
function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}
function azar(semilla: number, k: number): number {
  const x = Math.sin(semilla * 9973.13 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
}
/** Franja derecha para el panel de rasgueo (pedido 31). */
const PANEL_RASGUEO = 0.09;
/** Borde (px) de la textura del halo que no se estira. */
const HALO_EDGE = 24;
const NOTE_RADIUS = 3;

/**
 * Visualizador de notas cayendo. `render(t)` dibuja el cuadro del instante t (segundos)
 * sin depender del cuadro anterior: sirve igual en vivo y para exportar (ADR-004).
 */
export class Visualizer {
  private index: NoteIndex = { notes: [], maxDuration: 0 };
  private pedals: PedalEvent[] = [];
  private direction: Direction = 'fall';
  private background: Background = 'theme';
  private keyboard: KeyboardLayout = layoutKeyboard({ low: 36, high: 96 });
  private settings: VisualSettings = DEFAULT_SETTINGS;
  private theme: Theme = getTheme('ambar');
  private layout: FrameLayout;
  private readonly colorCache = new Map<string, number>();
  private readonly sparks: Spark[] = [];
  private readonly active = new Map<number, NoteEvent>();
  /** Guitarra, bajo o batería (fase 9): carriles virtuales en vez de teclas. */
  private carriles: Carriles | null = null;
  /** Cuándo cambió la base (instrumento o teclado), en ms de reloj; para animar la entrada. */
  private entrada = Number.NEGATIVE_INFINITY;
  private animaciones = true;
  private firmaBase = '';

  /** Marca el cambio de base si el instrumento o el rango de teclas cambiaron. */
  private revisarBase(): void {
    const r = this.keyboard.range;
    const firma = `${this.carriles?.instrument ?? 'piano'}:${r.low}-${r.high}:${this.carriles?.trastes ?? 0}`;
    if (firma !== this.firmaBase) {
      this.firmaBase = firma;
      if (this.animaciones) this.entrada = globalThis.performance.now();
    }
  }

  /** Cuánto apareció el elemento i de n (0 a 1), escalonado de izquierda a derecha. */
  private aparecer(i: number, n: number, rebote = false): number {
    if (!this.animaciones) return 1;
    const p = (globalThis.performance.now() - this.entrada) / 900;
    if (p >= 1.8) return 1;
    const x = Math.min(1, Math.max(0, p * 1.8 - (i / Math.max(1, n)) * 0.8));
    if (!rebote) return 1 - Math.pow(1 - x, 3);
    // Sale un poco de más y vuelve (como algo que salta).
    const c = 1.70158;
    return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
  }
  /** Nombres de las piezas sobre los parches de la batería. */
  private readonly nombresParches = new Container();

  private readonly guides = new Graphics();
  private readonly beamLayer = new Container();
  private readonly haloLayer = new Container();
  private readonly noteLayer = new Container();
  private readonly keys = new Graphics();
  private readonly glowLayer = new Container();
  private readonly sparkLayer = new Container();
  private readonly pedal = new Graphics();
  private readonly pedalLabel: Text;
  private readonly notePool: Pool<NineSliceSprite>;
  private readonly haloPool: Pool<NineSliceSprite>;
  private readonly beamPool: Pool<Sprite>;
  private readonly noteTextures: Record<'flat' | 'glow', Texture>;
  /** Pedido 41: notas con el redondeo elegido (una textura por radio) y brillo por dentro. */
  private readonly texturasNota = new Map<string, Texture>();
  private readonly nucleoLayer = new Container();
  private readonly nucleoPool: Pool<Sprite>;
  /** Estilos de nota con volumen (pedido 64): vidrio, bloque, gema, oro, diamante, luz, claro, chispa. */
  private readonly pintor = new PintorNotas();
  /** Pedido 63: la púa sigue a la última cuerda que sonó (y se mueve con suavidad). */
  private cuerdaPua: number | null = null;
  private puaY: number | null = null;
  /**
   * Pedido 63 (Jacobo, al ver Whammy): en guitarra y bajo, la zona de las notas se ve en
   * perspectiva, alejándose hacia arriba, y llega derecha al mástil. Se dibuja en una textura y
   * se muestra inclinada con un PerspectiveMesh.
   */
  private readonly zonaNotas = new Container();
  private plano: PerspectiveMesh | null = null;
  private rtPlano: RenderTexture | null = null;
  /** Estilo cristal (referencia de Jacobo): borde de luz y estela de rayos al caer. */
  private readonly bordeLayer = new Container();
  private readonly bordePool: Pool<NineSliceSprite>;
  private readonly estelaLayer = new Container();
  private readonly estelaPool: Pool<Sprite>;
  private readonly texturasCristal = new Map<string, Texture>();
  /** Teclado realista: teclas con sombras que bajan al tocarlas. */
  private readonly teclasLayer = new Container();
  private readonly teclaPool: Pool<Sprite>;
  private readonly texTecla: Record<'blanca' | 'negra' | 'luz' | 'sombra' | 'abanico', Texture>;
  /** Humo que sube de las teclas, con el color de la nota. */
  private readonly humoLayer = new Container();
  private readonly humoPool: Pool<Sprite>;
  private readonly polvo = new Polvo();
  private readonly granos: Grano[] = [];
  /** Lo que da luz, aparte de guías y textos: es lo que resplandece. */
  private readonly notasVivas = new Container();
  private readonly luces = new Container();
  private readonly resplandor = new Resplandor();
  /** Sombra sobre el teclado: la sala a oscuras, para que alumbren las notas. */
  private readonly penumbra: Sprite;
  private readonly sparkTints: number[] = [];
  /** Pulsos y compases de la toma (vacío si no tiene tempo). */
  private beats: Beat[] = [];
  /** Pulso del tempo en una esquina (fase 11, pedido 18). */
  private readonly pulso = new Graphics();
  private pulsoIdx = 0;
  private pulsosPorCompas = 4;
  private readonly barLabels = new Container();
  /** Números de dedo y nombres de nota sobre las notas (fase 4). */
  private readonly noteLabels = new Container();
  private readonly noteLabelPool: Pool<BitmapText>;
  /** Fase 11 (pedido 15): el número de traste va en un círculo del color de la cuerda. */
  private readonly insignias = new Container();
  /** Rasgueos de la guitarra (fase 11): una flecha junto a cada acorde. */
  private rasgueos: Rasgueo[] = [];
  private readonly rasgueoDe = new Map<string, number>();
  private readonly flechas = new Graphics();
  /** Batería real dibujada (pedido 40): debajo de las notas, que pasan por encima. */
  private readonly kitGfx = new Graphics();
  /** Golpes de batería estilo Phigros (barras limpias) y su estallido al golpear. */
  private readonly golpesGfx = new Graphics();
  /** Panel de rasgueo a la derecha (pedido 31): el mástil se angosta para dejarle lugar. */
  private anchoMastil = 1;
  private tomaActual: Take | null = null;
  /** Número de pista de cada nota (para colorear por pista, pedido 65). */
  private readonly pistaDe = new Map<string, number>();
  private readonly textoRasgueo = new Text({
    text: '',
    style: { fontFamily: 'Archivo, sans-serif', fontSize: 14, fill: 0xe8e4dc, align: 'center' },
  });
  private readonly insigniaPool: Pool<Sprite>;
  /** Golpe de batería que se está dibujando (la gema no depende de la duración). */
  private readonly golpe = { pitch: 0, start: 0, end: 0 } as NoteEvent;
  /** Selección del editor y rectángulos del último cuadro (para saber qué nota hay bajo el cursor). */
  private selection: ReadonlySet<string> = new Set();
  private readonly selectionOutline = new Graphics();
  private hitRects: { id: string; x: number; y: number; width: number; height: number }[] = [];
  /** Video de la cámara o importado (plantillas de ARQUITECTURA: recuadro y fondo). */
  private readonly bgLayer = new Container();
  private readonly insetLayer = new Container();
  private readonly videoCanvas = document.createElement('canvas');
  private readonly videoTexture: Texture;
  private readonly videoSprite: Sprite;
  private readonly videoDim = new Graphics();
  private readonly videoBorder = new Graphics();
  private readonly videoBlur = new BlurFilter({ strength: 14, quality: 3 });
  private videoFrame: CanvasImageSource | null = null;
  private calibration: KeyboardCalibration | null = null;
  /** Manos del pianista sobre las teclas: un lienzo de Three.js puesto como textura. */
  private manos: ManosPiano | null = null;
  private baseManos: string | null = null;
  private readonly manosSprite = new Sprite();
  private texManos: Texture | null = null;
  private videoSize = { width: 0, height: 0 };
  private readonly barLabelPool: Pool<Text>;
  private readonly glowPool: Pool<Sprite>;
  private readonly sparkPool: Pool<Sprite>;

  private constructor(
    private readonly app: Application,
    width: number,
    height: number,
  ) {
    this.layout = frameLayout(width, height, 1);
    const noteTexture = app.renderer.generateTexture(
      new Graphics().roundRect(0, 0, 16, 16, NOTE_RADIUS).fill(0xffffff),
    );
    this.noteTextures = { flat: noteTexture, glow: makeNoteTexture() };
    const nucleo = makeNucleoTexture();
    this.nucleoPool = new Pool(this.nucleoLayer, () => {
      const n = new Sprite(nucleo);
      n.blendMode = 'add';
      return n;
    });
    this.texTecla = makeTeclaTextures();
    this.bordePool = new Pool(
      this.bordeLayer,
      () => new NineSliceSprite({ texture: Texture.WHITE }),
    );
    const estela = makeEstelaTexture();
    this.estelaPool = new Pool(this.estelaLayer, () => {
      const e = new Sprite(estela);
      e.blendMode = 'add';
      return e;
    });
    this.teclaPool = new Pool(this.teclasLayer, () => new Sprite(Texture.WHITE));
    const humo = makeHumoTexture();
    this.humoPool = new Pool(this.humoLayer, () => {
      const h = new Sprite(humo);
      h.anchor.set(0.5);
      h.blendMode = 'add';
      return h;
    });
    const glowTexture = makeGlowTexture();
    const haloTexture = makeHaloTexture();
    const beamTexture = makeBeamTexture();

    this.notePool = new Pool(
      this.noteLayer,
      () =>
        new NineSliceSprite({
          texture: noteTexture,
          leftWidth: NOTE_RADIUS + 1,
          rightWidth: NOTE_RADIUS + 1,
          topHeight: NOTE_RADIUS + 1,
          bottomHeight: NOTE_RADIUS + 1,
        }),
    );
    this.haloPool = new Pool(this.haloLayer, () => {
      const h = new NineSliceSprite({
        texture: haloTexture,
        leftWidth: HALO_EDGE,
        rightWidth: HALO_EDGE,
        topHeight: HALO_EDGE,
        bottomHeight: HALO_EDGE,
      });
      h.blendMode = 'add';
      return h;
    });
    this.beamPool = new Pool(this.beamLayer, () => {
      const b = new Sprite(beamTexture);
      b.anchor.set(0.5, 1);
      b.blendMode = 'add';
      return b;
    });
    this.glowPool = new Pool(this.glowLayer, () => {
      const s = new Sprite(glowTexture);
      s.anchor.set(0.5, 0.5);
      s.blendMode = 'add';
      return s;
    });
    this.sparkPool = new Pool(this.sparkLayer, () => {
      const s = new Sprite(humo);
      s.anchor.set(0.5);
      s.blendMode = 'add';
      return s;
    });
    this.videoCanvas.width = this.videoCanvas.height = 2;
    this.videoTexture = Texture.from(this.videoCanvas);
    this.videoSprite = new Sprite(this.videoTexture);
    const circulo = app.renderer.generateTexture(new Graphics().circle(32, 32, 32).fill(0xffffff));
    this.insigniaPool = new Pool(this.insignias, () => {
      const s = new Sprite(circulo);
      s.anchor.set(0.5);
      return s;
    });
    installLabelFont();
    this.noteLabelPool = new Pool(
      this.noteLabels,
      () => new BitmapText({ text: '', style: { fontFamily: LABEL_FONT, fontSize: 12 } }),
    );
    this.barLabelPool = new Pool(
      this.barLabels,
      () =>
        new Text({
          text: '',
          style: { fontFamily: 'Martian Mono, monospace', fontSize: 11, fill: 0xa39f95 },
        }),
    );
    this.pedalLabel = new Text({
      text: 'Ped.',
      style: { fontFamily: 'Martian Mono, monospace', fontSize: 12, fill: 0xa39f95 },
    });

    this.zonaNotas.addChild(
      this.guides,
      this.barLabels,
      this.notasVivas,
      this.insignias,
      this.noteLabels,
    );
    this.notasVivas.addChild(
      this.beamLayer,
      this.haloLayer,
      this.kitGfx,
      this.estelaLayer,
      this.noteLayer,
      this.pintor.capa,
      this.bordeLayer,
      this.golpesGfx,
      this.nucleoLayer,
    );
    this.penumbra = new Sprite(makePenumbraTexture());
    this.penumbra.tint = 0x04050c;
    this.penumbra.visible = false;
    this.luces.addChild(this.pintor.linea, this.glowLayer, this.humoLayer, this.sparkLayer);
    app.stage.addChild(
      this.bgLayer,
      this.zonaNotas,
      this.flechas,
      this.textoRasgueo,
      this.selectionOutline,
      this.keys,
      this.penumbra,
      this.teclasLayer,
      this.pedal,
      this.pedalLabel,
      this.manosSprite,
      this.luces,
      this.resplandor.capa,
      this.nombresParches,
      this.pulso,
      this.insetLayer,
    );
  }

  static async create(opts: VisualizerOptions): Promise<Visualizer> {
    const app = new Application();
    await app.init({
      ...(opts.canvas ? { canvas: opts.canvas } : {}),
      width: opts.width,
      height: opts.height,
      resolution: opts.resolution ?? globalThis.devicePixelRatio ?? 1,
      autoDensity: true,
      antialias: true,
      autoStart: false,
      backgroundColor: getTheme('ambar').background,
      backgroundAlpha: 1,
      preference: 'webgl',
      preserveDrawingBuffer: opts.preserveDrawingBuffer ?? false,
    });
    app.ticker.stop();
    const v = new Visualizer(app, opts.width, opts.height);
    v.animaciones = opts.animaciones ?? true;
    return v;
  }

  get canvas(): HTMLCanvasElement {
    return this.app.canvas;
  }

  setTake(take: Take | null): void {
    this.tomaActual = take;
    this.direction = 'fall';
    this.carriles = take ? carriles(take.tracks, instrumentoDe(take), this.settings.show) : null;
    this.pistaDe.clear();
    this.cuerdaPua = null;
    this.puaY = null;
    take?.tracks.forEach((pista, i) => pista.notes.forEach((n) => this.pistaDe.set(n.id, i)));
    this.index = this.carriles
      ? indexNotes([
          {
            id: 'carriles',
            instrument: this.carriles.instrument,
            name: '',
            notes: this.carriles.notas,
            pedals: [],
          },
        ])
      : indexNotes(take?.tracks ?? []);
    this.pedals = (take?.tracks ?? []).flatMap((t) => t.pedals).sort((a, b) => a.time - b.time);
    this.keyboard =
      this.carriles?.layout ?? layoutKeyboard(take?.keyboardRange ?? { low: 36, high: 96 });
    this.beats = take ? beatGrid(take.tempoMap, take.timeSignature, take.duration + 2) : [];
    this.pulsosPorCompas = take?.timeSignature?.[0] ?? 4;
    this.pulsoIdx = 0;
    this.rasgueos =
      this.carriles && seRasguea(this.carriles.instrument)
        ? rasgueos(this.carriles.notas, this.beats)
        : [];
    this.rasgueoDe.clear();
    this.rasgueos.forEach((r, i) => {
      for (const id of r.ids) this.rasgueoDe.set(id, i);
    });
    // Con rasgueos, el mástil deja la franja derecha para el panel de flechas.
    this.anchoMastil =
      this.rasgueos.length > 0 && this.settings.show.strums !== false ? 1 - PANEL_RASGUEO : 1;
    if (this.anchoMastil < 1 && this.carriles) {
      for (const k of this.carriles.layout.keys) {
        k.x *= this.anchoMastil;
        k.width *= this.anchoMastil;
      }
    }
    this.manos?.setTake(this.carriles ? null : take, this.keyboard);
    this.revisarBase();
    this.medirMarco(this.layout.width, this.layout.height);
  }

  /**
   * Carga las manos del pianista (con `null` se quitan). `base` es la carpeta de los modelos. Se
   * ven solo con piano, al reproducir una toma y con el ajuste `manosPiano` encendido.
   */
  async setManos(base: string | null): Promise<void> {
    this.baseManos = base;
    if (base === null || this.manos) {
      this.medirMarco(this.layout.width, this.layout.height);
      return;
    }
    const { ManosPiano: Manos } = await import('./manospiano');
    const manos = await Manos.create(base);
    // Mientras cargaba pudieron apagarlas, pedirlas dos veces o cerrar el visualizador.
    if (this.baseManos === null || this.manos || this.cerrado) {
      manos.destroy();
      return;
    }
    this.manos = manos;
    manos.setTake(this.carriles ? null : this.tomaActual, this.keyboard);
    this.medirMarco(this.layout.width, this.layout.height);
  }
  private cerrado = false;

  /** ¿Las manos van en este cuadro? Sobre el video de la cámara ya están las de verdad. */
  private conManos(): boolean {
    return (
      this.baseManos !== null &&
      this.manos?.activas === true &&
      this.direction === 'fall' &&
      this.carriles === null &&
      this.settings.show.manosPiano === true &&
      this.settings.layout === 'visualizer'
    );
  }

  private medirMarco(width: number, height: number): void {
    const elevacion = this.settings.estilo?.elevacion ?? 0;
    this.layout = frameLayout(
      width,
      height,
      this.settings.effects.fallSpeed,
      this.settings.show.bigPedal === true,
      this.conManos() ? Math.max(ELEVACION_MANOS, elevacion) : elevacion,
    );
  }

  private drawManos(t: number, camera: boolean): void {
    const va = !camera && this.conManos();
    this.manosSprite.visible = va;
    if (!va || !this.manos) return;
    const { colors } = this.settings;
    this.manos.setColores(colors.right, colors.left);
    const { y, alto } = this.manos.render(
      t,
      this.layout,
      this.keyboard,
      this.app.renderer.resolution,
    );
    const { canvas } = this.manos;
    this.texManos ??= Texture.from(canvas);
    const { source } = this.texManos;
    if (source.pixelWidth !== canvas.width || source.pixelHeight !== canvas.height)
      source.resize(canvas.width, canvas.height);
    source.update();
    this.manosSprite.texture = this.texManos;
    this.manosSprite.position.set(0, y);
    this.manosSprite.setSize(this.layout.width, alto);
  }

  /**
   * Modo en vivo: las notas suben desde la tecla. `notes` va en orden de inicio y las que
   * siguen abajo tienen end = Infinity. Se llama en cada cuadro con el búfer reciente.
   */
  setLive(
    notes: NoteEvent[],
    pedals: PedalEvent[],
    range: Take['keyboardRange'],
    instrument: Instrument = 'piano',
  ): void {
    this.direction = 'rise';
    if (instrument !== 'piano') {
      // Batería electrónica o guitarra MIDI: sus carriles.
      this.carriles = carriles(
        [{ id: 'vivo', instrument, name: '', notes, pedals: [] }],
        instrument,
        this.settings.show,
      );
      this.index = { notes: this.carriles?.notas ?? [], maxDuration: Infinity };
      this.pedals = [];
      if (this.carriles) this.keyboard = this.carriles.layout;
      this.revisarBase();
      return;
    }
    if (this.carriles) {
      this.carriles = null;
      this.keyboard = layoutKeyboard(range);
    }
    this.index = { notes, maxDuration: Infinity };
    this.pedals = pedals;
    const r = this.keyboard.range;
    if (r.low !== range.low || r.high !== range.high) this.keyboard = layoutKeyboard(range);
  }

  setSettings(settings: VisualSettings): void {
    const antes = this.settings.show;
    const cambianFlechas = antes.strums !== settings.show.strums;
    const cual = this.carriles?.instrument;
    const cambiaAfinacion =
      cual !== undefined &&
      esDeCuerdas(cual) &&
      antes[CLAVE_AFINACION[cual]] !== settings.show[CLAVE_AFINACION[cual]];
    this.settings = settings;
    if ((cambianFlechas && cual !== undefined && seRasguea(cual)) || cambiaAfinacion)
      this.setTake(this.tomaActual);
    this.theme = getTheme(settings.themeId);
    this.applyBackground();
    this.medirMarco(this.layout.width, this.layout.height);
  }

  /**
   * Fondo para transmitir (ruta /en-vivo): el del tema, un color sólido (verde para
   * recortar en OBS) o transparente (fuente de navegador de OBS).
   */
  setBackground(background: Background): void {
    this.background = background;
    this.applyBackground();
  }

  private applyBackground(): void {
    const bg = this.app.renderer.background;
    if (this.background === 'transparent') {
      bg.alpha = 0;
    } else {
      bg.color = this.background === 'theme' ? this.theme.background : this.background;
      bg.alpha = 1;
    }
  }

  resize(width: number, height: number): void {
    this.app.renderer.resize(width, height);
    this.medirMarco(width, height);
  }

  /** Dibuja el instante t. Determinista: mismo t, mismo cuadro. */
  /**
   * Cuadro de video para el instante que se va a dibujar (o null si no hay video en ese
   * momento). En vivo es el <video> sincronizado; al exportar, el cuadro decodificado exacto.
   */
  /** Teclas reales marcadas sobre el video (plantilla "Cámara arriba"). */
  setCalibration(calibration: KeyboardCalibration | null): void {
    this.calibration = calibration;
  }

  /** ¿Las notas caen sobre las teclas del video en este cuadro? */
  private cameraTop(): boolean {
    const { width, height } = this.videoSize;
    return (
      this.settings.layout === 'camera-top' &&
      this.calibration !== null &&
      this.videoFrame !== null &&
      width > 0 &&
      height > 0
    );
  }

  /** Notas seleccionadas en el editor: se dibujan con borde ámbar. */
  setSelection(ids: ReadonlySet<string>): void {
    this.selection = ids;
  }

  /**
   * Id de la nota bajo un punto del lienzo (px CSS), según lo dibujado en el último cuadro.
   * Si hay varias encimadas, gana la de encima (la última dibujada).
   */
  noteAt(x: number, y: number): string | null {
    for (let i = this.hitRects.length - 1; i >= 0; i--) {
      const r = this.hitRects[i]!;
      if (x >= r.x - 2 && x <= r.x + r.width + 2 && y >= r.y - 2 && y <= r.y + r.height + 2)
        return r.id;
    }
    return null;
  }

  /** Notas visibles que tocan un rectángulo (seleccionar una zona arrastrando). */
  notesIn(x0: number, y0: number, x1: number, y1: number): string[] {
    const [ax, bx] = x0 < x1 ? [x0, x1] : [x1, x0];
    const [ay, by] = y0 < y1 ? [y0, y1] : [y1, y0];
    const ids = new Set<string>();
    for (const r of this.hitRects) {
      if (r.x + r.width >= ax && r.x <= bx && r.y + r.height >= ay && r.y <= by) ids.add(r.id);
    }
    return [...ids];
  }

  setVideoFrame(frame: CanvasImageSource | null, width = 0, height = 0): void {
    this.videoFrame = frame;
    if (frame) this.videoSize = { width, height };
  }

  render(t: number): void {
    const virtualLayout = this.layout;
    const virtualKeyboard = this.keyboard;
    const camera = this.cameraTop();
    if (camera) {
      // Las notas caen sobre las teclas reales: el marco y el teclado salen de la calibración.
      const rect = coverRect(
        virtualLayout.width,
        virtualLayout.height,
        this.videoSize.width,
        this.videoSize.height,
      );
      const keyLineY = calibratedKeyLine(this.calibration!, rect);
      this.layout = {
        ...virtualLayout,
        keyLineY,
        pps: (keyLineY / virtualLayout.keyLineY) * virtualLayout.pps,
      };
      this.keyboard = calibratedKeyboard(this.calibration!, rect, virtualLayout.width);
    }
    try {
      this.renderFrame(t, camera);
    } finally {
      this.layout = virtualLayout;
      this.keyboard = virtualKeyboard;
    }
  }

  /** Instante del cuadro que se está dibujando. */
  private tiempoActual = 0;

  private renderFrame(t: number, camera: boolean): void {
    this.tiempoActual = t;
    const L = this.layout;
    const { effects, colors } = this.settings;
    const scale = L.height / 1080;

    this.drawVideo(scale, camera);

    this.drawGuides(t);
    this.drawPulso(t, scale);

    // Notas que caen
    this.notePool.begin();
    this.nucleoPool.begin();
    this.bordePool.begin();
    this.estelaPool.begin();
    limpiar(this.golpesGfx);
    this.haloPool.begin();
    const estilo = this.settings.estilo ?? {};
    const radio = Math.round(1 + ((estilo.redondeo ?? 30) / 100) * 15);
    const brilloInterno = (estilo.brilloInterno ?? 60) / 100;
    this.noteLabelPool.begin();
    this.insigniaPool.begin();
    const { fingers: showFingers, noteNames: showNames } = this.settings.show;
    const esBateria = this.carriles?.instrument === 'drums';
    const esCuerda = !!this.carriles && !esBateria;
    // Gemas de batería (pedido 16): alto fijo, así los golpes seguidos no se pegan (pedido 15).
    const altoGema = Math.max(10, 20 * scale);
    this.hitRects.length = 0;
    const outline = this.selectionOutline.clear();
    this.active.clear();
    let area = 0;
    const cristal = effects.noteStyle === 'cristal';
    // Satín (segunda referencia de Jacobo): opaca, más clara hacia los bordes, filo fino de luz.
    const satin = effects.noteStyle === 'satin';
    const glowStyle = effects.noteStyle !== 'flat';
    const noteTexture = this.noteTextures[glowStyle ? 'glow' : 'flat'];
    const estiloNuevo = esEstiloNuevo(effects.noteStyle) ? effects.noteStyle : null;
    const halo = estiloNuevo
      ? (effects.noteGlow / 100) * HALO[estiloNuevo]
      : glowStyle
        ? (effects.noteGlow / 100) * (cristal ? 0.7 : satin ? 0.35 : 1)
        : 0; // 0–2
    this.pintor.begin();
    this.pintor.mitad = L.width / 2;
    const kit = this.vistaKit();
    // En la batería real los golpes caen hasta su pieza, que puede estar más abajo.
    const span = (kit ? L.height : L.keyLineY) / L.pps;
    const [from, to] = this.direction === 'fall' ? [t, t + span] : [t - span, t];
    forEachNoteIn(this.index, from, to, (note) => {
      let rect: ReturnType<typeof noteRect>;
      if (kit) rect = this.gemaKit(note, t, altoGema);
      else if (esBateria) {
        this.golpe.pitch = note.pitch;
        this.golpe.start = note.start;
        this.golpe.end = note.start;
        rect = noteRect(this.golpe, t, L, this.keyboard, altoGema, this.direction);
        if (rect) {
          // Más angosta que el carril y un poco más ancha con más fuerza.
          const ancho = rect.width * (0.42 + 0.22 * (note.velocity / 127));
          rect.x += (rect.width - ancho) / 2;
          rect.width = ancho;
          rect.height = Math.min(rect.height, altoGema);
        }
      } else rect = noteRect(note, t, L, this.keyboard, 3, this.direction);
      if (rect) {
        const tint = this.colorNota(note, colors);
        area += rect.width * rect.height;
        const v = note.velocity / 127;
        const nueva = estiloNuevo && !esBateria ? estiloNuevo : null;
        if (nueva && DELGADEZ[nueva] < 1) {
          const ancho = rect.width * DELGADEZ[nueva];
          rect.x += (rect.width - ancho) / 2;
          rect.width = ancho;
        }
        if (halo > 0) {
          // Halo aditivo del color de la nota (ADR-010).
          const pad = (3 + 6 * halo) * scale;
          const h = this.haloPool.next();
          h.position.set(rect.x - pad, rect.y - pad);
          h.width = rect.width + pad * 2;
          h.height = rect.height + pad * 2;
          h.tint = tint;
          h.alpha = Math.min(1, 0.55 * halo) * (0.6 + 0.4 * v);
        }
        // Hi-hat abierto (pedido 30): la gema hueca, solo el borde; el cerrado va lleno.
        const abierto = esBateria && this.carriles?.meta.get(note.id)?.abierto === true;
        if (abierto && !esBateria) {
          outline
            .roundRect(
              rect.x,
              rect.y,
              rect.width,
              rect.height,
              Math.min(rect.height / 2, 8 * scale),
            )
            .stroke({ width: Math.max(3, 5 * scale), color: tint, alpha: 0.75 + 0.25 * v });
        }
        if (esBateria) this.barraGolpe(rect, tint, v, abierto, scale);
        if (nueva) {
          this.pintor.nota(nueva, rect, tint, {
            t,
            id: hashId(note.id) * 100,
            tope: L.keyLineY,
            escala: scale,
            cae: note.start > t && this.direction === 'fall',
          });
        }
        const vidrio = cristal && !esBateria;
        const sedoso = satin && !esBateria;
        const corte = vidrio ? radio + 4 : sedoso ? radio + 10 : radio + 1;
        // Solo si se va a ver: pedirla para esconderla rearmaba la escena en cada cuadro.
        if (!esBateria && !nueva) {
          const sprite = this.notePool.next();
          sprite.texture = vidrio
            ? this.texturaCristal(radio, 'cuerpo')
            : sedoso
              ? this.texturaCristal(radio, 'satin')
              : (this.texturaNota(radio, glowStyle) ?? noteTexture);
          sprite.leftWidth = sprite.rightWidth = sprite.topHeight = sprite.bottomHeight = corte;
          sprite.position.set(rect.x, rect.y);
          sprite.width = rect.width;
          sprite.height = rect.height;
          sprite.tint = tint;
          sprite.alpha = sedoso ? 0.9 + 0.1 * v : 0.72 + 0.28 * v;
        }
        if (sedoso) {
          const b = this.bordePool.next();
          b.texture = this.texturaCristal(radio, 'filo');
          b.leftWidth = b.rightWidth = b.topHeight = b.bottomHeight = radio + 4;
          b.position.set(rect.x, rect.y);
          b.width = rect.width;
          b.height = rect.height;
          b.tint = lighten(tint, 0.7);
          b.alpha = 0.85;
        }
        if (vidrio) {
          // Borde de luz casi blanca, reflejo de vidrio a la izquierda y estela al caer.
          const b = this.bordePool.next();
          b.texture = this.texturaCristal(radio, 'borde');
          b.leftWidth = b.rightWidth = b.topHeight = b.bottomHeight = corte;
          b.position.set(rect.x, rect.y);
          b.width = rect.width;
          b.height = rect.height;
          b.tint = lighten(tint, 0.85);
          b.alpha = 0.95;
          if (rect.height > 12 && brilloInterno > 0) {
            const reflejo = this.nucleoPool.next();
            reflejo.position.set(
              rect.x + rect.width * 0.16,
              rect.y + Math.min(rect.height * 0.08, 8 * scale),
            );
            reflejo.width = Math.max(2, rect.width * 0.12);
            reflejo.height = rect.height * 0.5;
            reflejo.tint = 0xffffff;
            reflejo.alpha = 0.4 * brilloInterno;
          }
          if (note.start > t && this.direction === 'fall') {
            const e = this.estelaPool.next();
            const alto = Math.min(rect.width * 3.2, 200 * scale);
            e.position.set(rect.x + rect.width * 0.06, rect.y - alto + 2);
            e.width = rect.width * 0.88;
            e.height = alto;
            e.tint = lighten(tint, 0.55);
            e.alpha = 0.5 * (0.6 + 0.4 * v);
          }
        }
        if (
          brilloInterno > 0 &&
          !abierto &&
          !esBateria &&
          !vidrio &&
          !sedoso &&
          !nueva &&
          rect.height > 4
        ) {
          // Brillo hacia adentro (pedido 41): una franja clara en el centro de la nota.
          const n = this.nucleoPool.next();
          n.position.set(rect.x + rect.width * 0.22, rect.y + Math.min(2, rect.height * 0.1));
          n.width = rect.width * 0.56;
          n.height = Math.max(1, rect.height - Math.min(4, rect.height * 0.2));
          n.tint = lighten(tint, 0.92);
          n.alpha = Math.min(1, (0.35 + 0.65 * brilloInterno) * (0.6 + 0.4 * v));
        }
        if (esBateria && this.settings.show.sticking !== false) {
          const baqueta = this.carriles?.meta.get(note.id)?.baqueta;
          if (baqueta) this.insignia(baqueta, rect, COLOR_BAQUETA[baqueta], scale);
        }
        if (esCuerda && note.start > t) {
          const traste = this.carriles?.meta.get(note.id)?.etiqueta;
          // Pedido 56: la técnica va delante del traste, como en la tablatura (h7, p5, /9, b12, t15).
          const simbolo = note.tecnica ? SIMBOLO_TECNICA[note.tecnica] : '';
          if (traste) this.insignia(simbolo + traste, rect, tint, scale);
          // Bajo: el dedo que pulsa (i índice, m medio), encima del número de traste.
          const dedo = this.carriles?.meta.get(note.id)?.dedo;
          if (dedo && this.settings.show.sticking !== false) {
            const d = Math.max(18, 30 * scale);
            this.insignia(
              dedo,
              { ...rect, height: rect.height - d * 1.1 },
              dedo === 'i' ? 0xff9f1c : 0xe8e4dc,
              scale,
            );
          }
        } else if (!esBateria && !esCuerda) {
          const text = labelFor(note, showFingers, showNames);
          if (text) this.placeLabel(text, rect, tint, scale);
        }
        this.hitRects.push({ id: note.id, ...rect });
        if (this.selection.has(note.id)) {
          outline
            .roundRect(rect.x - 2, rect.y - 2, rect.width + 4, rect.height + 4, 4)
            .stroke({ width: Math.max(2, 2 * scale), color: 0xff9f1c });
        }
      }
      if (isSounding(note, t)) this.active.set(note.pitch, note);
    });
    if (esBateria || esCuerda) {
      forEachNoteIn(this.index, t - ESTALLIDO, t, (note) => {
        const edad = t - note.start;
        if (edad < 0 || edad > ESTALLIDO) return;
        let x: number;
        let y: number;
        if (kit) {
          const p = this.piezaKit(note.pitch);
          if (!p) return;
          x = p.x;
          y = p.y;
        } else {
          const key = this.keyboard.key(note.pitch);
          if (!key) return;
          x = (key.x + key.width / 2) * L.width;
          y = L.keyLineY;
        }
        this.estallido(x, y, this.colorNota(note, colors), edad, hashId(note.id), scale);
      });
    }
    this.notePool.end();
    this.pintor.end();
    // Línea de luz ondulada sobre el teclado, del color de la mano derecha (o el único).
    this.pintor.lineaLuz(
      L.width,
      L.keyLineY,
      hexToNumber(this.settings.estilo?.colorUnico ?? colors.right),
      t,
      scale,
      !!estiloNuevo && estiloNuevo !== 'claro' && !this.carriles
        ? (estilo.lineaLuz ?? 100) / 100
        : 0,
    );
    this.nucleoPool.end();
    this.bordePool.end();
    this.estelaPool.end();
    this.haloPool.end();
    this.noteLabelPool.end();
    this.insigniaPool.end();
    this.drawFlechas(t, scale);

    if (camera) {
      this.keys.clear();
      limpiar(this.kitGfx);
      this.penumbra.visible = false;
      this.teclaPool.begin();
      this.teclaPool.end();
    } else this.drawKeyboard(colors);
    this.drawManos(t, camera);

    // Brillo sobre las teclas que suenan
    this.glowPool.begin();
    this.beamPool.begin();
    const k = effects.keyGlow / 100; // 0–2
    if (k > 0) {
      for (const note of this.active.values()) {
        const key = this.keyboard.key(note.pitch);
        if (!key) continue;
        const tint = this.colorNota(note, colors);
        const v = note.velocity / 127;
        if (kit) {
          // El brillo sale de la pieza, donde está en la batería.
          const p = this.piezaKit(note.pitch);
          if (!p) continue;
          const glow = this.glowPool.next();
          glow.position.set(p.x, p.y);
          glow.width = glow.height = p.r * (3.2 + 1.6 * k);
          glow.tint = tint;
          glow.alpha = Math.min(1, 0.7 * k * (0.45 + 0.55 * v));
          continue;
        }
        const w = key.width * L.width;
        const cx = key.x * L.width + w / 2;
        // Destello (pedido 41, como en las referencias): halo de color, centro blanco y un
        // reflejo horizontal; más fuerte justo en el ataque.
        const attack = 1 + 1.2 * Math.max(0, 1 - (t - note.start) / 0.18);
        const fuerza = 0.45 + 0.55 * v;
        const corona = this.glowPool.next();
        corona.position.set(cx, L.keyLineY);
        corona.width = w * (5 + 2 * k);
        corona.height = w * (3 + 1.4 * k);
        corona.tint = tint;
        corona.alpha = Math.min(1, 0.4 * k * fuerza);
        const centro = this.glowPool.next();
        centro.position.set(cx, L.keyLineY);
        centro.width = w * 2;
        centro.height = w * 1.5;
        centro.tint = lighten(tint, 0.9);
        centro.alpha = Math.min(1, 0.6 * k * fuerza * Math.min(1.4, attack));
        const reflejo = this.glowPool.next();
        reflejo.position.set(cx, L.keyLineY);
        reflejo.width = w * (12 + 6 * k);
        reflejo.height = w * 0.55;
        reflejo.tint = lighten(tint, 0.6);
        reflejo.alpha = Math.min(1, 0.4 * k * fuerza * attack);
        // Luz que sube un poco desde la tecla.
        const beam = this.beamPool.next();
        beam.position.set(cx, L.keyLineY);
        beam.width = w * (1.1 + 0.5 * k);
        beam.height = L.keyLineY * Math.min(0.35, 0.1 + 0.12 * k);
        beam.tint = tint;
        beam.alpha = Math.min(1, 0.16 * k * attack * fuerza);
      }
    }
    this.glowPool.end();
    this.beamPool.end();

    // Chispas
    this.sparks.length = 0;
    const particulas = this.settings.estilo?.particulas ?? 'ambas';
    if (effects.sparks > 0 && !kit && (particulas === 'chispas' || particulas === 'ambas')) {
      forEachNoteIn(this.index, t - SPARK_LIFE, t, (note) => {
        const key = this.keyboard.key(note.pitch);
        if (!key || this.sparks.length > MAX_SPARKS) return;
        const w = key.width * L.width;
        const first = this.sparks.length;
        const tint = lighten(this.colorNota(note, colors), 0.55);
        noteSparks(
          note,
          t,
          {
            amount: effects.sparks * this.reparto(note),
            originX: key.x * L.width + w / 2,
            originY: L.keyLineY,
            keyWidth: w,
            scale,
          },
          this.sparks,
        );
        for (let i = first; i < this.sparks.length; i++) this.sparkTints[i] = tint;
      });
    }
    this.drawPolvo(t, scale, !kit && (particulas === 'humo' || particulas === 'ambas'));
    this.sparkPool.begin();
    const grow = 0.8 + 0.35 * (effects.sparks / 100);
    const count = Math.min(this.sparks.length, MAX_SPARKS);
    for (let i = 0; i < count; i++) {
      const spark = this.sparks[i]!;
      const sprite = this.sparkPool.next();
      sprite.position.set(spark.x, spark.y);
      sprite.width = sprite.height = spark.size * grow * 2.4;
      sprite.alpha = spark.alpha;
      sprite.tint = this.sparkTints[i] ?? 0xffc56b;
    }
    this.sparkPool.end();

    if (camera || this.carriles) {
      // Con cámara, o en guitarra y batería (no tienen pedal), no se dibuja.
      this.pedal.clear();
      this.pedalLabel.visible = false;
    } else {
      this.drawPedal(t);
    }
    this.nombresParches.visible = this.carriles?.instrument === 'drums' && !camera;
    this.aplicarPerspectiva();
    // Solo en el piano y fuera del tema claro, donde no hay oscuridad que alumbrar.
    const alumbra = !this.carriles && effects.noteStyle !== 'claro';
    this.resplandor.dibujar(
      this.app.renderer,
      [this.notasVivas, this.luces],
      alumbra
        ? ((this.settings.estilo?.resplandor ?? 90) / 100) *
            Math.min(1, (LUZ_LLENA * L.width * L.keyLineY) / Math.max(1, area))
        : 0,
      L.width,
      L.height,
    );
    this.app.render();
  }

  /** ¿La zona de las notas va en perspectiva? (guitarra y bajo, si no se apagó en Ajustes). */
  private conPerspectiva(): boolean {
    const c = this.carriles;
    return !!c && c.instrument !== 'drums' && this.settings.show.perspectiva !== false;
  }

  /**
   * Pedido 63: dibuja la zona de las notas en una textura y la muestra como un plano que se
   * aleja hacia arriba (la parte de abajo, pegada al mástil, queda del mismo ancho).
   */
  private aplicarPerspectiva(): void {
    const stage = this.app.stage;
    // Lo que también se inclina con el mástil (pedido 63): el mástil, los brillos y las chispas.
    const conMastil = [this.keys, this.glowLayer, this.humoLayer, this.sparkLayer];
    if (!this.conPerspectiva()) {
      if (this.zonaNotas.parent !== stage) stage.addChildAt(this.zonaNotas, 1);
      if (this.keys.parent !== stage) {
        // Vuelven a su lugar: el mástil tras el contorno de selección; lo demás tras la línea de luz.
        stage.addChildAt(this.keys, stage.getChildIndex(this.selectionOutline) + 1);
        for (const capa of conMastil.slice(1)) this.luces.addChild(capa);
      }
      if (this.plano) this.plano.visible = false;
      return;
    }
    for (const capa of conMastil) if (capa.parent !== this.zonaNotas) this.zonaNotas.addChild(capa);
    const L = this.layout;
    const ancho = Math.max(1, Math.round(L.width));
    const alto = Math.max(1, Math.round(L.height));
    if (!this.rtPlano || this.rtPlano.width !== ancho || this.rtPlano.height !== alto) {
      this.rtPlano?.destroy(true);
      this.rtPlano = RenderTexture.create({
        width: ancho,
        height: alto,
        resolution: this.app.renderer.resolution,
        antialias: true,
      });
      if (this.plano) this.plano.texture = this.rtPlano;
    }
    if (!this.plano) {
      this.plano = new PerspectiveMesh({ texture: this.rtPlano, verticesX: 20, verticesY: 20 });
      stage.addChildAt(this.plano, 1);
    }
    if (this.zonaNotas.parent) this.zonaNotas.parent.removeChild(this.zonaNotas);
    this.app.renderer.render({
      container: this.zonaNotas,
      target: this.rtPlano,
      clear: true,
      clearColor: [0, 0, 0, 0],
    });
    // Arriba, el plano se angosta hacia el centro; abajo, con el mástil, queda entero.
    const arriba = 0.42;
    // La fuga va al centro del mástil (sin el panel de rasgueo de la derecha).
    const conPanel = this.rasgueos.length > 0 && this.settings.show.strums !== false;
    const centro = (ancho * (conPanel ? 1 - PANEL_RASGUEO : 1)) / 2;
    const medio = (ancho * arriba) / 2;
    this.plano.visible = true;
    this.plano.setCorners(centro - medio, 0, centro + medio, 0, ancho, alto, 0, alto);
  }

  /** Dedo o nombre al pie de la nota, si cabe; oscuro sobre notas claras y claro sobre oscuras. */
  /**
   * Cómo rasguear (pedido 31, estilo Friday Night Funkin'): un panel a la derecha donde las
   * flechas bajan hasta un cuadro en la línea de golpe; abajo en ámbar, arriba en verde. El cuadro
   * se enciende con cada rasgueo y dice qué toca: "Abajo", "Arriba" o "Silencio".
   */
  private drawFlechas(t: number, scale: number): void {
    const g = this.flechas.clear();
    const texto = this.textoRasgueo;
    texto.visible = false;
    if (this.anchoMastil >= 1 || this.rasgueos.length === 0 || this.direction !== 'fall') return;
    const L = this.layout;
    const x0 = L.width * this.anchoMastil;
    const w = L.width - x0;
    const cx = x0 + w / 2;
    const linea = L.keyLineY;
    g.rect(x0, 0, w, L.height).fill({ color: 0x141413, alpha: 0.94 });
    g.rect(x0, 0, Math.max(1, 2 * scale), L.height).fill(0x3d3d39);
    const lado = Math.min(w * 0.6, 64 * Math.max(scale, 0.5));
    const color = (r: Rasgueo) => (r.dir === 'abajo' ? 0xff9f1c : 0x7fd1b9);
    // Cuadro de la meta, en la línea de golpe.
    const caja = lado * 1.3;
    let activo: Rasgueo | null = null;
    let siguiente: Rasgueo | null = null;
    for (const r of this.rasgueos) {
      if (r.time <= t && t - r.time < 0.22) activo = r;
      if (r.time > t) {
        siguiente = r;
        break;
      }
    }
    const destello = activo ? Math.exp(-(t - activo.time) / 0.12) : 0;
    g.roundRect(cx - caja / 2, linea - caja / 2, caja, caja, 6 * scale)
      .fill({ color: activo ? color(activo) : 0x232321, alpha: activo ? 0.25 + 0.5 * destello : 1 })
      .stroke({ width: Math.max(2, 3 * scale), color: activo ? color(activo) : 0x5a5a55 });
    // Silueta de las dos flechas en la meta, como guía.
    this.flecha(g, cx, linea, lado * 0.7, 'abajo', 0x5a5a55, 0.35);
    // Flechas que bajan con la música.
    const span = linea / L.pps;
    for (const r of this.rasgueos) {
      if (r.time < t) continue;
      if (r.time > t + span) break;
      const y = linea - (r.time - t) * L.pps;
      this.flecha(g, cx, y, lado, r.dir, color(r), 1);
    }
    if (activo)
      this.flecha(g, cx, linea, lado * (1 + 0.25 * destello), activo.dir, color(activo), 1);
    // Qué toca ahora: lo que suena, lo que viene pronto o silencio.
    const ahora = activo ?? (siguiente && siguiente.time - t < 0.6 ? siguiente : null);
    texto.text = ahora ? (ahora.dir === 'abajo' ? 'Abajo' : 'Arriba') : 'Silencio';
    texto.style.fontSize = Math.max(12, 19 * scale);
    texto.style.fill = ahora ? color(ahora) : 0x9a968c;
    texto.anchor.set(0.5, 0);
    texto.position.set(cx, linea + caja / 2 + 6 * scale);
    texto.visible = true;
  }

  /** Una flecha centrada en (cx, cy) que apunta abajo o arriba. */
  private flecha(
    g: Graphics,
    cx: number,
    cy: number,
    lado: number,
    dir: Rasgueo['dir'],
    color: number,
    alpha: number,
  ): void {
    const h = lado / 2;
    const ancho = lado * 0.22;
    const punta = lado * 0.5;
    if (dir === 'abajo') {
      g.rect(cx - ancho / 2, cy - h, ancho, lado - punta).fill({ color, alpha });
      g.poly([cx - h, cy + h - punta, cx + h, cy + h - punta, cx, cy + h]).fill({ color, alpha });
    } else {
      g.rect(cx - ancho / 2, cy - h + punta, ancho, lado - punta).fill({ color, alpha });
      g.poly([cx - h, cy - h + punta, cx + h, cy - h + punta, cx, cy - h]).fill({ color, alpha });
    }
  }

  /**
   * Pulso del tempo (pedido 18): un punto por pulso del compás en la esquina de arriba a la
   * derecha; el que suena se enciende y crece un poco, el primero del compás en ámbar.
   */
  private drawPulso(t: number, scale: number): void {
    const g = this.pulso.clear();
    const beats = this.beats;
    if (!this.settings.show.pulse || beats.length === 0 || this.direction !== 'fall') return;
    let i = this.pulsoIdx < beats.length && beats[this.pulsoIdx]!.time <= t ? this.pulsoIdx : 0;
    while (i + 1 < beats.length && beats[i + 1]!.time <= t) i++;
    this.pulsoIdx = i;
    const b = beats[i]!;
    const empezo = b.time <= t;
    const n = Math.max(1, Math.min(12, this.pulsosPorCompas));
    const r = Math.max(4, 8 * scale);
    const paso = r * 3.2;
    const m = Math.max(12, 26 * scale);
    const x0 = this.layout.width - m - (n - 1) * paso - r;
    const y = m + r;
    g.roundRect(x0 - r * 1.8, y - r * 1.8, (n - 1) * paso + r * 3.6, r * 3.6, r * 1.8).fill({
      color: 0x000000,
      alpha: 0.4,
    });
    for (let k = 0; k < n; k++) {
      const actual = empezo && k === b.beat - 1;
      const destello = actual ? Math.exp(-(t - b.time) / 0.16) : 0;
      g.circle(x0 + k * paso, y, r * (1 + 0.4 * destello)).fill({
        color: k === 0 ? 0xff9f1c : 0xe8e4dc,
        alpha: actual ? 0.6 + 0.4 * destello : 0.2,
      });
    }
  }

  /**
   * Número de traste legible (pedido 15): un círculo del color de la cuerda en la punta de la
   * nota, con tamaño propio (no depende de lo angosta que sea la nota).
   */
  private insignia(
    text: string,
    rect: { x: number; y: number; width: number; height: number },
    tint: number,
    scale: number,
  ): void {
    const base = Math.max(18, (text.length > 1 ? 34 : 30) * scale);
    const d = Math.max(14, Math.min(base, rect.height + 6 * scale));
    const cx = rect.x + rect.width / 2;
    const cy = this.direction === 'fall' ? rect.y + rect.height - d / 2 : rect.y + d / 2;
    const c = this.insigniaPool.next();
    c.position.set(cx, cy);
    c.width = c.height = d;
    c.tint = tint;
    const label = this.noteLabelPool.next();
    label.text = text;
    label.style.fontSize = d * (text.length > 1 ? 0.5 : 0.6);
    label.tint = luminance(tint) > 0.55 ? 0x111110 : 0xf5f2ec;
    label.position.set(cx - label.width / 2, cy - label.height / 2);
  }

  private placeLabel(
    text: string,
    rect: { x: number; y: number; width: number; height: number },
    tint: number,
    scale: number,
  ): void {
    const size = Math.min(
      22 * scale,
      Math.max(8 * scale, rect.width * (text.length > 1 ? 0.42 : 0.62)),
    );
    if (rect.height < size + 4) return;
    const label = this.noteLabelPool.next();
    label.text = text;
    label.style.fontSize = size;
    label.tint = luminance(tint) > 0.55 ? 0x111110 : 0xf5f2ec;
    label.position.set(
      rect.x + (rect.width - label.width) / 2,
      rect.y + rect.height - size - 3 * scale,
    );
  }

  destroy(): void {
    this.cerrado = true;
    this.manos?.destroy();
    this.resplandor.soltar();
    this.app.destroy(false, { children: true, texture: true });
  }

  private color(hex: string): number {
    let c = this.colorCache.get(hex);
    if (c === undefined) {
      c = hexToNumber(hex);
      this.colorCache.set(hex, c);
    }
    return c;
  }

  /** Coloca el video según la plantilla: de fondo (oscurecido, con o sin desenfoque) o en recuadro. */
  private drawVideo(scale: number, camera = false): void {
    const L = this.layout;
    const { layout, background } = this.settings;
    const sprite = this.videoSprite;
    this.videoDim.clear();
    this.videoBorder.clear();
    sprite.removeFromParent();
    this.videoDim.removeFromParent();
    this.videoBorder.removeFromParent();

    if (layout === 'background' && background?.kind === 'color') {
      this.videoDim.rect(0, 0, L.width, L.height).fill(hexToNumber(background.value));
      this.bgLayer.addChild(this.videoDim);
      return;
    }
    const { width: fw, height: fh } = this.videoSize;
    if (!this.videoFrame || fw === 0 || fh === 0) return;
    const wantsVideo =
      camera ||
      layout === 'camera-inset' ||
      (layout === 'background' && (background?.kind === 'video' || background?.kind === 'blur'));
    if (!wantsVideo) return;

    // Pedido 65: qué tan visible queda el video de las manos.
    sprite.alpha = Math.max(0, Math.min(1, (this.settings.estilo?.videoOpacidad ?? 100) / 100));
    // Copiar el cuadro a un lienzo propio (hasta 1920 px de ancho) y subirlo a la GPU.
    const cw = Math.min(1920, fw);
    const ch = Math.round((fh * cw) / fw);
    if (this.videoCanvas.width !== cw || this.videoCanvas.height !== ch) {
      this.videoCanvas.width = cw;
      this.videoCanvas.height = ch;
      this.videoTexture.source.resize(cw, ch);
    }
    this.videoCanvas.getContext('2d')!.drawImage(this.videoFrame, 0, 0, cw, ch);
    this.videoTexture.source.update();

    if (camera) {
      // Cámara arriba: el video ocupa todo el cuadro, sin oscurecer, y las notas caen sobre él.
      const r = coverRect(L.width, L.height, cw, ch);
      sprite.scale.set(r.width / cw);
      sprite.position.set(r.x, r.y);
      sprite.filters = [];
      this.bgLayer.addChild(sprite);
      return;
    }

    if (layout === 'background') {
      // Cubre todo el cuadro (recortando lo que sobre) y se oscurece para que las notas se lean.
      const s = Math.max(L.width / cw, L.height / ch);
      sprite.scale.set(s);
      sprite.position.set((L.width - cw * s) / 2, (L.height - ch * s) / 2);
      sprite.filters = background?.kind === 'blur' ? [this.videoBlur] : [];
      this.videoDim
        .rect(0, 0, L.width, L.height)
        .fill({ color: this.theme.background, alpha: 0.45 });
      this.bgLayer.addChild(sprite, this.videoDim);
      return;
    }

    // Recuadro arriba a la derecha.
    const w = L.width * 0.3;
    const h = (w * ch) / cw;
    const margin = 16 * scale;
    sprite.filters = [];
    sprite.scale.set(w / cw);
    sprite.position.set(L.width - w - margin, margin);
    this.videoBorder
      .rect(sprite.x - 1, sprite.y - 1, w + 2, h + 2)
      .stroke({ width: Math.max(1, scale), color: this.theme.guide });
    this.insetLayer.addChild(sprite, this.videoBorder);
  }

  private drawGuides(t: number): void {
    const g = this.guides.clear();
    const L = this.layout;
    const scale = L.height / 1080;
    if (this.settings.effects.octaveGuides) {
      for (const key of this.keyboard.keys) {
        if (key.pitch % 12 !== 0) continue;
        g.rect(Math.round(key.x * L.width), 0, 1, L.keyLineY);
      }
      g.fill({ color: this.theme.guide, alpha: 0.7 });
    }

    // Líneas de compás y de pulso que caen con la música (solo al reproducir una toma).
    this.barLabelPool.begin();
    if (
      this.settings.effects.beatGuides &&
      this.direction === 'fall' &&
      this.beats.length > 0 &&
      !this.vistaKit()
    ) {
      const span = L.keyLineY / L.pps;
      const thin = Math.max(1, Math.round(scale));
      for (const b of this.beats) {
        if (b.time < t) continue;
        if (b.time > t + span) break;
        const y = Math.round(L.keyLineY - (b.time - t) * L.pps);
        if (b.beat === 1) {
          g.rect(0, y - thin, L.width, thin * 2).fill({ color: this.theme.label, alpha: 0.32 });
          const label = this.barLabelPool.next();
          label.text = String(b.bar);
          label.style.fontSize = Math.round(11 * Math.max(1, scale));
          label.style.fill = this.theme.label;
          label.alpha = 0.75;
          label.position.set(Math.round(6 * scale), y - label.height - 2);
        } else {
          g.rect(0, y, L.width, thin).fill({ color: this.theme.guide, alpha: 0.55 });
        }
      }
    }
    this.barLabelPool.end();
  }

  /** Color de una nota: por mano (piano), por cuerda (guitarra) o por pieza (batería). */
  private colorNota(note: NoteEvent, colors: VisualSettings['colors']): number {
    const propio = this.carriles?.meta.get(note.id)?.color;
    // Pedido 42: un solo color para todas las notas, si se eligió.
    const unico = this.settings.estilo?.colorUnico;
    if (propio ?? unico) return this.color((propio ?? unico)!);
    const modo = this.settings.estilo?.colorModo ?? 'mano';
    if (modo === 'mano') return this.color(noteColor(note, colors));
    return this.color(
      colorSegunModo(
        note,
        {
          modo,
          division: this.settings.estilo?.teclaDivision ?? 60,
          colores: colors,
          rango: this.keyboard.range,
        },
        this.pistaDe.get(note.id) ?? 0,
      ),
    );
  }

  /** Cristal: el cuerpo de vidrio o el borde de luz, con el radio pedido (una vez por radio). */
  private texturaCristal(radio: number, parte: ParteCristal): Texture {
    const clave = `${parte}:${radio}`;
    let t = this.texturasCristal.get(clave);
    if (!t) {
      t = makeCristalTexture(radio, parte);
      this.texturasCristal.set(clave, t);
    }
    return t;
  }

  /** Textura de nota con el radio pedido (se arma una vez por radio). */
  private texturaNota(radio: number, brillante: boolean): Texture | null {
    const clave = `${radio}:${brillante}`;
    let t = this.texturasNota.get(clave);
    if (!t) {
      t = makeRoundedNoteTexture(radio, brillante);
      this.texturasNota.set(clave, t);
    }
    return t;
  }

  /**
   * Teclado realista (pedido 41): blancas con sombra y canto, negras con brillo; la tecla que
   * suena toma el color de su nota y baja un poco. Arriba, la sombra de la tapa.
   */
  /** Degradados del teclado (se arman una vez; espacio local de cada tecla). */
  private gradTeclas: { blanca: FillGradient; negra: FillGradient } | null = null;

  private drawTecladoRealista(colors: VisualSettings['colors']): void {
    const L = this.layout;
    const g = this.keys.clear();
    const kh = L.keyboardHeight;
    const baja = Math.max(1, kh * 0.02);
    const lineH = Math.max(2, Math.round(L.height * 0.003));
    this.gradTeclas ??= {
      blanca: new FillGradient({
        type: 'linear',
        start: { x: 0, y: 0 },
        end: { x: 0, y: 1 },
        textureSpace: 'local',
        colorStops: [
          { offset: 0, color: '#d9d9d6' },
          { offset: 0.07, color: '#fbfbf9' },
          { offset: 0.9, color: '#f0f0ee' },
          { offset: 1, color: '#d4d4d1' },
        ],
      }),
      negra: new FillGradient({
        type: 'linear',
        start: { x: 0, y: 0 },
        end: { x: 0, y: 1 },
        textureSpace: 'local',
        colorStops: [
          { offset: 0, color: '#030303' },
          { offset: 0.84, color: '#1b1b1b' },
          { offset: 0.86, color: '#4a4a4a' },
          { offset: 1, color: '#262626' },
        ],
      }),
    };
    const grad = this.gradTeclas;
    // Fondo oscuro detrás: las ranuras entre teclas blancas son ese fondo (bordes limpios).
    g.rect(0, L.keyLineY, L.width, kh).fill(0x0c0c0c);
    const luces: { x: number; w: number; negra: boolean; color: number; v: number }[] = [];
    for (const negras of [false, true]) {
      for (const key of this.keyboard.keys) {
        if (key.black !== negras) continue;
        const x = key.x * L.width;
        const w = key.width * L.width;
        const note = this.active.get(key.pitch);
        const a = this.aparecer(key.x, 1);
        const y = L.keyLineY + (1 - a) * kh * 0.7 + (note ? baja : 0);
        if (!negras) {
          const ranura = Math.max(1, Math.min(2, w * 0.08));
          g.roundRect(
            x + ranura / 2,
            y,
            Math.max(1, w - ranura),
            kh - (note ? baja : 0),
            Math.min(4, w * 0.14),
          ).fill({
            fill: grad.blanca,
            alpha: a,
          });
        } else {
          // Negras algo más anchas, con brillo a lo largo y la cara de adelante más clara.
          const ancho = w * 1.08;
          const bx = x - (ancho - w) / 2;
          g.roundRect(bx, y, ancho, L.blackKeyHeight, Math.min(3, ancho * 0.16)).fill({
            fill: grad.negra,
            alpha: a,
          });
          g.rect(bx + ancho * 0.2, y + 1, Math.max(1, ancho * 0.14), L.blackKeyHeight * 0.78).fill({
            color: 0xffffff,
            alpha: 0.1 * a,
          });
        }
        if (note)
          luces.push({
            x,
            w,
            negra: negras,
            color: this.colorNota(note, colors),
            v: note.velocity / 127,
          });
      }
    }
    const sombra = this.teclaPool.next();
    sombra.blendMode = 'normal';
    sombra.texture = this.texTecla.sombra;
    sombra.position.set(0, L.keyLineY);
    sombra.width = L.width;
    sombra.height = kh * 0.12;
    sombra.tint = 0xffffff;
    sombra.alpha = 0.85;
    // La sala a oscuras: el teclado se apaga y lo alumbran las notas.
    const oscuro =
      this.settings.effects.noteStyle === 'claro'
        ? 0
        : (this.settings.estilo?.penumbra ?? 45) / 100;
    this.penumbra.visible = oscuro > 0;
    this.penumbra.position.set(0, L.keyLineY);
    this.penumbra.width = L.width;
    this.penumbra.height = L.height - L.keyLineY;
    this.penumbra.alpha = 0.92 * oscuro;
    const derrame = this.settings.effects.keyGlow / 100;
    // La luz de la nota cae sobre la tecla y se derrama un poco a las vecinas.
    for (const l of luces) {
      if (derrame > 0) {
        // Abanico tenue sobre las teclas de al lado, más corto que la propia.
        const abanico = this.teclaPool.next();
        abanico.texture = this.texTecla.abanico;
        abanico.blendMode = 'add';
        abanico.tint = l.color;
        abanico.alpha = Math.min(1, 0.5 * derrame * (0.5 + 0.5 * l.v));
        const abre = L.keyboardHeight * 1.5;
        abanico.position.set(l.x + l.w / 2 - abre / 2, L.keyLineY);
        abanico.width = abre;
        abanico.height = kh;
      }
      const luz = this.teclaPool.next();
      luz.texture = this.texTecla.luz;
      luz.blendMode = 'add';
      luz.tint = lighten(l.color, 0.25);
      luz.alpha = Math.min(1, (l.negra ? 0.7 : 0.95) * (0.55 + 0.45 * l.v));
      const ancho = l.w * (l.negra ? 1.6 : 2.4);
      luz.position.set(l.x + l.w / 2 - ancho / 2, L.keyLineY);
      luz.width = ancho;
      luz.height = (l.negra ? L.blackKeyHeight : kh) * 1.0;
    }
    g.rect(0, L.keyLineY - lineH, L.width, lineH).fill(this.theme.keyLine);
  }

  /** Con muchas notas seguidas, cada una levanta menos polvo y chispas: se reparten entre todas. */
  private reparto(note: NoteEvent): number {
    return Math.min(1, NOTAS_A_FONDO / notasAntes(this.index, note.start, 0.5));
  }

  /** Polvo de luz (pedido 41, como en las referencias): hilos que suben de la tecla (`polvo.ts`). */
  private drawPolvo(t: number, scale: number, activo: boolean): void {
    this.humoPool.begin();
    const cantidad = this.settings.effects.sparks / 100;
    if (activo && cantidad > 0) {
      const L = this.layout;
      const e = this.settings.estilo ?? {};
      const altura = (e.polvoAltura ?? 100) / 100;
      const remolino = (e.polvoRemolino ?? 100) / 100;
      let n = 0;
      forEachNoteIn(this.index, t - VIDA_POLVO - 0.5, t, (note) => {
        if (n >= MAX_POLVO) return;
        const key = this.keyboard.key(note.pitch);
        if (!key) return;
        const ancho = key.width * L.width;
        this.granos.length = 0;
        this.polvo.nota(
          note,
          t,
          {
            cantidad,
            altura,
            remolino,
            x: key.x * L.width + ancho / 2,
            y: L.keyLineY - 2 * scale,
            // En los carriles anchos de la batería, los hilos sueltos se veían como rayas.
            ancho: Math.min(ancho, 44 * scale),
            escala: scale,
            reparto: this.reparto(note),
          },
          this.granos,
        );
        const tint = lighten(this.colorNota(note, this.settings.colors), 0.3);
        for (const g of this.granos) {
          if (n++ >= MAX_POLVO) return;
          const p = this.humoPool.next();
          p.position.set(g.x, g.y);
          p.width = p.height = g.tam * 1.7;
          p.tint = tint;
          p.alpha = Math.min(1, g.alfa);
        }
      });
    }
    this.humoPool.end();
  }

  /** Nombre de una pieza sobre su parche (se crea una vez). */
  private nombreParche(i: number): Text {
    let nombre = this.nombresParches.children[i] as Text | undefined;
    if (!nombre) {
      nombre = new Text({
        text: PIEZAS_BATERIA[i]!.nombre,
        style: { fontFamily: 'Archivo, sans-serif', fontSize: 12, fill: 0xe8e4dc, align: 'center' },
      });
      nombre.anchor.set(0.5);
      this.nombresParches.addChild(nombre);
    }
    return nombre;
  }

  /**
   * Golpe de batería estilo Phigros (pedido de Jacobo): barra limpia del color de la pieza con
   * borde blanco nítido, una línea de luz y un brillo suave detrás. El hi-hat abierto, hueco.
   */
  private barraGolpe(
    rect: { x: number; y: number; width: number; height: number },
    color: number,
    v: number,
    abierto: boolean,
    scale: number,
  ): void {
    const g = this.golpesGfx;
    const r = rect.height / 2;
    const borde = Math.max(1.5, 2.5 * scale);
    g.roundRect(
      rect.x - 4 * scale,
      rect.y - 4 * scale,
      rect.width + 8 * scale,
      rect.height + 8 * scale,
      r + 4 * scale,
    ).fill({
      color,
      alpha: 0.18 + 0.12 * v,
    });
    if (abierto) {
      g.roundRect(rect.x, rect.y, rect.width, rect.height, r)
        .fill({ color, alpha: 0.15 })
        .stroke({
          width: borde * 1.4,
          color,
          alpha: 0.95,
        });
      return;
    }
    g.roundRect(rect.x, rect.y, rect.width, rect.height, r)
      .fill({ color, alpha: 0.75 + 0.25 * v })
      .stroke({ width: borde, color: 0xffffff, alpha: 0.95 });
    g.roundRect(
      rect.x + rect.width * 0.12,
      rect.y + rect.height * 0.22,
      rect.width * 0.76,
      Math.max(1, rect.height * 0.18),
      r,
    ).fill({
      color: 0xffffff,
      alpha: 0.7,
    });
  }

  /** Estallido al golpear (estilo Phigros): un rombo que se abre y cuadritos que saltan. */
  private estallido(
    x: number,
    y: number,
    color: number,
    edad: number,
    semilla: number,
    scale: number,
  ): void {
    const g = this.golpesGfx;
    const k = edad / ESTALLIDO;
    const a = 1 - k;
    const lado = (18 + 46 * k) * scale;
    g.poly([x, y - lado, x + lado, y, x, y + lado, x - lado, y]).stroke({
      width: Math.max(1.5, 3 * scale * a),
      color: lighten(color, 0.5),
      alpha: 0.9 * a,
    });
    for (let i = 0; i < 7; i++) {
      const ang = azar(semilla, i) * Math.PI * 2;
      const dist = (14 + 70 * azar(semilla, i + 20)) * scale * Math.sqrt(k);
      const tam = (4 + 4 * azar(semilla, i + 40)) * scale * a;
      g.rect(
        x + Math.cos(ang) * dist - tam / 2,
        y + Math.sin(ang) * dist * 0.7 - tam / 2,
        tam,
        tam,
      ).fill({
        color: i % 2 ? 0xffffff : lighten(color, 0.3),
        alpha: a,
      });
    }
  }

  /** Soportes de la batería dibujada: trípodes de los platillos y patas de caja y tom de piso. */
  private soporte(g: Graphics, x: number, y: number, r: number, id: string): void {
    const piso = this.layout.height * 0.985;
    const linea = { width: Math.max(1.5, r * 0.05), color: 0x77736a, alpha: 0.85 };
    const tripode = (desdeY: number) => {
      g.moveTo(x, desdeY).lineTo(x, piso).stroke(linea);
      g.moveTo(x, piso - r * 0.35)
        .lineTo(x - r * 0.55, piso)
        .stroke(linea);
      g.moveTo(x, piso - r * 0.35)
        .lineTo(x + r * 0.55, piso)
        .stroke(linea);
    };
    if (id === 'hihat' || id === 'crash' || id === 'ride') tripode(y);
    else if (id === 'caja' || id === 'tom-piso') {
      g.moveTo(x - r * 0.8, y + r * 0.5)
        .lineTo(x - r * 0.95, piso)
        .stroke(linea);
      g.moveTo(x + r * 0.8, y + r * 0.5)
        .lineTo(x + r * 0.95, piso)
        .stroke(linea);
    } else if (id === 'tom-agudo' || id === 'tom-medio') {
      g.moveTo(x, y + r * 0.6)
        .lineTo(x, y + r * 1.8)
        .stroke(linea);
    } else if (id === 'bombo') {
      g.moveTo(x - r * 0.7, y + r * 0.7)
        .lineTo(x - r * 1.05, piso)
        .stroke(linea);
      g.moveTo(x + r * 0.7, y + r * 0.7)
        .lineTo(x + r * 1.05, piso)
        .stroke(linea);
    } else if (id === 'hihat-pie') {
      g.roundRect(x - r * 0.35, y - r * 0.1, r * 0.7, r * 1.1, r * 0.1).fill({
        color: 0x3d3d39,
        alpha: 0.9,
      });
    }
  }

  /** ¿Batería en la vista real (pedido 17)? */
  private vistaKit(): boolean {
    return this.carriles?.instrument === 'drums' && this.settings.show.drumView === 'kit';
  }

  /** Centro y radio (px) de una pieza en la batería real; `i` es su carril. */
  private piezaKit(i: number): { x: number; y: number; r: number } | null {
    const pieza = PIEZAS_BATERIA[i];
    const p = pieza ? KIT_REAL[pieza.id] : undefined;
    if (!p) return null;
    const L = this.layout;
    // En vertical el ancho manda: cada pieza cabe en su columna sin tocar a la vecina.
    const r = Math.min(p.r * Math.min(L.width, L.height), 0.042 * L.width);
    return { x: p.x * L.width, y: p.y * L.height, r };
  }

  /** Gema que baja derecho hasta el centro de su pieza y se hunde en ella al sonar. */
  private gemaKit(note: NoteEvent, t: number, alto: number) {
    const p = this.piezaKit(note.pitch);
    if (!p || note.start < t) return null;
    const fondo = p.y - (note.start - t) * this.layout.pps;
    if (fondo <= 0) return null;
    const ancho = p.r * (1.1 + 0.5 * (note.velocity / 127));
    return { x: p.x - ancho / 2, y: fondo - alto, width: ancho, height: alto };
  }

  /** La batería como una de verdad: cada pieza en su lugar, con su nombre. */
  private drawKit(g: Graphics): void {
    const t = this.tiempoActual;
    // Por pieza: el próximo golpe (anillo que se acerca) y el último (onda al golpear).
    const proximo = new Map<number, number>();
    const ultimo = new Map<number, number>();
    forEachNoteIn(this.index, t - 1, t + ANILLO, (n) => {
      if (n.start >= t) {
        if (!proximo.has(n.pitch) || n.start < proximo.get(n.pitch)!) proximo.set(n.pitch, n.start);
      } else if (t - n.start <= 1) {
        if ((ultimo.get(n.pitch) ?? -Infinity) < n.start) ultimo.set(n.pitch, n.start);
      }
    });
    for (let i = 0; i < PIEZAS_BATERIA.length; i++) {
      const p = this.piezaKit(i);
      if (!p) continue;
      const pieza = PIEZAS_BATERIA[i]!;
      const color = this.color(COLOR_PIEZA[i]!);
      const activa = this.active.has(i);
      const a = Math.max(0.001, this.aparecer(i, PIEZAS_BATERIA.length, true));
      // Viva (pedido de Jacobo): al golpe, los tambores rebotan y brillan y los platillos se mecen.
      const golpeUltimo = ultimo.get(i);
      const edadGolpe = golpeUltimo !== undefined ? t - golpeUltimo : Infinity;
      const rebote = Math.exp(-edadGolpe * 12);
      // Sin golpe reciente no se mece (sin(Infinito) no es un número).
      const meneo = Number.isFinite(edadGolpe)
        ? Math.sin(edadGolpe * 22) * Math.exp(-edadGolpe * 5)
        : 0;
      const r = p.r * (1 + 0.07 * rebote) * a;
      const encendida = activa || rebote > 0.2;
      this.soporte(g, p.x, p.y, p.r, pieza.id);
      const platillo = pieza.cruz || pieza.id === 'crash';
      if (platillo) {
        // Platillo dorado visto un poco de lado: anillos y campana.
        const ry = r * 0.36 * (1 + 0.45 * meneo);
        g.ellipse(p.x, p.y, r, ry).fill(encendida ? color : 0xb08d3c);
        for (const k of [0.82, 0.62, 0.42]) {
          g.ellipse(p.x, p.y, r * k, ry * k).stroke({
            width: Math.max(1, r * 0.02),
            color: 0xe6c87a,
            alpha: 0.5,
          });
        }
        g.ellipse(p.x, p.y, r * 0.18, ry * 0.3).fill(0xead39a);
        g.ellipse(p.x, p.y, r, ry).stroke({
          width: Math.max(1.5, r * 0.035),
          color: encendida ? 0xffffff : 0xe6c87a,
          alpha: 0.8,
        });
      } else if (pieza.id === 'bombo') {
        // Bombo de frente: aro, parche negro y el anillo del color de la pieza.
        g.circle(p.x, p.y, r)
          .fill(0x2a2a28)
          .stroke({ width: Math.max(2, r * 0.12), color: 0x5a5a55 });
        g.circle(p.x, p.y, r * 0.86).fill(encendida ? color : 0x171716);
        g.circle(p.x, p.y, r * 0.45).stroke({
          width: Math.max(2, r * 0.05),
          color,
          alpha: encendida ? 1 : 0.7,
        });
      } else {
        // Tambor visto desde arriba y un poco de frente: casco, parche claro y aro metálico.
        const ry = r * 0.62;
        const casco = r * 0.5;
        g.rect(p.x - r, p.y, r * 2, casco)
          .fill(this.color(COLOR_PIEZA[i]!))
          .rect(p.x - r, p.y, r * 2, casco)
          .fill({ color: 0x000000, alpha: 0.45 });
        g.ellipse(p.x, p.y + casco, r, ry).fill(0x1d1d1b);
        g.ellipse(p.x, p.y, r, ry).fill(encendida ? color : 0xd9d5cc);
        g.ellipse(p.x, p.y, r, ry).stroke({
          width: Math.max(2, r * 0.08),
          color: encendida ? 0xffffff : 0x8f8b82,
        });
      }
      // Anillo que se cierra sobre la pieza cuando se acerca el golpe (para anticiparlo).
      const viene = proximo.get(i);
      if (viene !== undefined) {
        const k = (viene - t) / ANILLO;
        g.ellipse(
          p.x,
          p.y,
          r * (1 + 1.4 * k),
          r * (platillo ? 0.36 : pieza.id === 'bombo' ? 1 : 0.62) * (1 + 1.4 * k),
        ).stroke({
          width: Math.max(2, r * 0.06),
          color,
          alpha: 0.85 * (1 - k),
        });
      }
      // Onda al golpear (estilo Guitar Hero).
      const golpe = ultimo.get(i);
      if (golpe !== undefined && t - golpe <= ONDA) {
        const k = (t - golpe) / ONDA;
        g.ellipse(
          p.x,
          p.y,
          r * (1 + 1.1 * k),
          r * (platillo ? 0.36 : pieza.id === 'bombo' ? 1 : 0.62) * (1 + 1.1 * k),
        ).stroke({
          width: Math.max(2, r * 0.16 * (1 - k)),
          color: lighten(color, 0.4),
          alpha: 0.9 * (1 - k),
        });
      }
      const nombre = this.nombreParche(i);
      nombre.style.fontSize = Math.max(9, Math.min(15, r * 0.26));
      nombre.style.fill = 0xe8e4dc;
      const debajo = platillo ? r * 0.36 : pieza.id === 'bombo' ? r : r * 0.62 + r * 0.5;
      nombre.position.set(p.x, p.y + debajo + nombre.style.fontSize);
    }
  }

  /** Mástil (guitarra y bajo) o parches (batería) en lugar del teclado. */
  private drawCarriles(c: Carriles): void {
    const L = this.layout;
    const g = this.keys.clear();
    const top = L.keyLineY;
    const h = L.keyboardHeight;
    const lineH = Math.max(2, Math.round(L.height * 0.003));
    if (c.instrument === 'drums' && this.vistaKit()) {
      this.drawKit(this.kitGfx);
    } else if (c.instrument === 'drums') {
      const w = L.width / c.trastes;
      g.rect(0, top, L.width, h).fill(this.theme.background);
      for (let i = 0; i < c.trastes; i++) {
        const color = this.color(COLOR_PIEZA[i]!);
        const activa = this.active.has(i);
        const r =
          Math.min(w * 0.4, h * 0.38) *
          (activa ? 1.08 : 1) *
          Math.max(0.001, this.aparecer(i, c.trastes, true));
        g.ellipse((i + 0.5) * w, top + h * 0.5, r, r * 0.8)
          .fill(activa ? color : 0x2e2e2b)
          .stroke({ width: Math.max(2, h * 0.03), color });
        const nombre = this.nombreParche(i);
        nombre.style.fontSize = Math.max(9, Math.min(16, w * 0.12, h * 0.12));
        nombre.style.fill = activa ? 0x1c1c1a : 0xe8e4dc;
        nombre.position.set((i + 0.5) * w, top + h * 0.5);
      }
    } else {
      const col = (L.width * this.anchoMastil) / c.trastes;
      const anchoMastil = L.width * this.anchoMastil;
      // Madera (pedido 41): palisandro con los bordes más oscuros y vetas suaves.
      g.rect(0, top, anchoMastil, h).fill(0x2e2116);
      g.rect(0, top, anchoMastil, h * 0.18).fill({ color: 0x000000, alpha: 0.35 });
      g.rect(0, top + h * 0.82, anchoMastil, h * 0.18).fill({ color: 0x000000, alpha: 0.35 });
      for (let v = 0; v < 7; v++) {
        g.rect(0, top + h * (0.12 + v * 0.13), anchoMastil, Math.max(1, h * 0.012)).fill({
          color: 0x4a3524,
          alpha: 0.35,
        });
      }
      // Marcas de nácar (3, 5, 7, 9, 12 doble, 15…).
      for (const f of [3, 5, 7, 9, 12, 15, 17, 19, 21]) {
        if (f >= c.trastes) continue;
        const x = (f + 0.5) * col;
        const r = Math.min(col, h) * 0.075;
        const marca = (y: number) => {
          g.circle(x, y, r).fill({ color: 0xece4cf, alpha: 0.85 });
          g.circle(x - r * 0.25, y - r * 0.25, r * 0.4).fill({ color: 0xffffff, alpha: 0.5 });
        };
        if (f === 12) {
          marca(top + h * 0.3);
          marca(top + h * 0.7);
        } else marca(top + h * 0.5);
      }
      // Cejuela de hueso y trastes de metal con brillo y sombra.
      for (let f = 1; f < c.trastes; f++) {
        const ancho = f === 1 ? Math.max(5, col * 0.09) : Math.max(2, col * 0.045);
        const a = this.aparecer(f, c.trastes);
        const y0 = top + (1 - a) * h * 0.5;
        if (f === 1) {
          g.rect(f * col - ancho / 2, y0, ancho, h * a).fill({ color: 0xeee6d4, alpha: a });
        } else {
          g.rect(f * col - ancho / 2 + ancho * 0.6, y0, ancho * 0.5, h * a).fill({
            color: 0x000000,
            alpha: 0.4 * a,
          });
          g.rect(f * col - ancho / 2, y0, ancho * 0.7, h * a).fill({ color: 0xb9b4aa, alpha: a });
          g.rect(f * col - ancho / 2, y0, Math.max(1, ancho * 0.25), h * a).fill({
            color: 0xffffff,
            alpha: 0.55 * a,
          });
        }
      }
      // Cuerdas: la 1 arriba (como en la tablatura), más gruesas y entorchadas las graves.
      const fila = (cuerda: number) => top + (h * (cuerda - 0.5)) / c.cuerdas;
      // Pedido 63 (Whammy): la cuerda que suena vibra y se enciende desde el traste pisado.
      const sonando = new Map<number, number>();
      for (const pitch of this.active.keys()) {
        sonando.set((pitch % c.cuerdas) + 1, Math.floor(pitch / c.cuerdas));
      }
      const t = this.tiempoActual;
      for (let s = 1; s <= c.cuerdas; s++) {
        const grosor = Math.max(1, (0.6 + s * 0.35) * (h / 160));
        // Cada cuerda se tiende de izquierda a derecha, una tras otra.
        const a = this.aparecer(s, c.cuerdas + 2);
        const largo = anchoMastil * a;
        const entorchada = c.cuerdas === 4 || s >= 4;
        g.rect(0, fila(s) - grosor / 2 + grosor * 0.6, largo, grosor * 0.6).fill({
          color: 0x000000,
          alpha: 0.45,
        });
        g.rect(0, fila(s) - grosor / 2, largo, grosor).fill(entorchada ? 0xb0a48c : 0xd6d2ca);
        g.rect(0, fila(s) - grosor / 2, largo, Math.max(0.6, grosor * 0.35)).fill({
          color: 0xffffff,
          alpha: 0.55,
        });
        const traste = sonando.get(s);
        if (traste !== undefined && a >= 1) {
          // Desde el traste pisado hasta el final del mástil: una onda que tiembla, con su color.
          const color = this.color(COLOR_CUERDA[s - 1]!);
          const desde = Math.max(0, traste * col);
          const y = fila(s);
          const amplitud = Math.min(grosor * 2.2, (h / c.cuerdas) * 0.16);
          const tramos = 48;
          const onda = (k: number) => {
            const u = k / tramos;
            // Quieta en los extremos (traste y puente), más abierta al medio.
            return y + Math.sin(u * Math.PI) * Math.sin(u * Math.PI * 6 + t * 60) * amplitud;
          };
          for (const [ancho, alfa] of [
            [grosor * 4, 0.18],
            [grosor * 1.6, 1],
          ] as const) {
            g.moveTo(desde, onda(0));
            for (let k = 1; k <= tramos; k++)
              g.lineTo(desde + ((largo - desde) * k) / tramos, onda(k));
            g.stroke({ width: ancho, color, alpha: alfa });
          }
          this.cuerdaPua = s;
        }
      }
      // La púa: va hacia la cuerda que se tocó último, cerca del final del mástil.
      if (this.cuerdaPua !== null && c.instrument === 'guitar') {
        const destino = fila(this.cuerdaPua);
        this.puaY = this.puaY === null ? destino : this.puaY + (destino - this.puaY) * 0.25;
        const px = anchoMastil - col * 0.55;
        const lado = Math.min(col * 0.42, (h / c.cuerdas) * 1.1);
        const py = this.puaY - lado * 0.15;
        g.poly([
          px - lado * 0.5,
          py - lado * 0.45,
          px + lado * 0.5,
          py - lado * 0.45,
          px,
          py + lado * 0.6,
        ])
          .fill({ color: 0xff9f1c, alpha: 0.95 })
          .stroke({ width: Math.max(1, lado * 0.06), color: 0xffd9a0, alpha: 0.9 });
      }
      // Donde se pisa ahora: un brillo con el color de la cuerda y un centro claro.
      for (const pitch of this.active.keys()) {
        const traste = Math.floor(pitch / c.cuerdas);
        const cuerda = (pitch % c.cuerdas) + 1;
        const r = Math.min(col * 0.38, (h / c.cuerdas) * 0.42);
        const x = (traste + 0.5) * col;
        const color = this.color(COLOR_CUERDA[cuerda - 1]!);
        g.circle(x, fila(cuerda), r * 1.6).fill({ color, alpha: 0.25 });
        g.circle(x, fila(cuerda), r).fill(color);
        g.circle(x, fila(cuerda), r * 0.45).fill({ color: 0xffffff, alpha: 0.75 });
      }
    }
    // En la batería real cada pieza es su propia meta: no hay línea de aterrizaje.
    if (!this.vistaKit()) g.rect(0, top - lineH, L.width, lineH).fill(this.theme.keyLine);
  }

  private drawKeyboard(colors: VisualSettings['colors']): void {
    limpiar(this.kitGfx);
    this.teclaPool.begin();
    this.penumbra.visible = false;
    if (this.carriles) {
      this.teclaPool.end();
      this.drawCarriles(this.carriles);
      return;
    }
    if ((this.settings.estilo?.teclado ?? 'realista') === 'realista') {
      this.drawTecladoRealista(colors);
      this.teclaPool.end();
      return;
    }
    this.teclaPool.end();
    const L = this.layout;
    const g = this.keys.clear();
    const th = this.theme;
    const lineH = Math.max(2, Math.round(L.height * 0.003));

    for (const key of this.keyboard.keys) {
      const x = key.x * L.width;
      const w = key.width * L.width;
      const note = this.active.get(key.pitch);
      const lit = note ? this.colorNota(note, colors) : undefined;
      // Entrada: cada tecla sube desde abajo, de izquierda a derecha.
      const a = this.aparecer(key.x, 1);
      const dy = (1 - a) * L.keyboardHeight * 0.7;
      if (!key.black) {
        g.rect(x + 0.5, L.keyLineY + dy, w - 1, L.keyboardHeight).fill({
          color: lit ?? th.whiteKey,
          alpha: a,
        });
        g.rect(x + 0.5, L.keyLineY + dy + L.keyboardHeight - 3, w - 1, 3).fill({
          color: th.whiteKeyEdge,
          alpha: a,
        });
      } else {
        g.rect(x, L.keyLineY + dy, w, L.blackKeyHeight).fill({
          color: lit ?? th.blackKey,
          alpha: a,
        });
      }
    }
    // Línea de aterrizaje
    g.rect(0, L.keyLineY - lineH, L.width, lineH).fill(th.keyLine);
  }

  private drawPedal(t: number): void {
    const L = this.layout;
    const g = this.pedal.clear();
    if (this.background !== 'transparent') {
      const color = this.background === 'theme' ? this.theme.background : this.background;
      g.rect(0, L.pedalY, L.width, L.pedalHeight).fill(color);
    }
    const show = this.settings.show.pedals;
    if (show.length === 0) {
      this.pedalLabel.visible = false;
      return;
    }
    const levels = pedalLevels(this.pedals, t);
    const fontSize = Math.round(L.pedalHeight * 0.55);
    const label = this.pedalLabel;
    label.visible = true;
    label.style.fontSize = fontSize;
    label.style.fill = this.theme.label;
    label.position.set(Math.round(L.height * 0.012), L.pedalY + (L.pedalHeight - fontSize) / 2 - 1);

    // Barra continua: el largo es el valor del pedal (medio pedal incluido).
    const x0 = label.x + label.width + L.height * 0.012;
    const barH = Math.max(3, Math.round(L.pedalHeight * 0.32));
    const y = L.pedalY + (L.pedalHeight - barH) / 2;
    const kinds = show.filter((k) => k === 'sustain' || levels[k] > 0);
    const slot = (L.width - x0 - L.height * 0.012) / Math.max(1, kinds.length);
    kinds.forEach((kind, i) => {
      const x = x0 + i * slot;
      const w = slot - (kinds.length > 1 ? L.height * 0.012 : 0);
      g.rect(x, y, w, barH).fill(this.theme.pedalTrack);
      if (levels[kind] > 0) g.rect(x, y, w * levels[kind], barH).fill(this.theme.pedal);
    });
  }
}

/** Halo suave para el brillo de las teclas (solo dentro del visualizador, DESIGN §6). */
function makeGlowTexture(): Texture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return Texture.from(canvas);
}

/** Mezcla un color con blanco (0 = igual, 1 = blanco): chispas del color de la nota pero claras. */
function lighten(color: number, amount: number): number {
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  return (mix((color >> 16) & 255) << 16) | (mix((color >> 8) & 255) << 8) | mix(color & 255);
}

/** Cuerpo de nota "brillante": borde de luz y un leve degradado (el color sale del tinte). */
function makeNoteTexture(): Texture {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const r = NOTE_RADIUS + 1;
  const body = ctx.createLinearGradient(0, 0, 0, size);
  body.addColorStop(0, 'rgb(255,255,255)');
  body.addColorStop(0.5, 'rgb(225,225,225)');
  body.addColorStop(1, 'rgb(200,200,200)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, r);
  ctx.fill();
  ctx.strokeStyle = 'rgb(255,255,255)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(1, 1, size - 2, size - 2, r - 1);
  ctx.stroke();
  return Texture.from(canvas);
}

/** Nota redondeada (pedido 41): el radio que se pidió; con brillo, un degradé suave. */
function makeRoundedNoteTexture(radio: number, brillante: boolean): Texture {
  const size = Math.max(16, radio * 2 + 12);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  if (brillante) {
    const g = ctx.createLinearGradient(0, 0, size, 0);
    g.addColorStop(0, 'rgb(215,215,215)');
    g.addColorStop(0.5, 'rgb(255,255,255)');
    g.addColorStop(1, 'rgb(215,215,215)');
    ctx.fillStyle = g;
  } else ctx.fillStyle = 'rgb(255,255,255)';
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, radio);
  ctx.fill();
  return Texture.from(canvas);
}

/**
 * Nota de cristal (referencia de Jacobo): el cuerpo es vidrio traslúcido, más claro abajo; el
 * borde, una línea de luz con un filo interior. Se tiñen con el color de la nota.
 */
type ParteCristal = 'cuerpo' | 'borde' | 'satin' | 'filo';

function makeCristalTexture(radio: number, parte: ParteCristal): Texture {
  const size = Math.max(24, radio * 2 + (parte === 'satin' ? 28 : 16));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.beginPath();
  if (parte === 'satin') {
    // Cuerpo lleno algo apagado; la luz entra por los bordes y se va al centro.
    ctx.roundRect(1, 1, size - 2, size - 2, radio + 2);
    ctx.fillStyle = 'rgb(200,200,200)';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.shadowColor = 'rgba(255,255,255,0.95)';
    ctx.shadowBlur = 9;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(0, 0, size, size, radio + 3);
    ctx.stroke();
    ctx.restore();
  } else if (parte === 'filo') {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.roundRect(1.5, 1.5, size - 3, size - 3, radio + 1);
    ctx.stroke();
  } else if (parte === 'cuerpo') {
    const g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, 'rgba(255,255,255,0.22)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.32)');
    g.addColorStop(1, 'rgba(255,255,255,0.62)');
    ctx.fillStyle = g;
    ctx.roundRect(1, 1, size - 2, size - 2, radio + 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,1)';
    ctx.lineWidth = 3;
    ctx.roundRect(2, 2, size - 4, size - 4, radio + 1);
    ctx.stroke();
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.roundRect(5, 5, size - 10, size - 10, Math.max(1, radio - 2));
    ctx.stroke();
  }
  return Texture.from(canvas);
}

/** Estela de la nota de cristal: rayos verticales que se apagan hacia arriba. */
function makeEstelaTexture(): Texture {
  const w = 64;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  for (let x = 0; x < w; x += 2) {
    const fuerza = 0.25 + 0.75 * Math.abs(Math.sin(x * 1.7) * Math.cos(x * 0.43));
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, `rgba(255,255,255,${(0.55 * fuerza).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(x, h * (0.25 * (1 - fuerza)), 1.5, h);
  }
  ctx.globalCompositeOperation = 'destination-in';
  const gx = ctx.createLinearGradient(0, 0, w, 0);
  gx.addColorStop(0, 'rgba(0,0,0,0)');
  gx.addColorStop(0.2, 'rgba(0,0,0,1)');
  gx.addColorStop(0.8, 'rgba(0,0,0,1)');
  gx.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gx;
  ctx.fillRect(0, 0, w, h);
  return Texture.from(canvas);
}

/** Núcleo del brillo interno: una franja clara que se apaga hacia los bordes y las puntas. */
function makeNucleoTexture(): Texture {
  const w = 32;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const gx = ctx.createLinearGradient(0, 0, w, 0);
  gx.addColorStop(0, 'rgba(255,255,255,0)');
  gx.addColorStop(0.5, 'rgba(255,255,255,0.95)');
  gx.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gx;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-in';
  const gy = ctx.createLinearGradient(0, 0, 0, h);
  gy.addColorStop(0, 'rgba(0,0,0,0)');
  gy.addColorStop(0.12, 'rgba(0,0,0,1)');
  gy.addColorStop(0.88, 'rgba(0,0,0,1)');
  gy.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gy;
  ctx.fillRect(0, 0, w, h);
  return Texture.from(canvas);
}

/** Puntito de polvo de luz: brillante en el centro. */
/** Sombra del teclado con la sala a oscuras: más cerrada hacia abajo, lejos de las notas. */
function makePenumbraTexture(): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,255,255,0.78)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.95)');
  g.addColorStop(1, 'rgba(255,255,255,1)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 128);
  return Texture.from(canvas);
}

function makeHumoTexture(): Texture {
  const size = 16;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return Texture.from(canvas);
}

/**
 * Teclas como en las referencias (pedido 41): blancas casi puras con un leve degradé y líneas
 * finas entre ellas, negras con un brillo apenas; la luz de la nota que cae sobre la tecla, y la
 * sombra de la tapa arriba.
 */
function makeTeclaTextures(): Record<'blanca' | 'negra' | 'luz' | 'sombra' | 'abanico', Texture> {
  const lienzo = (w: number, h: number, pintar: (c: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    pintar(canvas.getContext('2d')!);
    return Texture.from(canvas);
  };
  const blanca = lienzo(32, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgb(232,232,230)');
    g.addColorStop(0.08, 'rgb(250,250,248)');
    g.addColorStop(0.9, 'rgb(240,240,238)');
    g.addColorStop(1, 'rgb(222,222,220)');
    c.fillStyle = g;
    c.fillRect(0, 0, 32, 256);
    c.fillStyle = 'rgba(20,20,20,0.85)';
    c.fillRect(0, 0, 1.5, 256);
  });
  const negra = lienzo(32, 160, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 160);
    g.addColorStop(0, 'rgb(8,8,8)');
    g.addColorStop(0.88, 'rgb(22,22,22)');
    g.addColorStop(0.9, 'rgb(48,48,48)');
    g.addColorStop(1, 'rgb(30,30,30)');
    c.fillStyle = g;
    c.fillRect(0, 0, 32, 160);
    const brillo = c.createLinearGradient(0, 0, 32, 0);
    brillo.addColorStop(0.15, 'rgba(255,255,255,0)');
    brillo.addColorStop(0.3, 'rgba(255,255,255,0.12)');
    brillo.addColorStop(0.45, 'rgba(255,255,255,0)');
    c.fillStyle = brillo;
    c.fillRect(0, 0, 32, 140);
  });
  const luz = lienzo(64, 128, (c) => {
    const gy = c.createLinearGradient(0, 0, 0, 128);
    gy.addColorStop(0, 'rgba(255,255,255,1)');
    gy.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    gy.addColorStop(1, 'rgba(255,255,255,0.12)');
    c.fillStyle = gy;
    c.fillRect(0, 0, 64, 128);
    c.globalCompositeOperation = 'destination-in';
    const gx = c.createLinearGradient(0, 0, 64, 0);
    gx.addColorStop(0, 'rgba(0,0,0,0)');
    gx.addColorStop(0.3, 'rgba(0,0,0,1)');
    gx.addColorStop(0.7, 'rgba(0,0,0,1)');
    gx.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gx;
    c.fillRect(0, 0, 64, 128);
  });
  const sombra = lienzo(4, 64, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.8)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 4, 64);
  });
  // Luz que se abre en abanico desde la línea de golpe sobre las teclas vecinas.
  const abanico = lienzo(192, 128, (c) => {
    const g = c.createRadialGradient(96, 0, 4, 96, 0, 110);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.34)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 192, 128);
  });
  return { blanca, negra, luz, sombra, abanico };
}

/** Halo suave alrededor de una nota (rectángulo redondeado desenfocado). */
function makeHaloTexture(): Texture {
  const size = HALO_EDGE * 2 + 8;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.filter = 'blur(' + HALO_EDGE / 3 + 'px)';
  ctx.fillStyle = 'white';
  ctx.beginPath();
  ctx.roundRect(
    HALO_EDGE * 0.6,
    HALO_EDGE * 0.6,
    size - HALO_EDGE * 1.2,
    size - HALO_EDGE * 1.2,
    6,
  );
  ctx.fill();
  return Texture.from(canvas);
}

/** Haz de luz vertical: brillante abajo (la tecla), transparente arriba y suave a los lados. */
function makeBeamTexture(): Texture {
  const w = 32;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const vertical = ctx.createLinearGradient(0, h, 0, 0);
  vertical.addColorStop(0, 'rgba(255,255,255,1)');
  vertical.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  vertical.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = vertical;
  ctx.fillRect(0, 0, w, h);
  // Bordes laterales suaves.
  ctx.globalCompositeOperation = 'destination-in';
  const sides = ctx.createLinearGradient(0, 0, w, 0);
  sides.addColorStop(0, 'rgba(0,0,0,0)');
  sides.addColorStop(0.5, 'rgba(0,0,0,1)');
  sides.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sides;
  ctx.fillRect(0, 0, w, h);
  return Texture.from(canvas);
}

const LABEL_FONT = 'impromptu-etiquetas';
const NOTE_NAMES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];

/** Fuente de mapa de bits (Archivo 600, DESIGN §3) para dedos y nombres: se dibuja en la GPU. */
function installLabelFont(): void {
  if (BitmapFont.install && !installLabelFont.done) {
    BitmapFont.install({
      name: LABEL_FONT,
      style: {
        fontFamily: 'Archivo, system-ui, sans-serif',
        fontSize: 40,
        fontWeight: '600',
        fill: 0xffffff,
      },
      chars: [['0', '9'], 'DoReMiFaSolLaSi#·'],
      resolution: 2,
    });
    installLabelFont.done = true;
  }
}
installLabelFont.done = false;

/** Texto de la etiqueta de una nota: dedo, nombre o ambos ("3·Mi"). */
function labelFor(note: NoteEvent, fingers: boolean, names: boolean): string {
  const finger = fingers && note.finger ? String(note.finger) : '';
  const name = names ? NOTE_NAMES[note.pitch % 12]! : '';
  return finger && name ? `${finger}·${name}` : finger || name;
}

/** Luminancia relativa aproximada (0–1) de un color 0xRRGGBB. */
function luminance(color: number): number {
  const r = ((color >> 16) & 255) / 255;
  const g = ((color >> 8) & 255) / 255;
  const b = (color & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
