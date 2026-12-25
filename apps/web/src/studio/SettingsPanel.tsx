import {
  AFINACIONES_DE,
  CLAVE_AFINACION,
  afinacionDe,
  esDeCuerdas,
  nombresCuerdas,
} from '@impromptu/core';
import type { InstrumentoCuerdas, PedalKind } from '@impromptu/core';
import {
  ESTILOS_LISTOS,
  PALETAS,
  THEMES,
  esEseEstilo,
  instrumentoDe,
  paletaDe,
} from '@impromptu/render';
import { Button, Slider, Switch } from '@impromptu/ui';
import type { Instrument } from '@impromptu/core';
import { autoAssign } from './edit';
import { ColorField } from './ColorField';
import { Opciones, Seccion } from './SeccionAjustes';
import { EditorBateria, KITS_UI } from './EditorBateria';
import { EditorGuitarra } from './EditorGuitarra';
import { EstilosPiano, LuzPiano, PolvoDeLuz } from './EditorEfectos';
import { CalidadDelPiano, PanelSustain, useResumenPiano } from './SonidoPiano';
import { useStudio } from './store';
import { bateriaEn3D } from './video3d';
import type { KeyboardMode } from './store';
import styles from './SettingsPanel.module.css';

const TIMBRES = [
  { value: 'nylon', label: 'Nylon' },
  { value: 'acero', label: 'Acero' },
  { value: 'electrica', label: 'Eléctrica' },
] as const;

const SENSIBILIDAD = [
  { value: '0.6', label: 'Baja' },
  { value: '1', label: 'Media' },
  { value: '1.4', label: 'Alta' },
] as const;

/** Lo de abajo de la pantalla y su brillo, con el nombre de cada instrumento. */
const PARTE_DE_ABAJO: Record<Instrument, string> = {
  piano: 'del teclado',
  guitar: 'del mástil',
  bass: 'del mástil',
  ukulele: 'del mástil',
  drums: 'de los parches',
};
const BRILLO_DE: Record<Instrument, string> = {
  piano: 'Brillo de la tecla',
  guitar: 'Brillo del traste',
  bass: 'Brillo del traste',
  ukulele: 'Brillo del traste',
  drums: 'Brillo del parche',
};

/** Los de cuerdas: su nombre, con artículo, y su editor de colores (`show`). */
const DE_CUERDAS = {
  guitar: { nombre: 'Guitarra', con: 'la guitarra', colores: 'guitarra3d' },
  bass: { nombre: 'Bajo', con: 'el bajo', colores: 'bajo3d' },
  ukulele: { nombre: 'Ukelele', con: 'el ukelele', colores: 'ukelele3d' },
} as const;

/** La afinación del instrumento, y cómo queda cada cuerda. */
function Afinaciones({ instrumento }: { instrumento: InstrumentoCuerdas }) {
  const show = useStudio((s) => s.settings.show);
  const clave = CLAVE_AFINACION[instrumento];
  const opciones = AFINACIONES_DE[instrumento];
  const cuerdas = nombresCuerdas(afinacionDe(instrumento, show[clave])).reverse();
  return (
    <>
      <Opciones
        label="Afinación"
        options={opciones}
        value={show[clave] ?? opciones[0]!.value}
        onChange={(v) => {
          const { settings, setSettings } = useStudio.getState();
          setSettings({ show: { ...settings.show, [clave]: v } });
        }}
      />
      <p className="ui-secundario">
        {instrumento === 'ukulele' ? 'De la 4.ª a la 1.ª' : 'De la más grave a la más aguda'}:{' '}
        {cuerdas.join(' ')}. La pieza suena igual; cambian los trastes donde se toca.
      </p>
    </>
  );
}

/** Pedidos 42 y 65: de dónde sale el color de cada nota (como el panel de SeeMusic). */
const MODOS_COLOR = [
  { value: 'mano', label: 'Por mano' },
  { value: 'uno', label: 'Uno solo' },
  { value: 'division', label: 'Dividido' },
  { value: 'pista', label: 'Por pista' },
  { value: 'canal', label: 'Por canal' },
  { value: 'nota12', label: '12 notas' },
  { value: 'degradado', label: 'Degradado' },
  { value: 'azar', label: 'Al azar' },
] as const;

