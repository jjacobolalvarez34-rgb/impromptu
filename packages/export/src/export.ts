import { Piano, Sintes, takeVoices } from '@impromptu/audio';
import type {
  AfinacionesElegidas,
  ConfigBateria,
  ConfigGuitarra,
  KeyboardCalibration,
  Take,
} from '@impromptu/core';
import { Visualizer } from '@impromptu/render';
import type { VisualSettings } from '@impromptu/render';
import type { CamaraBateria, LacaBateria } from '@impromptu/render/bateria3d';
import type { ModeloGuitarra } from '@impromptu/render/guitarra3d';
import {
  ALL_FORMATS,
  AudioBufferSource,
  BlobSource,
  BufferTarget,
  CanvasSink,
  Input,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  WebMOutputFormat,
  canEncodeAudio,
  canEncodeVideo,
} from 'mediabunny';
import { TAIL, fadeOut, frameCount, frameSize, frameTime } from './formats';
import type { Aspect, FrameRate, Resolution } from './formats';
import { avisosHastaCancelar, crearRespiro } from './respiro';

export interface ExportOptions {
  take: Take;
  settings: VisualSettings;
  aspect: Aspect;
  resolution: Resolution;
  fps: FrameRate;
  /** Piano ya cargado cuyas muestras se reutilizan; sin él, el video sale sin audio. */
  piano?: Piano | null;
  /** Guitarra, bajo y batería del estudio (con la batería grabada ya cargada). */
  sintes?: Sintes | null;
  /**
   * Audio propio de la pieza (MP3, WAV…) que suena en lugar del piano. `offset`: segundo
   * de la toma en que suena el segundo 0 del archivo (MediaRef.offset).
   */
  ownAudio?: { buffer: AudioBuffer; offset: number } | null;
  /**
   * Video de la cámara para las plantillas que lo usan. Cada cuadro sale decodificado del
   * archivo en el instante exacto (no del reproductor), con su desfase y su calibración.
   */
  video?: { file: Blob; offset: number; calibration?: KeyboardCalibration } | null;
  /**
   * Pedido 63: guitarra o bajo en 3D (como en el estudio con "Guitarra en 3D"). Si viene, cada
   * cuadro sale de la escena 3D en vez del visualizador, con la intro de la cámara al empezar.
   */
  guitarra3d?: OpcionesVideo3D | null;
  /** Lo mismo con la batería en 3D. */
  bateria3d?: OpcionesVideoBateria | null;
  /** false: el video sale sin el sonido de la app (el audio propio va aparte). */
  sonido?: boolean;
  /** Carpeta de los modelos 3D, para las manos del piano (`show.manosPiano`). */
  baseModelos?: string;
  onProgress?: (progress: ExportProgress) => void;
  signal?: AbortSignal;
}

export interface OpcionesVideo3D {
  /** Id del modelo (`MODELOS_GUITARRA`) o null para la guitarra sencilla. */
  modelo: ModeloGuitarra['id'] | null;
  /** Carpeta de los modelos (`modelos3d/` de la web). */
  base: string;
  camara: 'baja' | 'frente' | 'arriba';
  intro: boolean;
  mano: boolean;
  neon: boolean;
  /** Flechas de rasgueo junto al mástil. */
  rasgueos: boolean;
  /** Acorde y tablatura al lado (abajo en vertical). */
  panel: boolean;
  colores: ConfigGuitarra;
  afinaciones: AfinacionesElegidas;
}

export interface OpcionesVideoBateria {
  camara: CamaraBateria;
  laca: LacaBateria;
  /** Kit, piezas, tamaños y colores; vacío, la de rock. */
  kit: ConfigBateria;
  intro: boolean;
  /** Las baquetas y la letra (R, L) de cada golpe. */
  baquetas: boolean;
}

/** Lo que dibuja los cuadros: el visualizador, la guitarra 3D o la batería 3D. */
interface Dibujante {
  canvas: HTMLCanvasElement;
  render(t: number): void;
  destroy(): void;
}

