import { Visualizer } from '@impromptu/render';
import type { Bateria3D } from '@impromptu/render/bateria3d';
import type { Guitarra3D } from '@impromptu/render/guitarra3d';
import type { Background } from '@impromptu/render';
import { useEffect, useRef, useState } from 'react';
import { live, liveNow } from './live';
import { useCamera } from './camera';
import { syncVideo, useVideo } from './video';
import { transport, useStudio } from './store';
import type { Aspect } from './store';
import { BASE_MODELOS, bateriaEn3D } from './video3d';
import styles from './VisualizerView.module.css';

/** Segundo cualquiera sin notas ni intro: el instrumento 3D cuando no hay pieza. */
const QUIETO = 60;
const RATIO: Record<Aspect, number> = { '16:9': 16 / 9, '9:16': 9 / 16, '1:1': 1 };

interface Props {
  /** Se llama en cada cuadro con el tiempo actual (para el LCD y la barra de tiempo). */
  onFrame?: (t: number) => void;
  showFps?: boolean;
  /** Ocupar todo el espacio, sin la proporción del formato (ruta /en-vivo). */
  fill?: boolean;
  /** Proporción fija (ancho/alto) que reemplaza al formato elegido; 4/5 en el celular. */
  ratio?: number;
  background?: Background;
}

