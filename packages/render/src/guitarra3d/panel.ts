import { nombresCuerdas } from '@impromptu/core';
import type { AcordeGuitarra, Tecnica } from '@impromptu/core';
import { COLOR_CUERDA } from '../instrumentos';
import { nombreTecnica } from './tecnicas3d';

/**
 * Panel de la guitarra 3D (Jacobo, 2026-12-23: "cuando se toca un acorde aparezca la forma del
 * acorde y cuál es; en el rasgueo, la tablatura moviéndose al mismo tiempo"). Va al lado, o abajo en
 * vertical, para que el mástil quede limpio. Se dibuja con Canvas 2D y sale también en el video.
 */
export interface NotaPanel {
  start: number;
  end: number;
  cuerda: number;
  traste: number;
  tecnica?: Tecnica;
  bend?: number;
}

export interface DatosPanel {
  cuerdas: number;
  /** En el bajo casi no hay acordes: toda la caja es para la tablatura. */
  soloTablatura?: boolean;
  /** Altura MIDI de cada cuerda al aire, desde la 1.ª. */
  afinacion: readonly number[];
  notas: readonly NotaPanel[];
  acordes: readonly AcordeGuitarra[];
  golpes: readonly { time: number; dir: 'abajo' | 'arriba' }[];
  compases: readonly number[];
}

export interface Caja {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Dónde va el panel, en fracciones del cuadro (y hacia abajo). */
export function lugarPanel(aspecto: number, camara: 'baja' | 'frente' | 'arriba'): Caja {
  // Vertical: un cuadro grande abajo.
  if (aspecto < 1) return { x: 0.035, y: 0.655, w: 0.93, h: 0.3 };
  // Cámara diagonal: el mástil sube por el medio y sobra el lado derecho.
  if (camara === 'baja') return { x: 0.62, y: 0.1, w: 0.35, h: 0.8 };
  // De frente o desde arriba el mástil cruza todo el ancho: va abajo.
  return { x: 0.12, y: 0.68, w: 0.76, h: 0.29 };
}

/**
 * Segundos de tablatura que se ven después de la línea de "ahora" (y una cuarta parte antes). Si la
 * caja es angosta se ve menos tiempo, para que los números de un rasgueo rápido no se peguen.
 */
const ADELANTE_MIN = 0.9;
const ADELANTE_MAX = 2.6;
const TINTA = '#14100a';
const CLARO = '#f4efe6';
const GRIS = 'rgba(244,239,230,0.55)';
const AMBAR = '#ff9f1c';
const MENTA = '#7fd1b9';
const NOTAS = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
const FUENTE = 'Archivo, system-ui, sans-serif';

/** Primer traste que se dibuja y cuántos: los acordes abiertos se ven desde la cejuela. */
export function ventanaTrastes(forma: readonly (number | null)[]): {
  desde: number;
  cuantos: number;
} {
  const pisados = forma.filter((f): f is number => f !== null && f > 0);
  if (pisados.length === 0) return { desde: 1, cuantos: 4 };
  const max = Math.max(...pisados);
  if (max <= 4) return { desde: 1, cuantos: 4 };
  const desde = Math.min(...pisados);
  return { desde, cuantos: Math.max(4, max - desde + 1) };
}

/** Cejilla: el traste más bajo pisado en tres cuerdas o más, sin una al aire de por medio. */
export function cejilla(
  forma: readonly (number | null)[],
): { traste: number; de: number; a: number } | null {
  const pisados = forma.filter((f): f is number => f !== null && f > 0);
  if (pisados.length < 4) return null;
  const traste = Math.min(...pisados);
  const cuerdas = forma.flatMap((f, i) => (f === traste ? [i + 1] : []));
  if (cuerdas.length < 3) return null;
  const de = Math.min(...cuerdas);
  const a = Math.max(...cuerdas);
  return forma.slice(de - 1, a).some((f) => f === 0) ? null : { traste, de, a };
}

/** El acorde que se muestra en `t`: el que suena, o el último mientras no llegue otra cosa. */
export function acordeEn(acordes: readonly AcordeGuitarra[], t: number): AcordeGuitarra | null {
  let elegido: AcordeGuitarra | null = null;
  for (const a of acordes) {
    if (a.start > t) break;
    elegido = a;
  }
  return elegido && t < elegido.end + 0.6 ? elegido : null;
}

const TECNICA_LARGA: Partial<Record<Tecnica, string>> = {
  bend: 'Bend',
  'slide-arriba': 'Slide',
  'slide-abajo': 'Slide',
  hammer: 'Hammer-on',
  pull: 'Pull-off',
  tap: 'Tapping',
};
const TECNICA_LETRA: Partial<Record<Tecnica, string>> = {
  'slide-arriba': '/',
  'slide-abajo': '\\',
  hammer: 'h',
  pull: 'p',
  tap: 't',
};

export class PanelAcordes {
  readonly lienzo: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private datos: DatosPanel = {
    cuerdas: 6,
    afinacion: [],
    notas: [],
    acordes: [],
    golpes: [],
    compases: [],
  };
  verFlechas = true;
  /** Lo más seguido que caen dos notas en la misma cuerda (s), sin contar rarezas. */
  private apretado = Infinity;

