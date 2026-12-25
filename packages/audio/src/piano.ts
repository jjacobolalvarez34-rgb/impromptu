import type { Take } from '@impromptu/core';
import {
  DEFAULT_LAYERS,
  DEFAULT_SAMPLE_BASE,
  SAMPLED_PITCHES,
  layerFor,
  layerGain,
  nearestSample,
  sampleName,
} from './salamander';
import { resolveVoices } from './sustain';
import { cadenaMaestra } from './maestro';
import type { Voice } from './sustain';

/** Caché del navegador donde quedan las muestras: después de la primera vez, sin internet. */
const CACHE_NAME = 'impromptu-salamander-v1';
const PARALLEL_DOWNLOADS = 6;
/** Tiempo de caída del apagador (s): corto como en un piano real, sin clic. */
const DAMPER = 0.12;
const MASTER_GAIN = 0.55;
/**
 * Polifonía máxima, como un piano digital: si se pasa, la voz más vieja se apaga rápido.
 * Sin límite, una ráfaga muy densa (la prueba de 2.000 notas) satura el audio y se corta.
 */
export const MAX_VOICES = 64;
const STEAL_FADE = 0.008;
/** Volumen del ruido del apagador: -4 dB como en el SFZ del Salamander. */
const RUIDO_SOLTAR = 0.63;
/** Entrada de una nota que se retoma por la mitad. */
const CHASE_FADE = 0.012;

interface ActiveVoice {
  source: AudioBufferSourceNode;
  gain: GainNode;
  /** Instante (reloj del contexto) en que deja de sonar; Infinity si es en vivo y sigue abajo. */
  end: number;
}

export interface LoadProgress {
  loaded: number;
  total: number;
}

export interface PianoOptions {
  baseUrl?: string;
  /** Formato de las muestras: el MP3 de siempre o el FLAC del piano "estudio" (pedido 69). */
  ext?: 'mp3' | 'flac';
  /** Hay ruidos de soltar la tecla (`rel1`…`rel88`, uno por tecla desde La0). */
  soltar?: boolean;
  layers?: readonly number[];
  /** Sustain de panel en segundos (0 = apagado). Ver `Piano.panelSustain`. */
  panelSustain?: number;
}

/** Límites del sustain de panel (s). */
export const PANEL_SUSTAIN_MAX = 6;

/**
 * Piano de cola (Salamander) con Web Audio. Descarga las muestras una vez y las guarda
 * en la caché del navegador. Sirve igual con un OfflineAudioContext para exportar (fase 3).
 */
export class Piano {
  private readonly buffers = new Map<string, AudioBuffer>();
  readonly output: GainNode;
  private readonly baseUrl: string;
  private readonly ext: 'mp3' | 'flac';
  private soltar: boolean;
  private layers: readonly number[];
  private active: ActiveVoice[] = [];
  /**
   * Sustain de panel, como el botón SUSTAIN del Yamaha PSR-E343: al soltar la tecla la nota no
   * se corta con el apagador, se apaga sola en estos segundos. Sirve a quien no tiene pedal.
   * Cada nota se apaga por su cuenta (no es un pedal pisado para siempre), así que no se
   * amontona; repetir la misma tecla corta la anterior, como en un piano. 0 = apagado.
   */
  panelSustain = 0;

  constructor(
    readonly context: BaseAudioContext,
    options: PianoOptions = {},
  ) {
    this.baseUrl = options.baseUrl ?? DEFAULT_SAMPLE_BASE;
    this.ext = options.ext ?? 'mp3';
    this.soltar = options.soltar ?? false;
    this.layers = options.layers ?? DEFAULT_LAYERS;
    this.panelSustain = Math.min(PANEL_SUSTAIN_MAX, Math.max(0, options.panelSustain ?? 0));
    this.output = context.createGain();
    this.output.gain.value = MASTER_GAIN;
    // Cadena maestra (pedido 32): compresor suave, más volumen y limitador para que nunca recorte.
    this.output.connect(cadenaMaestra(context));
  }

  /**
   * Cola al soltar: el apagador (rápido) o el sustain de panel. `tau` es la constante de
   * caída de setTargetAtTime; `length`, cuándo se detiene la muestra (ya inaudible).
   */
  private tail(quick = false): { tau: number; length: number } {
    if (quick || this.panelSustain <= 0) return { tau: DAMPER / 3, length: DAMPER * 4 };
    return { tau: this.panelSustain / 4, length: this.panelSustain * 1.25 };
  }