const NOMBRES_NOTA = [
  'Do',
  'Do#',
  'Re',
  'Re#',
  'Mi',
  'Fa',
  'Fa#',
  'Sol',
  'Sol#',
  'La',
  'La#',
  'Si',
];
const nombreTecla = (p: number) => `${NOMBRES_NOTA[p % 12]}${Math.floor(p / 12) - 1}`;

/** Pedido 41: qué sale al tocar. */
const PARTICULAS = [
  { value: 'ambas', label: 'Chispas y polvo' },
  { value: 'chispas', label: 'Chispas' },
  { value: 'humo', label: 'Polvo de luz' },
  { value: 'ninguna', label: 'Nada' },
] as const;

const ESTILOS_TECLADO = [
  { value: 'realista', label: 'Realista' },
  { value: 'plano', label: 'Plano' },
] as const;

/** P25: las guitarras 3D a elegir (y la provisional, por si un equipo no puede con ellas). */
const MODELOS_3D = [
  { value: 'renend', label: 'Negra clásica' },
  { value: 'kastorides', label: 'Azul' },
  { value: 'logan', label: 'Roja superstrat' },
  { value: 'provisional', label: 'Sencilla' },
] as const;

/** Pedido 63: desde dónde se mira la guitarra en 3D. */
const CAMARAS_3D = [
  { value: 'baja', label: 'Baja (diagonal)' },
  { value: 'frente', label: 'De frente' },
  { value: 'arriba', label: 'Desde arriba' },
] as const;

/** Fase 11 (pedido 17): carriles o una batería como la de verdad. */
const VISTAS_BATERIA = [
  { value: 'carriles', label: 'Carriles' },
  { value: 'kit', label: 'Batería real' },
  { value: '3d', label: 'En 3D' },
] as const;

/** Batería 3D: desde dónde se mira y el color de los tambores. */
const CAMARAS_BATERIA = [
  { value: 'baterista', label: 'Del baterista' },
  { value: 'publico', label: 'Del público' },
  { value: 'arriba', label: 'Desde arriba' },
] as const;

const KEYBOARDS = [
  { value: 'auto', label: 'Auto' },
  { value: '61', label: '61' },
  { value: '76', label: '76' },
  { value: '88', label: '88' },
] as const;

const NOTE_STYLES = [
  // Pedido 64: los ocho aprobados por Jacobo (con volumen, como SeeMusic y Rousseau).
  { value: 'vidrio', label: 'Vidrio' },
  { value: 'bloque', label: 'Bloques' },
  { value: 'gema', label: 'Gemas' },
  { value: 'oro', label: 'Oro' },
  { value: 'diamante', label: 'Diamantes' },
  { value: 'luz', label: 'Luz' },
  { value: 'claro', label: 'Claro' },
  { value: 'chispa', label: 'Chispa' },
  { value: 'cristal', label: 'Cristal' },
  { value: 'satin', label: 'Satín' },
  { value: 'glow', label: 'Brillante' },
  { value: 'flat', label: 'Plano' },
] as const;

const LAYOUTS = [
  { value: 'visualizer', label: 'Solo visualizador' },
  { value: 'camera-inset', label: 'Cámara en recuadro' },
  { value: 'camera-top', label: 'Cámara arriba' },
  { value: 'background', label: 'Fondo' },
] as const;

const BACKGROUNDS = [
  { value: 'video', label: 'Video' },
  { value: 'blur', label: 'Desenfoque' },
  { value: 'color', label: 'Color' },
] as const;

const HAND_SIZES = [
  { value: 'small', label: 'Pequeña' },
  { value: 'medium', label: 'Mediana' },
  { value: 'large', label: 'Grande' },
] as const;