  constructor() {
    this.lienzo = document.createElement('canvas');
    this.ctx = this.lienzo.getContext('2d')!;
  }

  get vacio(): boolean {
    return this.datos.notas.length === 0;
  }

  setDatos(d: DatosPanel): void {
    this.datos = d;
    const antes = new Map<number, number>();
    const huecos: number[] = [];
    for (const n of d.notas) {
      const a = antes.get(n.cuerda);
      if (a !== undefined) huecos.push(n.start - a);
      antes.set(n.cuerda, n.start);
    }
    huecos.sort((a, b) => a - b);
    this.apretado = huecos[Math.floor(huecos.length * 0.05)] ?? Infinity;
  }

  /** Cambia el tamaño en píxeles; dice si cambió (hay que volver a subir la textura). */
  medir(ancho: number, alto: number): boolean {
    const w = Math.max(1, Math.round(ancho));
    const h = Math.max(1, Math.round(alto));
    if (this.lienzo.width === w && this.lienzo.height === h) return false;
    this.lienzo.width = w;
    this.lienzo.height = h;
    return true;
  }

  dibujar(t: number): void {
    const { ctx } = this;
    const { width: w, height: h } = this.lienzo;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const borde = Math.max(1, Math.min(w, h) * 0.004);
    ctx.fillStyle = 'rgba(16,12,20,0.82)';
    ctx.strokeStyle = 'rgba(244,239,230,0.18)';
    ctx.lineWidth = borde;
    ctx.beginPath();
    ctx.roundRect(borde, borde, w - borde * 2, h - borde * 2, Math.min(w, h) * 0.05);
    ctx.fill();
    ctx.stroke();
    const m = Math.min(w, h) * 0.055;
    const dentro: Caja = { x: m, y: m, w: w - m * 2, h: h - m * 2 };
    if (this.datos.soloTablatura) {
      const alto = Math.min(dentro.h, dentro.w * 0.62);
      this.tablatura({ ...dentro, y: dentro.y + (dentro.h - alto) / 2, h: alto }, t);
      return;
    }
    if (w > h) {
      const a = dentro.w * 0.34;
      this.acorde({ ...dentro, w: a }, t);
      this.tablatura({ ...dentro, x: dentro.x + a + m, w: dentro.w - a - m }, t);
    } else {
      const a = dentro.h * 0.55;
      this.acorde({ ...dentro, h: a }, t);
      this.tablatura({ ...dentro, y: dentro.y + a + m, h: dentro.h - a - m }, t);
    }
  }

  // ---------------------------------------------------------------- acorde

