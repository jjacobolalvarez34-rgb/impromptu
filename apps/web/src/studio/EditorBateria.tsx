import { useId, useState } from 'react';
import {
  FIJAS_KIT,
  PIEZAS_BATERIA,
  PIEZAS_EXTRA,
  PIEZAS_KIT,
  alternarPieza,
  bombosDe,
  tienePieza,
} from '@impromptu/core';
import type { AjustePieza, ConfigBateria } from '@impromptu/core';
import { Button, Slider } from '@impromptu/ui';
import { ColorField } from './ColorField';
import { Guardados } from './Guardados';
import { Opciones } from './SeccionAjustes';
import { useStudio } from './store';
import styles from './SettingsPanel.module.css';

export const KITS_UI = [
  { value: 'rock', label: 'Rock' },
  { value: 'jazz', label: 'Jazz' },
  { value: 'metal', label: 'Metal' },
  { value: 'fusion', label: 'Fusión' },
] as const;

const BOMBOS = [
  { value: 'uno', label: 'Uno' },
  { value: 'pedal', label: 'Doble pedal' },
  { value: 'dos', label: 'Dos bombos' },
] as const;

const PLATILLOS = [
  { value: 'bronce', label: 'Bronce' },
  { value: 'negro', label: 'Negros' },
  { value: 'plata', label: 'Plateados' },
] as const;

const COLORES = [
  { value: 'roja', label: 'Roja' },
  { value: 'negra', label: 'Negra' },
  { value: 'azul', label: 'Azul' },
  { value: 'ambar', label: 'Ámbar' },
  { value: 'propio', label: 'Otro' },
] as const;

const NOMBRES = new Map([...PIEZAS_BATERIA, ...PIEZAS_EXTRA].map((p) => [p.id, p.nombre]));
const nombreDe = (id: string) => NOMBRES.get(id) ?? id;

const cm = (v: number) => `${v > 0 ? '+' : ''}${v} cm`;

/** Los cambios de lugar que no cambian nada se quitan: el kit guardado queda limpio. */
function limpiar(a: AjustePieza): AjustePieza | null {
  const queda = Object.entries(a).filter(([k, v]) => v !== (k === 'talla' ? 1 : 0));
  return queda.length > 0 ? Object.fromEntries(queda) : null;
}

