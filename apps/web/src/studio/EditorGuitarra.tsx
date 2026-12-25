import type { ConfigGuitarra } from '@impromptu/core';
import { Button } from '@impromptu/ui';
import { ColorField } from './ColorField';
import { Guardados } from './Guardados';
import { Opciones } from './SeccionAjustes';
import { useStudio } from './store';
import styles from './SettingsPanel.module.css';

type Zona = 'cuerpo' | 'golpeador' | 'mastil' | 'diapason' | 'mano';

/** Colores de un toque para cada parte; "Otro" abre el selector. */
const LACAS = [
  { value: '#0f0f12', label: 'Negro' },
  { value: '#f2e6cf', label: 'Crema' },
  { value: '#b3123c', label: 'Rojo' },
  { value: '#1f8f5f', label: 'Verde' },
  { value: '#1d5fd6', label: 'Azul' },
  { value: '#f0a020', label: 'Ámbar' },
];
const PLASTICOS = [
  { value: '#f1ede4', label: 'Blanco' },
  { value: '#1a1a1e', label: 'Negro' },
  { value: '#b3123c', label: 'Rojo' },
];
const MADERAS = [
  { value: '#d9a86a', label: 'Arce' },
  { value: '#5a3420', label: 'Palisandro' },
  { value: '#2a1c16', label: 'Ébano' },
];
const CRISTALES = [
  { value: '#ffb36b', label: 'Ámbar' },
  { value: '#ff8fd0', label: 'Rosa' },
  { value: '#a8ffb0', label: 'Verde' },
];

const HERRAJES = [
  { value: 'cromo', label: 'Cromo' },
  { value: 'dorado', label: 'Dorados' },
  { value: 'negro', label: 'Negros' },
] as const;

const ZONAS: readonly {
  zona: Zona;
  label: string;
  original: string;
  listos: { value: string; label: string }[];
}[] = [
  { zona: 'cuerpo', label: 'Cuerpo', original: 'Original', listos: LACAS },
  { zona: 'golpeador', label: 'Golpeador y pastillas', original: 'Original', listos: PLASTICOS },
  { zona: 'mastil', label: 'Mástil y clavijero', original: 'Original', listos: MADERAS },
  { zona: 'diapason', label: 'Diapasón', original: 'Original', listos: MADERAS },
];

/** Pinta la guitarra o el bajo 3D: cuerpo, golpeador, maderas, herrajes y el cristal de la mano. */
export function EditorGuitarra({ cual }: { cual: 'guitarra3d' | 'bajo3d' }) {
  const esBajo = cual === 'bajo3d';
  const c = useStudio((s) => s.settings.show[cual]) ?? {};
  const conMano = useStudio((s) => s.settings.show.mano3d === true);
  const propias = useStudio((s) => s.guitarrasPropias);
  const { guardarGuitarra, borrarGuitarra } = useStudio.getState();
  const poner = (colores: ConfigGuitarra) => {
    const { settings, setSettings } = useStudio.getState();
    setSettings({ show: { ...settings.show, [cual]: colores } });
  };
  // Se lee de nuevo al aplicar: el selector de color avisa un cuadro después.
  const cambiar = (patch: Partial<ConfigGuitarra>) =>
    poner({ ...useStudio.getState().settings.show[cual], ...patch });

  const parte = ({ zona, label, original, listos }: (typeof ZONAS)[number]) => {
    const color = c[zona];
    const listo = listos.some((x) => x.value === color);
    return (
      <div key={zona} className={styles.parteGuitarra}>
        <Opciones
          label={label}
          options={[{ value: '', label: original }, ...listos, { value: 'otro', label: 'Otro' }]}
          value={!color ? '' : listo ? color : 'otro'}
          onChange={(v) => cambiar({ [zona]: v === '' ? undefined : v === 'otro' ? '#7a3cff' : v })}
        />
        {color && !listo && (
          <ColorField
            label={`Color de ${label.toLowerCase()}`}
            value={color}
            onChange={(hex) => cambiar({ [zona]: hex })}
          />
        )}
      </div>
    );
  };

  return (
    <details className={styles.armar}>
      <summary>{esBajo ? 'Pintar el bajo' : 'Pintar la guitarra'}</summary>
      <div className={styles.armarCuerpo}>
        {ZONAS.map(parte)}
        <Opciones
          label="Herrajes"
          options={HERRAJES}
          value={c.herrajes ?? 'cromo'}
          onChange={(herrajes) => cambiar({ herrajes })}
        />
        {conMano && parte({ zona: 'mano', label: 'Mano', original: 'Hielo', listos: CRISTALES })}
        {Object.values(c).some(Boolean) && (
          <Button onClick={() => poner({})}>
            {esBajo ? 'Dejarlo como venía' : 'Dejarla como venía'}
          </Button>
        )}
        <Guardados
          titulo={esBajo ? 'Mis colores guardados' : 'Mis guitarras'}
          cosa={esBajo ? 'bajo' : 'guitarra'}
          propios={propias}
          esActual={(g) => JSON.stringify(g.colores) === JSON.stringify(c)}
          onPoner={(g) => poner(g.colores)}
          onBorrar={borrarGuitarra}
          onGuardar={(nombre) => guardarGuitarra(nombre, c)}
        />
      </div>
    </details>
  );
}