  private acorde(c: Caja, t: number): void {
    const { ctx } = this;
    const acorde = acordeEn(this.datos.acordes, t);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const cx = c.x + c.w / 2;
    if (!acorde) {
      this.sinAcorde(c, t);
      return;
    }
    // Entra con un golpecito, para que se note el cambio.
    const nuevo = Math.min(1, Math.max(0, (t - acorde.start) / 0.18));
    const alto = Math.min(c.h * 0.24, c.w * 0.34);
    ctx.fillStyle = AMBAR;
    this.texto(acorde.cifrado, cx, c.y + alto * 0.48, alto * (1.12 - 0.12 * nuevo), c.w, 700);
    ctx.fillStyle = GRIS;
    this.texto(acorde.nombre, cx, c.y + alto * 1.16, alto * 0.3, c.w, 500);

    const arriba = c.y + alto * 1.95;
    const { desde, cuantos } = ventanaTrastes(acorde.forma);
    const n = acorde.forma.length;
    const altoRejilla = c.y + c.h - arriba;
    const paso = Math.min((c.w * 0.74) / (n - 1), altoRejilla / cuantos / 1.05);
    const trasteAlto = Math.min(altoRejilla / cuantos, paso * 1.35);
    const x0 = cx - (paso * (n - 1)) / 2;
    const r = paso * 0.37;
    const xDe = (cuerda: number) => x0 + (n - cuerda) * paso; // la 6.ª a la izquierda
    ctx.strokeStyle = GRIS;
    ctx.lineWidth = Math.max(1, paso * 0.05);
    ctx.beginPath();
    for (let s = 1; s <= n; s++) {
      ctx.moveTo(xDe(s), arriba);
      ctx.lineTo(xDe(s), arriba + trasteAlto * cuantos);
    }
    for (let f = 0; f <= cuantos; f++) {
      ctx.moveTo(x0, arriba + f * trasteAlto);
      ctx.lineTo(x0 + paso * (n - 1), arriba + f * trasteAlto);
    }
    ctx.stroke();
    if (desde === 1) {
      ctx.fillStyle = CLARO;
      ctx.fillRect(
        x0 - paso * 0.08,
        arriba - paso * 0.1,
        paso * (n - 1) + paso * 0.16,
        paso * 0.16,
      );
    } else {
      ctx.fillStyle = CLARO;
      ctx.textAlign = 'right';
      this.texto(
        `${desde}ª`,
        x0 - paso * 0.45,
        arriba + trasteAlto / 2,
        paso * 0.6,
        paso * 1.4,
        600,
      );
      ctx.textAlign = 'center';
    }
    const ceja = cejilla(acorde.forma);
    if (ceja) {
      const y = arriba + (ceja.traste - desde + 0.5) * trasteAlto;
      ctx.strokeStyle = 'rgba(244,239,230,0.5)';
      ctx.lineWidth = r * 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(xDe(ceja.a), y);
      ctx.lineTo(xDe(ceja.de), y);
      ctx.stroke();
    }
    acorde.forma.forEach((f, i) => {
      const s = i + 1;
      const x = xDe(s);
      const color = COLOR_CUERDA[i] ?? CLARO;
      const brillo = this.pulso(s, t);
      if (f === null || f === 0) {
        const y = arriba - paso * 0.5;
        ctx.strokeStyle = f === null ? GRIS : color;
        ctx.lineWidth = Math.max(1.5, paso * (0.08 + 0.05 * brillo));
        const k = r * 0.62;
        ctx.beginPath();
        if (f === null) {
          ctx.moveTo(x - k * 0.8, y - k * 0.8);
          ctx.lineTo(x + k * 0.8, y + k * 0.8);
          ctx.moveTo(x + k * 0.8, y - k * 0.8);
          ctx.lineTo(x - k * 0.8, y + k * 0.8);
        } else ctx.arc(x, y, k * (1 + 0.25 * brillo), 0, Math.PI * 2);
        ctx.stroke();
        return;
      }
      const y = arriba + (f - desde + 0.5) * trasteAlto;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r * (1 + 0.22 * brillo), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = TINTA;
      this.texto(String(f), x, y + r * 0.06, r * 1.25, r * 1.8, 700);
    });
  }

