import type { OpcionesVideo3D, OpcionesVideoBateria } from '@impromptu/export';
import { esDeCuerdas } from '@impromptu/core';
import type { ConfigGuitarra, Instrument } from '@impromptu/core';
import type { VisualSettings } from '@impromptu/render';

/** Carpeta de los modelos 3D (guitarras y mano). */
export const BASE_MODELOS = `${import.meta.env.BASE_URL}modelos3d/`;

/** Los colores que se eligieron para el instrumento en 3D. */
export const colores3d = (show: VisualSettings['show'], i: Instrument): ConfigGuitarra =>
  (i === 'bass' ? show.bajo3d : i === 'ukulele' ? show.ukelele3d : show.guitarra3d) ?? SIN_COLORES;
const SIN_COLORES: ConfigGuitarra = {};

/**
 * Pedido 63: si el estudio muestra la guitarra, el bajo o el ukelele en 3D, el video (y su vista previa)
 * salen igual, con la misma guitarra, cámara, intro, mano y neón. Si no, null: el visualizador.
 */
export function opcionesVideo3D(
  settings: VisualSettings,
  instrumento: Instrument,
): OpcionesVideo3D | null {
  const { show } = settings;
  if (show.vista3d !== true || !esDeCuerdas(instrumento)) return null;
  const modelo = show.modelo3d ?? 'renend';
  return {
    modelo: modelo === 'provisional' ? null : modelo,
    base: BASE_MODELOS,
    camara: show.camara3d ?? 'baja',
    intro: show.intro3d !== false,
    mano: show.mano3d === true,
    neon: show.neon3d !== false,
    rasgueos: show.strums !== false,
    panel: show.panel3d !== false,
    colores: colores3d(show, instrumento),
    afinaciones: show,
  };
}

/** ¿La batería se ve en 3D? */
export const bateriaEn3D = ({ show }: VisualSettings, instrumento: Instrument): boolean =>
  instrumento === 'drums' && show.drumView === '3d';

/** Lo mismo para la batería: si el estudio la muestra en 3D, el video sale igual. */
export function opcionesVideoBateria(
  settings: VisualSettings,
  instrumento: Instrument,
): OpcionesVideoBateria | null {
  if (!bateriaEn3D(settings, instrumento)) return null;
  const { show } = settings;
  return {
    camara: show.camaraBateria ?? 'baterista',
    laca: show.lacaBateria ?? 'roja',
    kit: show.kitBateria ?? {},
    intro: show.intro3d !== false,
    baquetas: show.sticking !== false,
  };
}
