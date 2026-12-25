import { ExportFailure, exportVideo, fileName, frameSize } from '@impromptu/export';
import type { FrameRate, Resolution } from '@impromptu/export';
import { Button, Chips, Lcd, Switch } from '@impromptu/ui';
import { Download } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { engine, useAudio } from './audio';
import { audioOffset, useOwnAudio } from './ownAudio';
import { useVideo, videoOffset } from './video';
import { ExportPreview } from './ExportPreview';
import { BASE_MODELOS, opcionesVideo3D, opcionesVideoBateria } from './video3d';
import { useStudio } from './store';
import {
  actualizarTrabajo,
  descargar,
  nuevoTrabajo,
  quitarTrabajo,
  terminarTrabajo,
} from './trabajos';
import type { Aspect } from './store';
import styles from './ExportDialog.module.css';

const ASPECTS = [
  { value: '16:9', label: 'Horizontal 16:9' },
  { value: '9:16', label: 'Vertical 9:16' },
  { value: '1:1', label: 'Cuadrado 1:1' },
] as const;
const RESOLUTIONS = [
  { value: '1080p', label: '1080p' },
  { value: '4k', label: '4K' },
] as const;
const RATES = [
  { value: '30', label: '30 fps' },
  { value: '60', label: '60 fps' },
] as const;

type State =
  | { step: 'form' }
  | { step: 'working'; phase: string; value: number }
  | { step: 'done'; url: string; name: string; size: string }
  | { step: 'error'; message: string; detail?: string };

const PHASES: Record<string, string> = {
  audio: 'Preparando el audio',
  video: 'Dibujando cuadros',
  final: 'Cerrando el archivo',
};