  /** En un solo no hay acorde: ahí se dice qué nota suena, o la técnica con que se toca. */
  private sinAcorde(c: Caja, t: number): void {
    const { ctx } = this;
    const cx = c.x + c.w / 2;
    let actual: NotaPanel | null = null;
    for (const n of this.datos.notas) {
      if (n.start > t) break;
      // Una técnica se queda un momento, para que alcance a leerse.
      const lee = n.tecnica ? 0.45 : 0.2;
      const manda = actual?.tecnica && !n.tecnica && t < actual.start + 0.45;
      if (!manda && t < Math.max(n.end, n.start + lee)) actual = n;
    }
    if (!actual) return;
    const alto = Math.min(c.h * 0.17, c.w * 0.2);
    const altura = (this.datos.afinacion[actual.cuerda - 1] ?? 0) + actual.traste;
    const texto = !actual.tecnica
      ? NOTAS[altura % 12]!
      : actual.tecnica === 'bend'
        ? nombreTecnica(actual).replace('bend', 'Bend')
        : TECNICA_LARGA[actual.tecnica]!;
    ctx.fillStyle = COLOR_CUERDA[actual.cuerda - 1] ?? CLARO;
    this.texto(texto, cx, c.y + c.h * 0.45, alto, c.w, 700);
    ctx.fillStyle = GRIS;
    this.texto(
      `cuerda ${actual.cuerda} · traste ${actual.traste}`,
      cx,
      c.y + c.h * 0.45 + alto,
      alto * 0.42,
      c.w,
      500,
    );
  }

  /** 1 justo al pulsar esa cuerda y se apaga en un cuarto de segundo. */
  private pulso(cuerda: number, t: number): number {
    let ultimo = -Infinity;
    for (let i = this.primera(t - 1); i < this.datos.notas.length; i++) {
      const n = this.datos.notas[i]!;
      if (n.start > t) break;
      if (n.cuerda === cuerda) ultimo = n.start;
    }
    return Math.max(0, 1 - (t - ultimo) / 0.25);
  }

  /** Índice de la primera nota que empieza en `t` o después. */
  private primera(t: number): number {
    let lo = 0;
    let hi = this.datos.notas.length;
    while (lo < hi) {
      const k = (lo + hi) >> 1;
      if (this.datos.notas[k]!.start < t) lo = k + 1;
      else hi = k;
    }
    return lo;
  }

  // ---------------------------------------------------------------- tablatura