/** Arma la batería 3D: kit, bombos, piezas, lugar y tamaño de cada una, color y nombre. */
export function EditorBateria() {
  const show = useStudio((s) => s.settings.show);
  const propias = useStudio((s) => s.bateriasPropias);
  const { setSettings, guardarBateria, borrarBateria } = useStudio.getState();
  const [pieza, setPieza] = useState('crash');
  const idPieza = useId();
  const c: ConfigBateria = show.kitBateria ?? {};
  const kit = c.kit ?? 'rock';

  const cambiarShow = (patch: Partial<typeof show>) => {
    const { settings } = useStudio.getState();
    setSettings({ show: { ...settings.show, ...patch } });
  };
  const cambiar = (patch: Partial<ConfigBateria>) =>
    cambiarShow({ kitBateria: { ...c, ...patch } });

  const puestas = PIEZAS_KIT.filter((id) => tienePieza(c, id));
  const elegida = puestas.includes(pieza) ? pieza : 'caja';
  const ajuste = c.ajustes?.[elegida] ?? {};
  const mover = (patch: AjustePieza | null) => {
    const ajustes = { ...c.ajustes };
    const nuevo = patch && limpiar({ ...ajuste, ...patch });
    if (nuevo) ajustes[elegida] = nuevo;
    else delete ajustes[elegida];
    cambiar({ ajustes });
  };
  const lugar = (eje: 'x' | 'y' | 'z', label: string, max: number) => (
    <Slider
      label={label}
      min={-max}
      max={max}
      value={Math.round((ajuste[eje] ?? 0) * 100)}
      onChange={(v) => mover({ [eje]: v / 100 })}
      format={cm}
    />
  );
  const cambiada = Boolean(
    c.quitar?.length || c.poner?.length || Object.keys(c.ajustes ?? {}).length || c.bombos,
  );

  return (
    <>
      <Opciones
        label="Kit"
        options={KITS_UI}
        value={kit}
        // Otro kit empieza de fábrica; el color, los platillos y el nombre se quedan.
        onChange={(k) =>
          cambiar({
            kit: k,
            bombos: undefined,
            quitar: undefined,
            poner: undefined,
            ajustes: undefined,
          })
        }
      />
      <Opciones
        label="Bombos"
        options={BOMBOS}
        value={bombosDe(c)}
        onChange={(bombos) => cambiar({ bombos })}
      />
      <Opciones
        label="Color de los tambores"
        options={COLORES}
        value={c.color ? 'propio' : (show.lacaBateria ?? 'roja')}
        onChange={(v) =>
          v === 'propio'
            ? cambiar({ color: c.color ?? '#7a3cff' })
            : cambiarShow({ lacaBateria: v, kitBateria: { ...c, color: undefined } })
        }
      />
      {c.color && (
        <ColorField
          label="Color propio"
          value={c.color}
          onChange={(color) => {
            const actual = useStudio.getState().settings.show.kitBateria ?? {};
            cambiarShow({ kitBateria: { ...actual, color } });
          }}
        />
      )}
      <Opciones
        label="Platillos"
        options={PLATILLOS}
        value={c.platillos ?? 'bronce'}
        onChange={(platillos) => cambiar({ platillos })}
      />
      <details className={styles.armar}>
        <summary>Piezas, lugares y tamaños</summary>
        <div className={styles.armarCuerpo}>
          <div className={styles.opciones}>
            <p className={styles.rotulo} aria-hidden="true">
              Piezas
            </p>
            <div className={styles.piezas} role="group" aria-label="Piezas de la batería">
              {PIEZAS_KIT.filter((id) => !FIJAS_KIT.includes(id)).map((id) => (
                <button
                  key={id}
                  type="button"
                  className={styles.pieza}
                  aria-pressed={tienePieza(c, id)}
                  onClick={() => {
                    if (!tienePieza(c, id)) setPieza(id);
                    cambiar(alternarPieza(c, id));
                  }}
                >
                  {nombreDe(id)}
                </button>
              ))}
            </div>
          </div>

          <fieldset className={styles.mover}>
            <legend>Mover y cambiar de tamaño</legend>
            <label htmlFor={idPieza}>Pieza</label>
            <select id={idPieza} value={elegida} onChange={(e) => setPieza(e.target.value)}>
              {puestas.map((id) => (
                <option key={id} value={id}>
                  {nombreDe(id)}
                </option>
              ))}
            </select>
            <Slider
              label="Tamaño"
              min={60}
              max={150}
              value={Math.round((ajuste.talla ?? 1) * 100)}
              onChange={(v) => mover({ talla: v / 100 })}
              format={(v) => `${v} %`}
            />
            {lugar('x', 'Izquierda o derecha', 60)}
            {lugar('z', 'Lejos o cerca', 40)}
            {elegida !== 'bombo' && (
              <>
                {lugar('y', 'Altura', 40)}
                <Slider
                  label="Inclinación"
                  min={-30}
                  max={30}
                  value={Math.round(((ajuste.inclina ?? 0) * 180) / Math.PI)}
                  onChange={(v) => mover({ inclina: (v * Math.PI) / 180 })}
                  format={(v) => `${v > 0 ? '+' : ''}${v}°`}
                />
              </>
            )}
            {c.ajustes?.[elegida] && <Button onClick={() => mover(null)}>Volver a su lugar</Button>}
          </fieldset>

          <div className={styles.guardar}>
            <label>
              Nombre en el bombo
              <input
                value={c.nombre ?? ''}
                maxLength={18}
                placeholder="Impromptu"
                onChange={(e) => cambiar({ nombre: e.target.value || undefined })}
              />
            </label>
          </div>
          {cambiada && (
            <Button
              onClick={() =>
                cambiar({
                  bombos: undefined,
                  quitar: undefined,
                  poner: undefined,
                  ajustes: undefined,
                })
              }
            >
              Dejar el kit como venía
            </Button>
          )}
        </div>
      </details>
      <Guardados
        titulo="Mis baterías"
        cosa="batería"
        propios={propias}
        esActual={(b) => JSON.stringify(b.kit) === JSON.stringify(c)}
        onPoner={(b) => cambiarShow({ kitBateria: b.kit })}
        onBorrar={borrarBateria}
        onGuardar={(nombre) => guardarBateria(nombre, c)}
      />
    </>
  );
}