interface Dibujante3D extends Dibujante {
  /** Segundos de intro antes de que empiece la pieza. */
  readonly entrada: number;
}

/** La batería 3D lista para dibujar cuadros (la usan el video y su vista previa). */
export async function bateria3dParaVideo(
  take: Take,
  tam: { width: number; height: number; resolution: number },
  o: OpcionesVideoBateria,
) {
  const { Bateria3D } = await import('@impromptu/render/bateria3d');
  const b = await Bateria3D.create(tam);
  b.setCamara(o.camara);
  b.setLaca(o.laca);
  b.setKit(o.kit);
  b.setIntro(o.intro);
  b.setBaquetas(o.baquetas);
  b.setTake(take);
  return b;
}

/** La guitarra 3D lista para dibujar; la usan el video y su vista previa, para que salgan iguales. */
export async function guitarra3dParaVideo(
  take: Take,
  medidas: { width: number; height: number; resolution: number },
  o: OpcionesVideo3D,
) {
  const { Guitarra3D } = await import('@impromptu/render/guitarra3d');
  const g = await Guitarra3D.create(medidas);
  g.setCamara(o.camara);
  g.setIntro(o.intro);
  g.setNeon(o.neon);
  g.setRasgueos(o.rasgueos);
  g.setPanel(o.panel);
  // La pieza va antes que el modelo: el bajo y el ukelele traen el suyo.
  g.setAfinacion(o.afinaciones);
  g.setTake(take);
  await g.setModelo(o.modelo, o.base);
  await g.setMano(o.mano);
  g.setColores(o.colores);
  return g;
}

export interface ExportProgress {
  phase: 'audio' | 'video' | 'final';
  /** 0–1 */
  value: number;
}

export interface ExportResult {
  blob: Blob;
  extension: 'mp4' | 'webm';
  width: number;
  height: number;
  frames: number;
}

export type ExportError = 'unsupported' | 'cancelled';

export class ExportFailure extends Error {
  constructor(readonly reason: ExportError) {
    super(reason);
  }
}

const SAMPLE_RATE = 48_000;

/**
 * Elige contenedor y códecs según lo que el navegador sabe codificar (BUGS B-011):
 * MP4 con H.264 + AAC; si no, WebM con VP9 + Opus.
 */
export async function chooseFormat(width: number, height: number) {
  const size = { width, height };
  if ((await canEncodeVideo('avc', size)) && (await canEncodeAudio('aac'))) {
    return { extension: 'mp4' as const, video: 'avc' as const, audio: 'aac' as const };
  }
  if ((await canEncodeVideo('vp9', size)) && (await canEncodeAudio('opus'))) {
    return { extension: 'webm' as const, video: 'vp9' as const, audio: 'opus' as const };
  }
  return null;
}

/**
 * Exporta la toma a video. Cada cuadro se dibuja solo con t = N / fps (render offline
 * determinista, ADR-004): nunca se graba la pantalla.
 */