  private tablatura(c: Caja, t: number): void {
    const { ctx } = this;
    const { cuerdas, notas, golpes, compases } = this.datos;
    const hayGolpes = this.verFlechas && golpes.length > 0;
    // Abajo va la fila de flechas del rasgueo, si la pieza rasguea.
    const paso = c.h / (cuerdas - 1 + (hayGolpes ? 2.3 : 1));
    const y0 = c.y + paso / 2;
    const yDe = (s: number) => y0 + (s - 1) * paso;
    const letra = paso * 0.8;
    const adelante = Math.max(
      ADELANTE_MIN,
      // Que dos números seguidos en la misma cuerda no se peguen (tapping, escalas rápidas).
      Math.min(ADELANTE_MAX, c.w / (letra * 8), (0.8 * c.w * this.apretado) / (letra * 1.5)),
    );
    const atras = adelante / 4;
    const px = c.w / (atras + adelante);
    const xAhora = c.x + atras * px;
    const xDe = (s: number) => xAhora + (s - t) * px;
    ctx.save();
    ctx.beginPath();
    ctx.rect(c.x, c.y - paso * 0.4, c.w, c.h + paso * 0.8);
    ctx.clip();
    ctx.lineWidth = Math.max(1, paso * 0.035);
    ctx.strokeStyle = 'rgba(244,239,230,0.32)';
    ctx.beginPath();
    for (let s = 1; s <= cuerdas; s++) {
      ctx.moveTo(c.x, yDe(s));
      ctx.lineTo(c.x + c.w, yDe(s));
    }
    for (const b of compases) {
      const x = xDe(b) - px * 0.07;
      if (x < c.x || x > c.x + c.w) continue;
      ctx.moveTo(x, yDe(1));
      ctx.lineTo(x, yDe(cuerdas));
    }
    ctx.stroke();
    ctx.strokeStyle = AMBAR;
    ctx.lineWidth = Math.max(2, paso * 0.08);
    ctx.beginPath();
    ctx.moveTo(xAhora, yDe(1) - paso * 0.45);
    ctx.lineTo(xAhora, yDe(cuerdas) + paso * 0.45);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const anteriorEn = new Map<number, NotaPanel>();
    for (let i = this.primera(t - atras - 1.5); i < notas.length; i++) {
      const n = notas[i]!;
      if (n.start > t + adelante + 0.3) break;
      const x = xDe(n.start);
      const y = yDe(n.cuerda);
      const color = COLOR_CUERDA[n.cuerda - 1] ?? CLARO;
      const suena = n.start <= t && t < Math.max(n.end, n.start + 0.12);
      const pasada = n.start <= t && !suena;
      const texto = String(n.traste);
      const ancho = letra * (0.24 + texto.length * 0.52);
      ctx.globalAlpha = pasada ? 0.4 : 1;
      // Un fondo tapa la línea de la cuerda detrás del número, como en una tablatura impresa.
      ctx.fillStyle = suena ? color : 'rgb(20,16,24)';
      ctx.beginPath();
      ctx.roundRect(x - ancho / 2, y - letra * 0.5, ancho, letra, letra * 0.3);
      ctx.fill();
      ctx.fillStyle = suena ? TINTA : color;
      this.texto(texto, x, y + letra * 0.04, letra * 0.92, ancho * 1.4, 700);
      const previa = anteriorEn.get(n.cuerda);
      if (n.tecnica) {
        const signo =
          n.tecnica === 'bend' ? nombreTecnica(n).replace('bend ', '↑') : TECNICA_LETRA[n.tecnica]!;
        const juntoA = previa && n.tecnica !== 'bend' && n.tecnica !== 'tap' ? previa : null;
        const xs = juntoA ? (xDe(juntoA.start) + x) / 2 : x + (n.tecnica === 'bend' ? ancho : 0);
        ctx.fillStyle = CLARO;
        this.texto(signo, xs, y - letra * 0.62, letra * 0.62, paso * 2, 700);
      }
      anteriorEn.set(n.cuerda, n);
    }
    ctx.globalAlpha = 1;
    // A la izquierda, cómo está afinada cada cuerda (como al empezar una tablatura impresa).
    const margen = letra * 1.15;
    ctx.fillStyle = 'rgb(20,16,24)';
    ctx.fillRect(c.x, yDe(1) - paso * 0.5, margen, paso * cuerdas);
    nombresCuerdas(this.datos.afinacion).forEach((nombre, i) => {
      ctx.fillStyle = COLOR_CUERDA[i] ?? CLARO;
      this.texto(nombre, c.x + margen * 0.45, yDe(i + 1), letra * 0.72, margen * 0.8, 600);
    });
    if (hayGolpes)
      for (const g of golpes) {
        if (g.time < t - atras - 0.2) continue;
        if (g.time > t + adelante + 0.2) break;
        this.flecha(xDe(g.time), yDe(cuerdas) + paso * 1.3, paso * 0.5, g.dir, t - g.time);
      }
    ctx.restore();
  }

  private flecha(x: number, y: number, r: number, dir: 'abajo' | 'arriba', pasado: number): void {
    const { ctx } = this;
    const golpe = pasado >= 0 ? Math.max(0, 1 - pasado / 0.2) : 0;
    const k = r * (1 + 0.3 * golpe);
    const s = dir === 'abajo' ? 1 : -1;
    ctx.globalAlpha = pasado > 0.2 ? 0.4 : 1;
    ctx.strokeStyle = dir === 'abajo' ? AMBAR : MENTA;
    ctx.lineWidth = k * 0.32;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y - k * 0.85 * s);
    ctx.lineTo(x, y + k * 0.85 * s);
    ctx.moveTo(x - k * 0.55, y + k * 0.3 * s);
    ctx.lineTo(x, y + k * 0.85 * s);
    ctx.lineTo(x + k * 0.55, y + k * 0.3 * s);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /** Texto que se achica si no cabe. */
  private texto(s: string, x: number, y: number, alto: number, max: number, peso: number): void {
    const { ctx } = this;
    ctx.font = `${peso} ${alto}px ${FUENTE}`;
    const w = ctx.measureText(s).width;
    if (w > max) ctx.font = `${peso} ${(alto * max) / w}px ${FUENTE}`;
    ctx.fillText(s, x, y);
  }
}