/** Lienzo del visualizador. Dibuja con el reloj del transporte, fuera del ciclo de React. */
export function VisualizerView({
  onFrame,
  showFps = false,
  fill = false,
  ratio: fixedRatio,
  background = 'theme',
}: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const fpsRef = useRef<HTMLSpanElement>(null);
  const [viz, setViz] = useState<Visualizer | null>(null);
  const [failed, setFailed] = useState(false);
  const take = useStudio((s) => s.take);
  const settings = useStudio((s) => s.settings);
  const aspect = useStudio((s) => s.aspect);
  const onFrameRef = useRef(onFrame);
  useEffect(() => {
    onFrameRef.current = onFrame;
  });

  // Cada visualizador crea su propio lienzo. Compartir uno entre dos montajes (React lo
  // monta dos veces en desarrollo) hacía que el primero, al destruirse, perdiera el
  // contexto WebGL del segundo y el lienzo quedaba en blanco.
  useEffect(() => {
    let alive = true;
    let created: Visualizer | null = null;
    const host = hostRef.current;
    if (!host) return;
    Visualizer.create({ width: 640, height: 360 })
      .then((v) => {
        if (!alive) return v.destroy();
        created = v;
        v.canvas.className = styles.canvas ?? '';
        v.canvas.setAttribute('aria-label', 'Visualizador de notas');
        v.canvas.setAttribute('role', 'img');
        host.appendChild(v.canvas);
        setViz(v);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      created?.canvas.remove();
      created?.destroy();
      setViz(null);
    };
  }, []);

  useEffect(() => viz?.setTake(take), [viz, take]);
  // Las manos del pianista (Three.js) se bajan solo si se encienden; si no se pueden bajar, sin manos.
  const manosPiano = settings.show.manosPiano === true;
  useEffect(() => {
    void viz?.setManos(manosPiano ? BASE_MODELOS : null).catch(() => undefined);
  }, [viz, manosPiano]);

  // Pedido 63: guitarra y bajo en 3D. Three.js se carga solo cuando se pide (pesa bastante).
  const host3dRef = useRef<HTMLDivElement>(null);
  const [g3d, setG3d] = useState<Guitarra3D | null>(null);
  const instrumento = useStudio((s) => s.instrumento);
  const usar3d =
    settings.show.vista3d === true && (instrumento === 'guitar' || instrumento === 'bass');
  useEffect(() => {
    if (!usar3d) return;
    let alive = true;
    let creada: Guitarra3D | null = null;
    void import('@impromptu/render/guitarra3d').then(async ({ Guitarra3D }) => {
      const g = await Guitarra3D.create({ width: 640, height: 360, enVivo: true });
      if (!alive) return g.destroy();
      creada = g;
      g.canvas.className = styles.canvas ?? '';
      g.canvas.setAttribute('role', 'img');
      host3dRef.current?.appendChild(g.canvas);
      setG3d(g);
    });
    return () => {
      alive = false;
      creada?.canvas.remove();
      creada?.destroy();
      setG3d(null);
    };
  }, [usar3d]);
  useEffect(() => g3d?.setCamara(settings.show.camara3d ?? 'baja'), [g3d, settings.show.camara3d]);
  // La intro ocurre antes de la primera nota: el reloj arranca unos segundos antes de cero.
  useEffect(() => {
    if (!g3d) return;
    g3d.setTake(take);
    g3d.setIntro(settings.show.intro3d !== false);
    transport.entrada = g3d.entrada;
    return () => {
      transport.entrada = 0;
    };
  }, [g3d, take, settings.show.intro3d]);
  const { afinacion, afinacionBajo } = settings.show;
  const colores3d = instrumento === 'bass' ? settings.show.bajo3d : settings.show.guitarra3d;
  useEffect(() => g3d?.setColores(colores3d ?? {}), [g3d, colores3d]);
  useEffect(() => {
    const nombre = instrumento === 'bass' ? 'Bajo en 3D' : 'Guitarra en 3D';
    g3d?.canvas.setAttribute('aria-label', nombre);
  }, [g3d, instrumento]);
  useEffect(() => g3d?.setAfinacion(afinacion, afinacionBajo), [g3d, afinacion, afinacionBajo]);
  useEffect(() => g3d?.setNeon(settings.show.neon3d !== false), [g3d, settings.show.neon3d]);
  useEffect(() => g3d?.setRasgueos(settings.show.strums !== false), [g3d, settings.show.strums]);
  useEffect(() => g3d?.setPanel(settings.show.panel3d !== false), [g3d, settings.show.panel3d]);
  useEffect(() => {
    void g3d?.setMano(settings.show.mano3d === true);
  }, [g3d, settings.show.mano3d]);
  useEffect(() => {
    const m = settings.show.modelo3d ?? 'renend';
    void g3d?.setModelo(m === 'provisional' ? null : m, BASE_MODELOS);
  }, [g3d, settings.show.modelo3d]);

  // La batería en 3D, con el mismo escenario y la misma forma de uso.
  const usarBateria = bateriaEn3D(settings, instrumento);
  const [b3d, setB3d] = useState<Bateria3D | null>(null);
  useEffect(() => {
    if (!usarBateria) return;
    let alive = true;
    let creada: Bateria3D | null = null;
    void import('@impromptu/render/bateria3d').then(async ({ Bateria3D }) => {
      const b = await Bateria3D.create({ width: 640, height: 360, enVivo: true });
      if (!alive) return b.destroy();
      creada = b;
      b.canvas.className = styles.canvas ?? '';
      b.canvas.setAttribute('aria-label', 'Batería en 3D');
      b.canvas.setAttribute('role', 'img');
      host3dRef.current?.appendChild(b.canvas);
      setB3d(b);
    });
    return () => {
      alive = false;
      creada?.canvas.remove();
      creada?.destroy();
      setB3d(null);
    };
  }, [usarBateria]);
  useEffect(() => {
    if (!b3d) return;
    b3d.setTake(take);
    b3d.setIntro(settings.show.intro3d !== false);
    transport.entrada = b3d.entrada;
    return () => {
      transport.entrada = 0;
    };
  }, [b3d, take, settings.show.intro3d]);
  const { camaraBateria, lacaBateria, sticking } = settings.show;
  useEffect(() => {
    b3d?.setCamara(camaraBateria ?? 'baterista');
    b3d?.setLaca(lacaBateria ?? 'roja');
    b3d?.setBaquetas(sticking !== false);
  }, [b3d, camaraBateria, lacaBateria, sticking]);
  const kitBateria = settings.show.kitBateria;
  useEffect(() => b3d?.setKit(kitBateria ?? {}), [b3d, kitBateria]);

  /** La vista 3D que se dibuja ahora (guitarra, bajo o batería), si hay. */
  const vista3d = g3d ?? b3d;
  // Lo que se toca en vivo sale en la vista plana: la 3D muestra piezas.
  const enVivo = useStudio((s) => s.view === 'live');

  const selection = useStudio((s) => s.selection);
  useEffect(() => viz?.setSelection(new Set(selection)), [viz, selection]);

  // Editor (fase 4): con la pieza pausada, un clic en una nota la selecciona; Shift o Ctrl suman
  // o quitan. Arrastrar desde un espacio vacío selecciona todas las notas de la zona (pedido de
  // Jacobo): así se transponen o se cambian de mano muchas a la vez.
  const cajaRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!viz) return;
    const canvas = viz.canvas;
    let desde: { x: number; y: number; suma: boolean; previa: string[] } | null = null;
    const punto = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onDown = (e: PointerEvent) => {
      const { view } = useStudio.getState();
      if (view !== 'take' || transport.playing) return;
      const p = punto(e);
      const id = viz.noteAt(p.x, p.y);
      const { selection: current, select } = useStudio.getState();
      const suma = e.shiftKey || e.ctrlKey || e.metaKey;
      if (id) {
        if (suma) select(current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
        else select([id]);
        return;
      }
      // Espacio vacío: empieza la zona.
      desde = { ...p, suma, previa: suma ? current : [] };
      canvas.setPointerCapture(e.pointerId);
      if (!suma) select([]);
    };
    const onMove = (e: PointerEvent) => {
      const caja = cajaRef.current;
      if (!desde || !caja) return;
      const p = punto(e);
      const r = canvas.getBoundingClientRect();
      const host = caja.parentElement!.getBoundingClientRect();
      Object.assign(caja.style, {
        display: 'block',
        left: `${Math.min(desde.x, p.x) + r.left - host.left}px`,
        top: `${Math.min(desde.y, p.y) + r.top - host.top}px`,
        width: `${Math.abs(p.x - desde.x)}px`,
        height: `${Math.abs(p.y - desde.y)}px`,
      });
      const ids = viz.notesIn(desde.x, desde.y, p.x, p.y);
      useStudio.getState().select([...new Set([...desde.previa, ...ids])]);
    };
    const onUp = () => {
      desde = null;
      if (cajaRef.current) cajaRef.current.style.display = 'none';
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    return () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, [viz]);
  useEffect(() => viz?.setSettings(settings), [viz, settings]);
  useEffect(() => viz?.setBackground(background), [viz, background]);

  // Encajar el lienzo en el espacio disponible con la proporción elegida.
  useEffect(() => {
    const stage = stageRef.current;
    if (!viz || !stage) return;
    const fit = () => {
      const { width, height } = stage.getBoundingClientRect();
      const ratio = fill ? width / Math.max(1, height) : (fixedRatio ?? RATIO[aspect]);
      let w = width;
      let h = width / ratio;
      if (h > height) {
        h = height;
        w = height * ratio;
      }
      viz.resize(Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)));
      vista3d?.resize(Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [viz, vista3d, aspect, fill, fixedRatio]);

  // El bucle de dibujo lee la vista 3D de aquí (sin reiniciarse cuando aparece o se va).
  const vista3dRef = useRef<{ render(t: number): void } | null>(null);
  useEffect(() => {
    vista3dRef.current = vista3d;
  }, [vista3d]);

  // Bucle de dibujo.
  useEffect(() => {
    if (!viz) return;
    let raf = 0;
    let frames = 0;
    let since = performance.now();
    // Vista en vivo: lo que se toca sube desde las teclas (aunque no haya notas, el
    // teclado queda limpio y listo). Vista de toma: sus notas caen.
    let showingLive = false;
    const loop = () => {
      if (useStudio.getState().exporting) {
        raf = requestAnimationFrame(loop);
        return;
      }
      const now = liveNow();
      const st = useStudio.getState();
      // Sin toma abierta y con guitarra, bajo o batería elegida: se ve su mástil o sus parches.
      const vacioOtro = !st.take && st.instrumento !== 'piano';
      const en3d = st.view === 'live' ? null : vista3dRef.current;
      if (vacioOtro && en3d) {
        // El instrumento quieto, ya pasada la intro: se ve lo que se está armando.
        en3d.render(QUIETO);
      } else if ((st.view === 'live' && !transport.playing) || vacioOtro) {
        viz.setLive(live.notes, live.pedals, live.range(), useStudio.getState().instrumento);
        showingLive = true;
        const cam = useCamera.getState();
        viz.setCalibration(cam.calibration ?? null);
        viz.setVideoFrame(cam.active ? cam.element : null, cam.width, cam.height);
        viz.render(now);
      } else {
        if (showingLive) {
          viz.setTake(st.take);
          showingLive = false;
        }
        const t = transport.now();
        const video = useVideo.getState().video;
        viz.setCalibration(video?.calibration ?? null);
        if (video && syncVideo(video, t, transport.playing)) {
          viz.setVideoFrame(video.element, video.width, video.height);
        } else {
          viz.setVideoFrame(null);
        }
        if (en3d) en3d.render(t);
        else viz.render(t);
      }
      onFrameRef.current?.(transport.now());
      frames++;
      const wall = performance.now();
      if (wall - since >= 500) {
        if (fpsRef.current)
          fpsRef.current.textContent = `${Math.round((frames * 1000) / (wall - since))} fps`;
        frames = 0;
        since = wall;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [viz]);

  return (
    <div ref={stageRef} className={styles.stage} data-fill={fill}>
      {/* Con la vista 3D, el visualizador plano se esconde (sigue vivo para volver). */}
      <div
        ref={hostRef}
        className={styles.host}
        style={vista3d && !enVivo ? { display: 'none' } : undefined}
      />
      {(usar3d || usarBateria) && (
        <div
          ref={host3dRef}
          className={styles.host}
          style={enVivo ? { display: 'none' } : undefined}
        />
      )}
      <div ref={cajaRef} className={styles.zona} aria-hidden="true" />
      {failed && (
        <p className={styles.error}>
          Tu navegador no pudo iniciar el visualizador (WebGL). Prueba con Chrome o Edge
          actualizados.
        </p>
      )}
      {showFps && <span ref={fpsRef} className={styles.fps} aria-hidden="true" />}
    </div>
  );
}
