import { Visualizer } from '@impromptu/render';
import type { Aspect } from '@impromptu/export';
import { useEffect, useRef } from 'react';
import { useStudio } from './store';
import { BASE_MODELOS, opcionesVideo3D, opcionesVideoBateria } from './video3d';
import styles from './ExportDialog.module.css';

/** Ancho de la miniatura (px) y cuánto dura el tramo que se repite (s). */
const ANCHO = 360;
const CICLO = 8;

const PROPORCION: Record<Aspect, number> = { '16:9': 16 / 9, '9:16': 9 / 16, '1:1': 1 };

/**
 * Vista previa del video (pedido de Jacobo, 2026-11-18): el comienzo de la pieza cayendo, en
 * miniatura y con la forma del formato elegido, con los mismos ajustes que se exportan. Mientras
 * se exporta queda quieta: en 3D le quitaba al video la fuerza del equipo.
 */
export function ExportPreview({ aspect, quieta }: { aspect: Aspect; quieta: boolean }) {
  const caja = useRef<HTMLDivElement>(null);
  const pausa = useRef(quieta);
  useEffect(() => {
    pausa.current = quieta;
  }, [quieta]);
  const take = useStudio((s) => s.take);
  const settings = useStudio((s) => s.settings);
  const instrumento = useStudio((s) => s.instrumento);

  useEffect(() => {
    const el = caja.current;
    if (!el || !take) return;
    let viz: { canvas: HTMLCanvasElement; render(t: number): void; destroy(): void } | null = null;
    let raf = 0;
    let vivo = true;
    const p = PROPORCION[aspect];
    // Las verticales no crecen más que las horizontales: se limita el alto.
    const alto = Math.round(Math.min(ANCHO / p, 200));
    const ancho = Math.round(alto * p);
    const notas = take.tracks.flatMap((t) => t.notes);
    const primera = notas.reduce((m, n) => Math.min(m, n.start), Number.POSITIVE_INFINITY);
    // Dos segundos antes de la primera nota, para verla caer.
    const desde = Number.isFinite(primera) ? primera - 2 : 0;
    const inicio = performance.now();
    const opciones3d = opcionesVideo3D(settings, instrumento);
    const bateria = opcionesVideoBateria(settings, instrumento);
    // En 3D se ve desde la intro, que va antes de la primera nota.
    let desdeVideo = opciones3d || bateria ? 0 : desde;
    const medidas = { width: ancho, height: alto, resolution: window.devicePixelRatio || 1 };
    const crear = opciones3d
      ? import('@impromptu/export').then(async ({ guitarra3dParaVideo }) => {
          const g = await guitarra3dParaVideo(take, medidas, opciones3d);
          desdeVideo = -g.entrada;
          return g;
        })
      : bateria
        ? import('@impromptu/export').then(async ({ bateria3dParaVideo }) => {
            const b = await bateria3dParaVideo(take, medidas, bateria);
            desdeVideo = -b.entrada;
            return b;
          })
        : Visualizer.create(medidas).then(async (v) => {
            v.setTake(take);
            v.setSettings(settings);
            // Sin internet la vista previa sigue, sin manos.
            if (settings.show.manosPiano) await v.setManos(BASE_MODELOS).catch(() => undefined);
            return v;
          });
    void crear.then((v) => {
      if (!vivo) {
        v.destroy();
        return;
      }
      viz = v;
      v.canvas.style.width = `${ancho}px`;
      v.canvas.style.height = `${alto}px`;
      el.replaceChildren(v.canvas);
      const ciclo = Math.min(CICLO, Math.max(4, take.duration - desdeVideo));
      const cuadro = () => {
        if (!pausa.current) v.render(desdeVideo + (((performance.now() - inicio) / 1000) % ciclo));
        raf = requestAnimationFrame(cuadro);
      };
      raf = requestAnimationFrame(cuadro);
    });
    return () => {
      vivo = false;
      cancelAnimationFrame(raf);
      viz?.destroy();
      el.replaceChildren();
    };
  }, [take, settings, aspect, instrumento]);

  if (!take) return null;
  return (
    <figure className={styles.previa}>
      <div ref={caja} className={styles.lienzo} aria-label="Vista previa del video" role="img" />
      <figcaption className="ui-etiqueta">Vista previa</figcaption>
    </figure>
  );
}