  /**
   * Están todas las notas de las capas pedidas. Se miran por nombre y no por cantidad: el piano
   * estudio guarda además los ruidos de soltar, y con ellos la cuenta nunca daba (BUG-014).
   */
  get loaded(): boolean {
    return SAMPLED_PITCHES.every((p) =>
      this.layers.every((l) => this.buffers.has(sampleName(p, l))),
    );
  }

  /** Usa las muestras ya decodificadas de otro piano (por ejemplo, para exportar sin volver a descargar). */
  shareSamplesFrom(other: Piano): void {
    for (const [name, buffer] of other.buffers) this.buffers.set(name, buffer);
    // Mismas capas que el estudio (pedido 33): el video suena con la calidad elegida.
    this.layers = other.layers;
    this.panelSustain = other.panelSustain;
    this.soltar = other.soltar;
  }

  /** Descarga (o lee de la caché) y decodifica todas las muestras. */
  async load(onProgress?: (p: LoadProgress) => void): Promise<void> {
    const names = SAMPLED_PITCHES.flatMap((p) => this.layers.map((l) => sampleName(p, l)));
    // Los ruidos de soltar son un extra: si alguno no baja, el piano suena igual.
    const extras = this.soltar ? Array.from({ length: 88 }, (_, i) => `rel${i + 1}`) : [];
    names.push(...extras);
    const total = names.length;
    let loaded = 0;
    const cache = 'caches' in globalThis ? await caches.open(CACHE_NAME) : null;
    const queue = names.filter((n) => !this.buffers.has(n));
    loaded = total - queue.length;
    onProgress?.({ loaded, total });

    const worker = async () => {
      for (let name = queue.shift(); name; name = queue.shift()) {
        const url = `${this.baseUrl}${name}.${this.ext}`;
        try {
          let response = await cache?.match(url);
          if (!response) {
            response = await fetch(url);
            if (!response.ok) throw new Error(`No se pudo descargar ${name}`);
            await cache?.put(url, response.clone());
          }
          const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
          this.buffers.set(name, buffer);
        } catch (e) {
          if (!name.startsWith('rel')) throw e;
        }
        loaded++;
        onProgress?.({ loaded, total });
      }
    };
    await Promise.all(Array.from({ length: PARALLEL_DOWNLOADS }, worker));
  }

  /**
   * Programa una voz. `at` y `releaseAt` están en el reloj del contexto. `offset` (s) hace
   * sonar una nota que ya había empezado desde su punto medio, con una entrada corta para
   * que no suene un clic (al buscar o al repetir una sección).
   */
  play(voice: Voice, at: number, releaseAt: number, offset = 0): void {
    if (!Number.isFinite(at)) return;
    if (!Number.isFinite(releaseAt)) releaseAt = at + 30; // protección: nunca un final infinito
    const { note } = voice;
    const sample = nearestSample(note.pitch);
    const layer = layerFor(note.velocity, this.layers);
    const buffer = this.buffers.get(sampleName(sample, layer));
    if (!buffer) return;

    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const rate = Math.pow(2, (note.pitch - sample) / 12);
    source.playbackRate.value = rate;
    const gain = this.context.createGain();
    const level = layerGain(note.velocity, layer) * voice.gain;
    if (offset > 0) {
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(level, at + CHASE_FADE);
    } else {
      gain.gain.setValueAtTime(level, at);
    }
    const tail = this.tail(voice.restruck);
    gain.gain.setValueAtTime(level, releaseAt);
    gain.gain.setTargetAtTime(0, releaseAt, tail.tau);
    this.admit(at);
    source.connect(gain).connect(this.output);
    const sampleOffset = offset * rate;
    if (sampleOffset >= buffer.duration) return;
    source.start(at, sampleOffset);
    source.stop(releaseAt + tail.length);
    this.track({ source, gain, end: releaseAt + tail.length });
    if (!voice.restruck) this.ruidoSoltar(note.pitch, note.velocity, releaseAt, releaseAt - at);
  }