export async function exportVideo(opts: ExportOptions): Promise<ExportResult> {
  const { take, fps, signal } = opts;
  const avisar = avisosHastaCancelar(opts.onProgress, signal);
  const { width, height } = frameSize(opts.aspect, opts.resolution);
  const format = await chooseFormat(width, height);
  if (!format) throw new ExportFailure('unsupported');
  const check = () => {
    if (signal?.aborted) throw new ExportFailure('cancelled');
  };

  // 1. Audio: el piano se toca en un OfflineAudioContext, más rápido que el tiempo real.
  let audio: AudioBuffer | null = null;
  if (opts.ownAudio) {
    avisar({ phase: 'audio', value: 0 });
    audio = await renderOwnAudio(take, opts.ownAudio.buffer, opts.ownAudio.offset);
    check();
  } else if (
    opts.sonido !== false &&
    (opts.piano?.loaded || take.tracks.some((t) => t.instrument !== 'piano' && t.notes.length > 0))
  ) {
    avisar({ phase: 'audio', value: 0 });
    audio = await renderPianoAudio(
      take,
      opts.piano ?? null,
      (value) => avisar({ phase: 'audio', value }),
      signal,
      opts.sintes ?? null,
    );
    check();
  }

  // 2. Video
  const output = new Output({
    format:
      format.extension === 'mp4'
        ? new Mp4OutputFormat({ fastStart: 'in-memory' })
        : new WebMOutputFormat(),
    target: new BufferTarget(),
  });
  const en3d: Dibujante3D | null = opts.guitarra3d
    ? await guitarra3dParaVideo(take, { width, height, resolution: 1 }, opts.guitarra3d)
    : opts.bateria3d
      ? await bateria3dParaVideo(take, { width, height, resolution: 1 }, opts.bateria3d)
      : null;
  const viz = en3d
    ? null
    : await Visualizer.create({
        width,
        height,
        resolution: 1,
        preserveDrawingBuffer: true,
        animaciones: false,
      });
  const dibujante: Dibujante = (en3d ?? viz)!;
  try {
    viz?.setTake(take);
    viz?.setSettings(opts.settings);
    if (opts.settings.show.manosPiano && opts.baseModelos) await viz?.setManos(opts.baseModelos);
    const video = new CanvasSource(dibujante.canvas, {
      codec: format.video,
      bitrate: QUALITY_HIGH,
      keyFrameInterval: 2,
    });
    output.addVideoTrack(video, { frameRate: fps });
    const audioSource = audio
      ? new AudioBufferSource({ codec: format.audio, bitrate: QUALITY_HIGH })
      : null;
    if (audioSource) output.addAudioTrack(audioSource);
    await output.start();

    // La intro de la vista 3D va antes de que empiece la pieza.
    const entrada = en3d?.entrada ?? 0;
    if (audioSource && audio) await audioSource.add(conSilencio(audio, entrada));

    const total = frameCount(take.duration + entrada, fps);
    const frames = opts.video ? await videoFrames(opts.video, total, fps) : null;
    viz?.setCalibration(opts.video?.calibration ?? null);
    const respiro = crearRespiro();
    for (let i = 0; i < total; i++) {
      const pausa = await respiro();
      if (signal?.aborted) {
        await output.cancel();
        throw new ExportFailure('cancelled');
      }
      if (frames) {
        const frame = await frames.next(i);
        viz?.setVideoFrame(frame?.canvas ?? null, frame?.width ?? 0, frame?.height ?? 0);
      }
      dibujante.render(frameTime(i, fps) - entrada);
      await video.add(frameTime(i, fps), 1 / fps);
      if (pausa || i % 15 === 0) avisar({ phase: 'video', value: i / total });
    }
    avisar({ phase: 'final', value: 1 });
    await output.finalize();
    const buffer = output.target.buffer;
    if (!buffer) throw new Error('El archivo quedó vacío');
    return {
      blob: new Blob([buffer], { type: format.extension === 'mp4' ? 'video/mp4' : 'video/webm' }),
      extension: format.extension,
      width,
      height,
      frames: total,
    };
  } finally {
    dibujante.destroy();
  }
}

/** El mismo audio con `segundos` de silencio delante. */
function conSilencio(audio: AudioBuffer, segundos: number): AudioBuffer {
  const delante = Math.round(segundos * audio.sampleRate);
  if (delante <= 0) return audio;
  const { numberOfChannels, sampleRate } = audio;
  const salida = new AudioBuffer({ numberOfChannels, sampleRate, length: audio.length + delante });
  for (let c = 0; c < numberOfChannels; c++)
    salida.copyToChannel(audio.getChannelData(c), c, delante);
  return salida;
}

/** Cada cuánto (s de audio) el render offline se detiene a informar y a revisar si se canceló. */
const AUDIO_STEP = 5;