const PEDALS: { kind: PedalKind; label: string }[] = [
  { kind: 'sustain', label: 'Sustain' },
  { kind: 'sostenuto', label: 'Sostenuto' },
  { kind: 'soft', label: 'Una corda' },
];

/**
 * Ajustes del visualizador, en secciones que se abren y se cierran. Primero el instrumento, luego
 * cómo se ven las notas y al final el sonido; solo aparece lo que hace algo en la vista elegida.
 */
export function SettingsPanel() {
  const settings = useStudio((s) => s.settings);
  const keyboard = useStudio((s) => s.keyboard);
  const handSize = useStudio((s) => s.handSize);
  const hasTake = useStudio((s) => s.take !== null);
  // Las opciones dependen del instrumento: el de la pieza abierta o, sin pieza, el elegido.
  const instrumento = useStudio((s) => (s.take ? instrumentoDe(s.take) : s.instrumento));
  const piano = instrumento === 'piano';
  const guitarra = useStudio((s) => s.guitarra);
  const sensibilidad = useStudio((s) => s.sensibilidadBateria);
  const sonidoPiano = useResumenPiano();
  const estilosPropios = useStudio((s) => s.estilosPropios);
  const { setSettings, setKeyboard } = useStudio.getState();

  const setEffect = (patch: Partial<typeof settings.effects>) =>
    setSettings({ effects: { ...settings.effects, ...patch } });
  // Lee los colores del estado al aplicar, no del render: así no se pierde un cambio.
  const setEstilo = (patch: NonNullable<typeof settings.estilo>) =>
    setSettings({ estilo: { ...useStudio.getState().settings.estilo, ...patch } });
  const setColor = (hand: keyof typeof settings.colors) => (hex: string) => {
    const current = useStudio.getState().settings.colors;
    setSettings({ colors: { ...current, [hand]: hex } });
  };
  const togglePedal = (kind: PedalKind) => (on: boolean) =>
    setSettings({
      show: {
        ...settings.show,
        pedals: on
          ? [...settings.show.pedals, kind]
          : settings.show.pedals.filter((k) => k !== kind),
      },
    });

  /** Nombre visible de la opción elegida, para los resúmenes. */
  const nombre = <T extends string>(lista: readonly { value: T; label: string }[], v: T) =>
    lista.find((o) => o.value === v)?.label ?? '';
  const deCuerdas = esDeCuerdas(instrumento) ? DE_CUERDAS[instrumento] : null;
  // La vista 3D tiene su propio escenario: no usa plantilla, tema, estilo de notas ni guías.
  const guitarraEn3d = deCuerdas !== null && settings.show.vista3d === true;
  const bateria3d = bateriaEn3D(settings, instrumento);
  const en3d = guitarraEn3d || bateria3d;
  const kit = instrumento === 'drums' && settings.show.drumView === 'kit';
  const estilo = settings.estilo;
  const particulas = estilo?.particulas ?? 'ambas';
  const modoColor = estilo?.colorUnico ? 'uno' : (estilo?.colorModo ?? 'mano');
  const lista = (...partes: (string | false | undefined)[]) => partes.filter(Boolean).join(' · ');
  const setShow = (patch: Partial<typeof settings.show>) =>
    setSettings({ show: { ...settings.show, ...patch } });

  // Lo de abajo de la pantalla: va con el instrumento (teclado, mástil o parches).
  const parteDeAbajo = (
    <>
      {!kit && (
        <Slider
          label={`Altura ${PARTE_DE_ABAJO[instrumento]}`}
          max={40}
          value={Math.round((estilo?.elevacion ?? 0) * 100)}
          onChange={(v) => setEstilo({ elevacion: v / 100 })}
          format={(v) => (v === 0 ? 'Abajo' : `${v} % más arriba`)}
        />
      )}
      <Slider
        label={BRILLO_DE[instrumento]}
        max={200}
        value={settings.effects.keyGlow}
        onChange={(keyGlow) => setEffect({ keyGlow })}
        format={(v) => `${v} %`}
      />
    </>
  );

  return (
    <div className={styles.secciones}>
      {piano && (
        <Seccion
          id="estilos"
          titulo="Estilos"
          resumen={
            [...ESTILOS_LISTOS, ...estilosPropios].find((e) => esEseEstilo(settings, e.visual))
              ?.nombre ?? 'A tu gusto'
          }
        >
          <EstilosPiano />
        </Seccion>
      )}

      {piano && (
        <Seccion
          id="instrumento"
          titulo="Teclado"
          resumen={lista(
            keyboard === 'auto' ? 'Teclas: auto' : `${keyboard} teclas`,
            nombre(ESTILOS_TECLADO, estilo?.teclado ?? 'realista'),
          )}
        >
          <Opciones
            label="Cantidad de teclas"
            options={KEYBOARDS}
            value={keyboard}
            onChange={(v) => setKeyboard(v as KeyboardMode)}
          />
          <Opciones
            label="Aspecto de las teclas"
            options={ESTILOS_TECLADO}
            value={estilo?.teclado ?? 'realista'}
            onChange={(teclado) => setEstilo({ teclado })}
          />
          <Switch
            label="Manos que tocan"
            checked={settings.show.manosPiano === true}
            onChange={(manosPiano) => setShow({ manosPiano })}
          />
          {parteDeAbajo}
        </Seccion>
      )}

      {deCuerdas && esDeCuerdas(instrumento) && (
        <Seccion
          id="instrumento"
          titulo={deCuerdas.nombre}
          resumen={
            en3d
              ? lista(
                  'En 3D',
                  instrumento === 'guitar' &&
                    nombre(MODELOS_3D, settings.show.modelo3d ?? 'renend'),
                  nombre(CAMARAS_3D, settings.show.camara3d ?? 'baja'),
                )
              : 'Mástil plano'
          }
        >
          {/* Pedido 63 (como Whammy): la guitarra en 3D, con su cámara. */}
          <Switch
            label={`${deCuerdas.nombre} en 3D`}
            checked={guitarraEn3d}
            onChange={(vista3d) => setShow({ vista3d })}
          />
          {en3d ? (
            <>
              {instrumento === 'guitar' && (
                <Opciones
                  label="Modelo"
                  options={MODELOS_3D}
                  value={settings.show.modelo3d ?? 'renend'}
                  onChange={(modelo3d) => setShow({ modelo3d })}
                />
              )}
              <Opciones
                label="Cámara"
                options={CAMARAS_3D}
                value={settings.show.camara3d ?? 'baja'}
                onChange={(camara3d) => setShow({ camara3d })}
              />
              {(instrumento !== 'guitar' || settings.show.modelo3d !== 'provisional') && (
                <EditorGuitarra cual={deCuerdas.colores} />
              )}
              <Switch
                label="Intro de cámara"
                checked={settings.show.intro3d !== false}
                onChange={(intro3d) => setShow({ intro3d })}
              />
              <Switch
                label={instrumento === 'guitar' ? 'Mano translúcida' : 'Manos translúcidas'}
                checked={settings.show.mano3d === true}
                onChange={(mano3d) => setShow({ mano3d })}
              />
              <Switch
                label="Acorde y tablatura al lado"
                checked={settings.show.panel3d !== false}
                onChange={(panel3d) => setShow({ panel3d })}
              />
              <Switch
                label="Borde de neón"
                checked={settings.show.neon3d !== false}
                onChange={(neon3d) => setShow({ neon3d })}
              />
            </>
          ) : (
            <>
              {/* Pedido 63: las notas vienen desde lejos, como por un mástil que se aleja. */}
              <Switch
                label="Mástil en perspectiva"
                checked={settings.show.perspectiva !== false}
                onChange={(perspectiva) => setShow({ perspectiva })}
              />
              {parteDeAbajo}
            </>
          )}
          {instrumento !== 'bass' && (
            <Switch
              label="Flechas de rasgueo"
              checked={settings.show.strums !== false}
              onChange={(strums) => setShow({ strums })}
            />
          )}
          {instrumento === 'guitar' && (
            <>
              <Opciones
                label="Sonido de la guitarra"
                titulo="Sonido"
                options={TIMBRES}
                value={guitarra.timbre}
                onChange={(timbre) => useStudio.getState().setGuitarra({ timbre })}
              />
            </>
          )}
          <Afinaciones instrumento={instrumento} />
        </Seccion>
      )}

      {instrumento === 'drums' && (
        <Seccion
          id="instrumento"
          titulo="Batería"
          resumen={lista(
            nombre(VISTAS_BATERIA, settings.show.drumView ?? 'carriles'),
            bateria3d && nombre(KITS_UI, settings.show.kitBateria?.kit ?? 'rock'),
            bateria3d && nombre(CAMARAS_BATERIA, settings.show.camaraBateria ?? 'baterista'),
          )}
        >
          <Opciones
            label="Vista de la batería"
            titulo="Vista"
            options={VISTAS_BATERIA}
            value={settings.show.drumView ?? 'carriles'}
            onChange={(drumView) => setShow({ drumView })}
          />
          <p className="ui-secundario">
            {bateria3d
              ? 'La batería completa, con las baquetas tocando: los golpes caen sobre cada pieza.'
              : kit
                ? 'Cada pieza está donde va en una batería: los golpes bajan hasta ella.'
                : 'Cada pieza tiene su carril y su color: los golpes caen sobre su parche.'}
          </p>
          {bateria3d && (
            <>
              <Opciones
                label="Cámara de la batería"
                titulo="Cámara"
                options={CAMARAS_BATERIA}
                value={settings.show.camaraBateria ?? 'baterista'}
                onChange={(camaraBateria) => setShow({ camaraBateria })}
              />
              <Switch
                label="Intro de cámara"
                checked={settings.show.intro3d !== false}
                onChange={(intro3d) => setShow({ intro3d })}
              />
            </>
          )}
          {bateria3d && <EditorBateria />}
          {/* Pedido 40: con qué se toca cada golpe (D derecha, I izquierda, P pie). */}
          <Switch
            label="Baquetas (R, L)"
            checked={settings.show.sticking !== false}
            onChange={(sticking) => setShow({ sticking })}
          />
          {!bateria3d && parteDeAbajo}
          <Opciones
            label="Sensibilidad del micrófono"
            options={SENSIBILIDAD}
            value={String(sensibilidad) as '0.6' | '1' | '1.4'}
            onChange={(v) => useStudio.getState().setSensibilidadBateria(Number(v))}
          />
        </Seccion>
      )}

      {!en3d && (
        <>
          <Seccion
            id="notas"
            titulo="Notas"
            resumen={lista(
              nombre(NOTE_STYLES, settings.effects.noteStyle),
              piano && nombre(MODOS_COLOR, modoColor),
              `${settings.effects.fallSpeed.toFixed(1)}×`,
            )}
          >
            <Opciones
              label="Estilo de las notas"
              options={NOTE_STYLES}
              value={settings.effects.noteStyle}
              onChange={(noteStyle) => {
                const actual = useStudio.getState().settings;
                // "Claro" va con su fondo gris (captura de Westworld); al salir de él vuelve el Ámbar.
                const tema =
                  noteStyle === 'claro' ? 'claro' : actual.themeId === 'claro' ? 'ambar' : null;
                const nuevo = tema ? THEMES[tema] : undefined;
                setSettings({
                  effects: { ...actual.effects, noteStyle },
                  ...(tema && nuevo ? { themeId: tema, colors: { ...nuevo.notes } } : {}),
                });
              }}
            />
            {settings.effects.noteStyle !== 'flat' && settings.effects.noteStyle !== 'claro' && (
              <Slider
                label="Brillo de las notas"
                max={200}
                value={settings.effects.noteGlow}
                onChange={(noteGlow) => setEffect({ noteGlow })}
                format={(v) => `${v} %`}
              />
            )}
            {/* Pedidos 41 y 42: el acabado de las notas, partículas y teclado, por partes. */}
            {/* En la batería los golpes son barras propias: el redondeo y el brillo interno no aplican. */}
            {instrumento !== 'drums' && (
              <>
                <Slider
                  label="Redondeo de las notas"
                  max={100}
                  value={settings.estilo?.redondeo ?? 30}
                  onChange={(redondeo) => setEstilo({ redondeo })}
                  format={(v) => `${v} %`}
                />
                <Slider
                  label="Brillo dentro de la nota"
                  max={100}
                  value={settings.estilo?.brilloInterno ?? 60}
                  onChange={(brilloInterno) => setEstilo({ brilloInterno })}
                  format={(v) => `${v} %`}
                />
              </>
            )}
            {piano && (
              <>
                {/* Colores listos para elegir: cambian las dos manos juntas. */}
                <p className={styles.rotulo} aria-hidden="true">
                  Colores listos
                </p>
                <div className={styles.paletas} role="group" aria-label="Colores listos">
                  {PALETAS.map((p) => {
                    const activa =
                      !settings.estilo?.colorUnico && paletaDe(settings.colors)?.id === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className={styles.paleta}
                        aria-pressed={activa}
                        onClick={() => {
                          const actual = useStudio.getState().settings;
                          setSettings({
                            colors: { ...actual.colors, right: p.right, left: p.left },
                            estilo: { ...actual.estilo, colorUnico: null },
                          });
                        }}
                      >
                        <span className={styles.muestra} aria-hidden="true">
                          <span style={{ background: p.right }} />
                          <span style={{ background: p.left }} />
                        </span>
                        {p.nombre}
                      </button>
                    );
                  })}
                </div>
                {/* Pedidos 42 y 65: de dónde sale el color de cada nota. */}
                <Opciones
                  label="Color de las notas"
                  options={MODOS_COLOR}
                  value={
                    settings.estilo?.colorUnico ? 'uno' : (settings.estilo?.colorModo ?? 'mano')
                  }
                  onChange={(modo) =>
                    modo === 'uno'
                      ? setEstilo({ colorUnico: settings.colors.right })
                      : setEstilo({ colorUnico: null, colorModo: modo })
                  }
                />
                <div className={styles.colores}>
                  {settings.estilo?.colorUnico ? (
                    <ColorField
                      label="Color de todas las notas"
                      value={settings.estilo.colorUnico}
                      onChange={(colorUnico) => setEstilo({ colorUnico })}
                    />
                  ) : settings.estilo?.colorModo === 'nota12' ? (
                    <p className="ui-secundario">
                      Cada nota tiene su color (Do, Do#, Re…), en cualquier octava.
                    </p>
                  ) : settings.estilo?.colorModo === 'azar' ? (
                    <p className="ui-secundario">
                      Cada nota sale de un color distinto, siempre el mismo para esa nota.
                    </p>
                  ) : settings.estilo?.colorModo === 'degradado' ? (
                    <>
                      <ColorField
                        label="Graves"
                        value={settings.colors.left}
                        onChange={setColor('left')}
                      />
                      <ColorField
                        label="Agudos"
                        value={settings.colors.right}
                        onChange={setColor('right')}
                      />
                    </>
                  ) : settings.estilo?.colorModo === 'division' ? (
                    <>
                      <ColorField
                        label="Desde la tecla, hacia arriba"
                        value={settings.colors.right}
                        onChange={setColor('right')}
                      />
                      <ColorField
                        label="Más abajo"
                        value={settings.colors.left}
                        onChange={setColor('left')}
                      />
                      <Slider
                        label="Tecla que divide"
                        min={21}
                        max={108}
                        value={settings.estilo?.teclaDivision ?? 60}
                        onChange={(teclaDivision) => setEstilo({ teclaDivision })}
                        format={nombreTecla}
                      />
                    </>
                  ) : settings.estilo?.colorModo === 'pista' ||
                    settings.estilo?.colorModo === 'canal' ? (
                    <>
                      <ColorField
                        label={settings.estilo.colorModo === 'pista' ? 'Pista 1' : 'Canal 1'}
                        value={settings.colors.right}
                        onChange={setColor('right')}
                      />
                      <ColorField
                        label={settings.estilo.colorModo === 'pista' ? 'Pista 2' : 'Canal 2'}
                        value={settings.colors.left}
                        onChange={setColor('left')}
                      />
                      <p className="ui-secundario">
                        Las demás toman colores propios automáticamente.
                      </p>
                    </>
                  ) : (
                    <>
                      <ColorField
                        label="Mano derecha"
                        value={settings.colors.right}
                        onChange={setColor('right')}
                      />
                      <ColorField
                        label="Mano izquierda"
                        value={settings.colors.left}
                        onChange={setColor('left')}
                      />
                      <ColorField
                        label="Sin asignar"
                        value={settings.colors.unassigned}
                        onChange={setColor('unassigned')}
                      />
                    </>
                  )}
                </div>
              </>
            )}
            <Slider
              label="Velocidad de caída"
              value={settings.effects.fallSpeed}
              min={0.5}
              max={2}
              step={0.1}
              onChange={(fallSpeed) => setEffect({ fallSpeed })}
              format={(v) => `${v.toFixed(1)}×`}
            />
          </Seccion>

          <Seccion
            id="pantalla"
            titulo="Pantalla y tema"
            resumen={lista(nombre(LAYOUTS, settings.layout), THEMES[settings.themeId]?.name)}
          >
            <Opciones
              label="Plantilla"
              options={LAYOUTS}
              value={settings.layout}
              onChange={(layout) =>
                setSettings({
                  layout,
                  ...(layout === 'background' && !settings.background
                    ? { background: { kind: 'video' as const, value: '' } }
                    : {}),
                })
              }
            />
            {settings.layout !== 'visualizer' && settings.background?.kind !== 'color' && (
              <Slider
                label="Opacidad del video"
                max={100}
                value={settings.estilo?.videoOpacidad ?? 100}
                onChange={(videoOpacidad) => setEstilo({ videoOpacidad })}
                format={(v) => `${v} %`}
              />
            )}
            {settings.layout === 'background' && (
              <>
                <Opciones
                  label="Fondo"
                  options={BACKGROUNDS}
                  value={(settings.background?.kind ?? 'video') as 'video' | 'blur' | 'color'}
                  onChange={(kind) =>
                    setSettings({
                      background: { kind, value: kind === 'color' ? '#1C1C1A' : '' },
                    })
                  }
                />
                {settings.background?.kind === 'color' && (
                  <div className={styles.colores}>
                    <ColorField
                      label="Color de fondo"
                      value={settings.background.value || '#1C1C1A'}
                      onChange={(value) => setSettings({ background: { kind: 'color', value } })}
                    />
                  </div>
                )}
              </>
            )}

            <Opciones
              label="Tema"
              options={Object.values(THEMES).map((t) => ({ value: t.id, label: t.name }))}
              value={settings.themeId}
              onChange={(themeId) => {
                const theme = THEMES[themeId];
                setSettings({ themeId, ...(theme ? { colors: { ...theme.notes } } : {}) });
              }}
            />
          </Seccion>

          {/* La batería real no suelta chispas ni humo: ahí no se ofrece. */}
          {!kit && (
            <Seccion
              id="efectos"
              titulo={piano ? 'Efectos' : 'Efectos al tocar'}
              resumen={lista(
                piano &&
                  settings.effects.noteStyle !== 'claro' &&
                  ((estilo?.resplandor ?? 90) > 0 ? 'Con resplandor' : 'Sin resplandor'),
                nombre(PARTICULAS, particulas),
              )}
            >
              {/* En el tema claro no hay oscuridad que alumbrar: ahí la luz no hace nada. */}
              {piano && settings.effects.noteStyle !== 'claro' && <LuzPiano />}
              <Opciones
                label="Al tocar"
                options={PARTICULAS}
                value={particulas}
                onChange={(valor) => setEstilo({ particulas: valor })}
              />
              {particulas !== 'ninguna' && (
                <Slider
                  label="Cantidad"
                  max={200}
                  value={settings.effects.sparks}
                  onChange={(sparks) => setEffect({ sparks })}
                  format={(v) => `${v} %`}
                />
              )}
              {(particulas === 'humo' || particulas === 'ambas') && <PolvoDeLuz />}
            </Seccion>
          )}
        </>
      )}

      {piano && (
        <>
          <Seccion
            id="manos"
            titulo="Manos y dedos"
            resumen={
              lista(settings.show.fingers && 'Dedos', settings.show.noteNames && 'Nombres') ||
              'Sin números ni nombres'
            }
          >
            <Switch
              label="Números de dedo"
              checked={settings.show.fingers}
              onChange={(fingers) => setShow({ fingers })}
            />
            <Switch
              label="Nombres de las notas"
              checked={settings.show.noteNames}
              onChange={(noteNames) => setShow({ noteNames })}
            />
            <Opciones
              label="Tamaño de mano"
              options={HAND_SIZES}
              value={handSize}
              onChange={(size) => useStudio.getState().setHandSize(size)}
            />
            <Button
              disabled={!hasTake}
              onClick={() => {
                const { edit, handSize: size } = useStudio.getState();
                edit((t) => autoAssign(t, size));
              }}
            >
              Recalcular manos y dedos
            </Button>
            <p className="ui-secundario">
              Pausa y haz clic en una nota para cambiar su mano o su dedo. Lo que fijes se respeta
              al recalcular.
            </p>
          </Seccion>

          <Seccion
            id="pedales"
            titulo="Pedales a la vista"
            resumen={
              lista(...PEDALS.map((p) => settings.show.pedals.includes(p.kind) && p.label)) ||
              'Ninguno'
            }
          >
            {PEDALS.map((p) => (
              <Switch
                key={p.kind}
                label={p.label}
                checked={settings.show.pedals.includes(p.kind)}
                onChange={togglePedal(p.kind)}
              />
            ))}
          </Seccion>
        </>
      )}

      <Seccion
        id="guias"
        titulo={en3d ? 'Pulso' : 'Guías y pulso'}
        resumen={
          lista(
            !en3d && piano && settings.effects.octaveGuides && 'Octavas',
            !en3d && settings.effects.beatGuides && 'Compases',
            !en3d && settings.show.pulse && 'Pulso',
            settings.show.pulseSound && 'Con sonido',
          ) || 'Apagado'
        }
      >
        {!en3d && piano && (
          <Switch
            label="Guías de octava"
            checked={settings.effects.octaveGuides}
            onChange={(octaveGuides) => setEffect({ octaveGuides })}
          />
        )}
        {!en3d && (
          <>
            <Switch
              label="Compases y pulsos"
              checked={settings.effects.beatGuides}
              onChange={(beatGuides) => setEffect({ beatGuides })}
            />
            <Switch
              label="Pulso en una esquina"
              checked={!!settings.show.pulse}
              onChange={(pulse) => setShow({ pulse })}
            />
          </>
        )}
        {/* Siempre a la mano: suena aunque el pulso no se vea. */}
        <Switch
          label="Que suene el pulso"
          checked={!!settings.show.pulseSound}
          onChange={(pulseSound) => setShow({ pulseSound })}
        />
      </Seccion>

      {piano && (
        <Seccion id="sonido" titulo="Sonido del piano" resumen={sonidoPiano}>
          <CalidadDelPiano />
          <PanelSustain />
        </Seccion>
      )}

      {en3d && (
        <p className="ui-secundario">
          {bateria3d
            ? 'En 3D la batería tiene su propio escenario. Para elegir plantilla, tema y estilo de las notas, elige otra vista.'
            : `En 3D ${deCuerdas?.con} tiene su propio escenario. Para elegir plantilla, tema y estilo de las notas, apaga ${deCuerdas?.nombre} en 3D.`}
        </p>
      )}
    </div>
  );
}