/** Ventana "Exportar video": formato, resolución, fps y audio; progreso y cancelar. */
export function ExportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const take = useStudio((s) => s.take);
  const aspect = useStudio((s) => s.aspect);
  const audioStatus = useAudio((s) => s.status);
  const audioProgress = useAudio((s) => s.progress);
  const ownName = useOwnAudio((s) => (s.audio?.use ? s.audio.name : null));
  const [resolution, setResolution] = useState<Resolution>('1080p');
  const [fps, setFps] = useState<FrameRate>(60);
  const [withPiano, setWithPiano] = useState(true);
  // Video tutorial (fase 7): con números de dedo y pedal grande, sin cambiar los ajustes.
  const [tutorial, setTutorial] = useState(false);
  const [state, setState] = useState<State>({ step: 'form' });
  const abort = useRef<AbortController | null>(null);
  /** El video sigue en segundo plano aunque se cierre la ventana (pedido de Jacobo). */
  const trabajo = useRef<number | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Libera el archivo anterior al cerrar o al exportar otro.
  useEffect(() => {
    if (state.step !== 'done') return;
    const url = state.url;
    return () => URL.revokeObjectURL(url);
  }, [state]);

  const close = () => {
    // Si se está armando, sigue por detrás: la burbuja muestra el avance y se descarga solo.
    if (state.step !== 'working') setState({ step: 'form' });
    onClose();
  };

  /** Cancelar responde al instante: la ventana vuelve al formulario sin esperar al render. */
  const cancel = () => {
    abort.current?.abort();
    abort.current = null;
    if (trabajo.current !== null) quitarTrabajo(trabajo.current);
    trabajo.current = null;
    useStudio.setState({ exporting: false });
    setState({ step: 'form' });
  };

  const start = async () => {
    if (!take) return;
    const controller = new AbortController();
    abort.current = controller;
    // Una pieza de guitarra, bajo o batería no espera a que baje el piano.
    const usaPiano = take.tracks.some((t) => t.instrument === 'piano');
    setState({
      step: 'working',
      phase: usaPiano ? 'Descargando el piano' : 'Preparando el audio',
      value: 0,
    });
    const id = nuevoTrabajo('video', `Video: ${take.title}`, () => {
      controller.abort();
      useStudio.setState({ exporting: false });
      setState({ step: 'form' });
    });
    trabajo.current = id;
    // Si el piano aún se está descargando, se espera (con su avance en la barra).
    const usingOwn = useOwnAudio.getState().audio?.use === true;
    const piano = withPiano && usaPiano && !usingOwn ? await engine.preload() : null;
    if (controller.signal.aborted) return;
    // Sin el piano, el video saldría mudo: mejor decirlo que entregar un archivo sin sonido.
    if (withPiano && usaPiano && !usingOwn && !piano?.loaded) {
      terminarTrabajo(id, { estado: 'error', mensaje: 'No se pudo cargar el sonido del piano' });
      setState({
        step: 'error',
        message:
          'No pudimos cargar el sonido del piano, y el video saldría mudo. Revisa la conexión y vuelve a intentar, o apaga el sonido de la app para exportarlo sin él.',
      });
      return;
    }
    useStudio.setState({ exporting: true });
    try {
      const studioSettings = useStudio.getState().settings;
      const settings = tutorial
        ? {
            ...studioSettings,
            show: { ...studioSettings.show, fingers: true, bigPedal: true },
          }
        : studioSettings;
      const own = useOwnAudio.getState().audio;
      const ownAudio = own?.use ? { buffer: own.buffer, offset: audioOffset(own) } : null;
      // Con audio propio, el video dura hasta que termina el más largo de los dos.
      const duration = ownAudio
        ? Math.max(take.duration, ownAudio.offset + ownAudio.buffer.duration)
        : take.duration;
      const cam = useVideo.getState().video;
      const usesVideo = settings.layout !== 'visualizer';
      const guitarra3d = opcionesVideo3D(settings, useStudio.getState().instrumento);
      const bateria3d = opcionesVideoBateria(settings, useStudio.getState().instrumento);
      const result = await exportVideo({
        baseModelos: BASE_MODELOS,
        guitarra3d,
        bateria3d,
        take: { ...take, duration },
        ownAudio,
        video:
          cam && usesVideo
            ? {
                file: cam.file,
                offset: videoOffset(cam),
                ...(cam.calibration ? { calibration: cam.calibration } : {}),
              }
            : null,
        settings,
        aspect,
        resolution,
        fps,
        piano,
        sonido: withPiano,
        sintes: engine.sintes,
        signal: controller.signal,
        onProgress: ({ phase, value }) => {
          setState({ step: 'working', phase: PHASES[phase] ?? '', value });
          actualizarTrabajo(id, {
            avance:
              phase === 'audio'
                ? value * 0.1
                : phase === 'video'
                  ? 0.1 + value * 0.85
                  : 0.95 + value * 0.05,
          });
        },
      });
      const nombre = fileName(take.title, result.extension);
      // Se descarga solo (pedido de Jacobo); el enlace queda por si hace falta otra vez.
      descargar(result.blob, nombre);
      terminarTrabajo(id, { estado: 'listo', avance: 1 });
      setState({
        step: 'done',
        url: URL.createObjectURL(result.blob),
        name: nombre,
        size: `${(result.blob.size / 1_048_576).toFixed(1)} MB`,
      });
    } catch (e) {
      if (controller.signal.aborted) {
        quitarTrabajo(id);
        return; // ya se volvió al formulario al cancelar
      }
      terminarTrabajo(id, { estado: 'error', mensaje: 'No se pudo terminar el video' });
      if (e instanceof ExportFailure && e.reason === 'unsupported')
        setState({
          step: 'error',
          message:
            'Este navegador no puede crear videos. Usa Chrome o Edge actualizados en el computador.',
        });
      else
        setState({
          step: 'error',
          message: 'No pudimos terminar el video. Prueba con 1080p o 30 fps y vuelve a intentar.',
          detail: e instanceof Error ? `${e.name}: ${e.message}` : String(e),
        });
    } finally {
      if (abort.current === controller) {
        useStudio.setState({ exporting: false });
        abort.current = null;
      }
    }
  };

  const size = frameSize(aspect, resolution);

  return (
    <dialog
      ref={ref}
      className={styles.dialogo}
      aria-labelledby="exportar-titulo"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <h2 id="exportar-titulo" className="ui-titulo-panel">
        Exportar video
      </h2>
      <p className="ui-secundario">{take?.title ?? 'Abre una pieza o una toma primero.'}</p>
      {open && state.step !== 'done' && (
        <ExportPreview aspect={aspect} quieta={state.step === 'working'} />
      )}

      {state.step === 'form' && (
        <div className={styles.campos}>
          <span className="ui-etiqueta">Formato</span>
          <Chips
            label="Formato"
            options={ASPECTS}
            value={aspect}
            onChange={(v) => useStudio.getState().setAspect(v as Aspect)}
          />
          <span className="ui-etiqueta">Resolución</span>
          <Chips
            label="Resolución"
            options={RESOLUTIONS}
            value={resolution}
            onChange={setResolution}
          />
          <span className="ui-etiqueta">Cuadros por segundo</span>
          <Chips
            label="Cuadros por segundo"
            options={RATES}
            value={String(fps) as '30' | '60'}
            onChange={(v) => setFps(Number(v) as FrameRate)}
          />
          {ownName ? (
            <p className="ui-secundario">Audio: {ownName} (tu archivo, sincronizado).</p>
          ) : (
            <Switch
              label="Incluir el sonido de la app"
              checked={withPiano}
              onChange={setWithPiano}
            />
          )}
          <Switch
            label="Video tutorial: números de dedo y pedal grande"
            checked={tutorial}
            onChange={setTutorial}
          />
          <p className="ui-secundario ui-mono">
            {size.width} × {size.height} · {fps} fps
          </p>
          <div className={styles.acciones}>
            <Button onClick={close}>Cerrar</Button>
            <Button variant="primary" disabled={!take} onClick={() => void start()}>
              Exportar
            </Button>
          </div>
        </div>
      )}

      {state.step === 'working' &&
        state.phase === 'Descargando el piano' &&
        audioStatus === 'loading' && (
          <p className="ui-secundario">
            Piano: {Math.round(audioProgress * 100)} % (solo la primera vez)
          </p>
        )}
      {state.step === 'working' && (
        <div className={styles.campos} aria-live="polite">
          <span className="ui-etiqueta">{state.phase}</span>
          <div
            className={styles.barra}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(state.value * 100)}
          >
            <span style={{ width: `${state.value * 100}%` }} />
          </div>
          <Lcd size="md">{Math.round(state.value * 100)} %</Lcd>
          <div className={styles.acciones}>
            <Button onClick={cancel}>Cancelar</Button>
            <Button variant="primary" onClick={close}>
              Seguir en segundo plano
            </Button>
          </div>
          <p className="ui-secundario">
            Puedes cerrar esta ventana y seguir usando la app: el video se descarga solo al
            terminar.
          </p>
        </div>
      )}

      {state.step === 'done' && (
        <div className={styles.campos}>
          <p>
            Listo: <strong>{state.name}</strong> ({state.size}).
          </p>
          <div className={styles.acciones}>
            <Button onClick={() => setState({ step: 'form' })}>Exportar otro</Button>
            <a className={styles.descargar} href={state.url} download={state.name}>
              <Download aria-hidden="true" /> Descargar video
            </a>
          </div>
        </div>
      )}

      {state.step === 'error' && (
        <div className={styles.campos}>
          <p role="alert">{state.message}</p>
          {state.detail && <p className="ui-secundario ui-mono">Detalle: {state.detail}</p>}
          <div className={styles.acciones}>
            <Button onClick={() => setState({ step: 'form' })}>Volver</Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