  /**
   * El apagador al caer sobre la cuerda (piano "estudio"): como el Salamander original, más
   * suave cuanto más tiempo sonó la nota (rt_decay del SFZ). Con sustain de panel no hay
   * apagador, así que no suena.
   */
  private ruidoSoltar(pitch: number, velocity: number, at: number, duracion: number): void {
    if (!this.soltar || this.panelSustain > 0 || pitch < 21 || pitch > 108) return;
    const buffer = this.buffers.get(`rel${pitch - 20}`);
    if (!buffer) return;
    const nivel =
      RUIDO_SOLTAR *
      (0.06 + 0.94 * (velocity / 127)) *
      Math.pow(10, (-7 * Math.min(duracion, 6)) / 20);
    if (nivel < 0.002) return;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const gain = this.context.createGain();
    gain.gain.value = nivel;
    source.connect(gain).connect(this.output);
    source.start(at);
  }

  /** En vivo: hace sonar una tecla ya, sin saber cuándo se soltará. Devuelve null si no hay muestras. */
  strike(pitch: number, velocity: number, gainScale = 1): LiveVoiceHandle | null {
    const sample = nearestSample(pitch);
    const layer = layerFor(velocity, this.layers);
    const buffer = this.buffers.get(sampleName(sample, layer));
    if (!buffer) return null;
    const at = this.context.currentTime;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = Math.pow(2, (pitch - sample) / 12);
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(layerGain(velocity, layer) * gainScale, at);
    this.admit(at);
    source.connect(gain).connect(this.output);
    source.start(at);
    this.track({ source, gain, end: Infinity });
    return { source, gain, pitch, velocity, at };
  }

  /**
   * En vivo: se suelta una voz de `strike`. Con sustain de panel se apaga sola en esos
   * segundos; `quick` corta de una vez (repetir la tecla, desconectar).
   */
  damp(voice: LiveVoiceHandle, quick = false): void {
    const at = this.context.currentTime;
    const tail = this.tail(quick);
    voice.gain.gain.cancelScheduledValues(at);
    voice.gain.gain.setValueAtTime(voice.gain.gain.value, at);
    voice.gain.gain.setTargetAtTime(0, at, tail.tau);
    try {
      voice.source.stop(at + tail.length);
    } catch {
      // Ya estaba detenida.
    }
    const entry = this.active.find((v) => v.source === voice.source);
    if (entry) entry.end = at + tail.length;
    if (!quick && voice.pitch !== undefined)
      this.ruidoSoltar(voice.pitch, voice.velocity ?? 80, at, at - (voice.at ?? at));
  }

  /** Corta todo lo que está sonando o programado (pausar, buscar, cambiar de pieza). */
  stopAll(): void {
    const now = this.context.currentTime;
    for (const { source } of this.active) {
      try {
        source.stop(now + 0.02);
      } catch {
        // Ya estaba detenida.
      }
    }
    this.active = [];
  }

  /** Antes de una voz nueva en `at`: olvida las que ya terminaron y roba la más vieja si hace falta. */
  private admit(at: number): void {
    this.active = this.active.filter((v) => v.end > at);
    while (this.active.length >= MAX_VOICES) {
      const oldest = this.active.shift()!;
      oldest.gain.gain.cancelScheduledValues(at);
      oldest.gain.gain.setTargetAtTime(0, at, STEAL_FADE);
      try {
        oldest.source.stop(at + STEAL_FADE * 6);
      } catch {
        // Ya estaba detenida.
      }
    }
  }

  private track(voice: ActiveVoice): void {
    this.active.push(voice);
    voice.source.onended = () => {
      const i = this.active.indexOf(voice);
      if (i >= 0) this.active.splice(i, 1);
    };
  }
}

/**
 * Voces de una toma, ordenadas, listas para el programador. El piano con sus pedales; guitarra,
 * bajo y batería (fase 9) tal como están escritas, con su instrumento para elegir el sonido.
 */
export function takeVoices(take: Take): Voice[] {
  return take.tracks
    .flatMap((t): Voice[] =>
      t.instrument === 'piano'
        ? resolveVoices(t.notes, t.pedals, take.duration)
        : t.notes.map((note) => ({
            note,
            start: note.start,
            release: note.end,
            gain: 1,
            instrument: t.instrument,
          })),
    )
    .sort((a, b) => a.start - b.start);
}

export interface LiveVoiceHandle {
  source: AudioBufferSourceNode;
  gain: GainNode;
  /** Para el ruido de soltar la tecla (piano "estudio"). */
  pitch?: number;
  velocity?: number;
  at?: number;
}