/**
 * Audio de la toma con el piano incluido, hecho fuera de tiempo real. Se pausa cada
 * AUDIO_STEP segundos para informar el avance y permitir cancelar (el navegador no deja
 * interrumpir un OfflineAudioContext; si se cancela, simplemente no se reanuda).
 */
export async function renderPianoAudio(
  take: Take,
  source: Piano | null,
  onProgress?: (value: number) => void,
  signal?: AbortSignal,
  sintesFuente?: Sintes | null,
): Promise<AudioBuffer> {
  const seconds = take.duration + TAIL;
  const length = Math.ceil(seconds * SAMPLE_RATE);
  const context = new OfflineAudioContext(2, length, SAMPLE_RATE);
  const piano = new Piano(context);
  if (source) piano.shareSamplesFrom(source);
  // Guitarra, bajo y batería (fase 9) se sintetizan aquí mismo.
  const sintes = new Sintes(context);
  if (sintesFuente) {
    // Los sonidos grabados que aún bajan se esperan: el video suena igual que el estudio.
    await sintesFuente.esperarBancos();
    sintes.compartirBateria(sintesFuente);
  }
  for (const voice of takeVoices(take)) {
    if (!voice.instrument || voice.instrument === 'piano')
      piano.play(voice, voice.start, voice.release);
    else sintes.play(voice, voice.start, voice.release);
  }

  return new Promise<AudioBuffer>((resolve, reject) => {
    for (let t = AUDIO_STEP; t < seconds; t += AUDIO_STEP) {
      void context.suspend(t).then(() => {
        if (signal?.aborted) return reject(new ExportFailure('cancelled'));
        onProgress?.(t / seconds);
        void context.resume();
      });
    }
    signal?.addEventListener('abort', () => reject(new ExportFailure('cancelled')), { once: true });
    context.startRendering().then((b) => resolve(fadeOut(b)), reject);
  });
}

/** Audio propio colocado en la línea de tiempo de la toma, a 48 kHz y con la duración del video. */
export async function renderOwnAudio(
  take: Take,
  buffer: AudioBuffer,
  offset: number,
): Promise<AudioBuffer> {
  const length = Math.ceil((take.duration + TAIL) * SAMPLE_RATE);
  const context = new OfflineAudioContext(2, length, SAMPLE_RATE);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  // offset > 0: el audio entra más tarde; offset < 0: se salta su comienzo.
  source.start(Math.max(0, offset), Math.max(0, -offset));
  return fadeOut(await context.startRendering());
}

interface DecodedFrame {
  canvas: CanvasImageSource;
  width: number;
  height: number;
}

/**
 * Cuadros del video de la cámara para cada cuadro del video final, en orden. Se piden
 * todos de una vez para que el decodificador avance sin volver a buscar.
 */
async function videoFrames(
  video: { file: Blob; offset: number },
  total: number,
  fps: FrameRate,
): Promise<{ next: (i: number) => Promise<DecodedFrame | null> }> {
  const input = new Input({ source: new BlobSource(video.file), formats: ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  if (!track) return { next: async () => null };
  const duration = await track.computeDuration();
  const width = Math.min(1920, track.displayWidth);
  const height = Math.round((track.displayHeight * width) / track.displayWidth);
  const sink = new CanvasSink(track, { width, height, fit: 'fill', poolSize: 2 });
  const times = Array.from({ length: total }, (_, i) =>
    Math.max(0, frameTime(i, fps) - video.offset),
  );
  const iterator = sink.canvasesAtTimestamps(times);
  return {
    next: async (i) => {
      const result = await iterator.next();
      const t = frameTime(i, fps) - video.offset;
      // Antes de que empiece o después de que termine el video: sin cámara en ese cuadro.
      if (result.done || !result.value || t < 0 || t > duration) return null;
      return { canvas: result.value.canvas, width, height };
    },
  };
}
