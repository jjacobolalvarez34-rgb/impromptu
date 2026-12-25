import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@impromptu/ui';
import styles from './SettingsPanel.module.css';

interface Guardado {
  id: string;
  nombre: string;
}

/** Lista de diseños propios (baterías, guitarras) y el campo para guardar el de ahora. */
export function Guardados<T extends Guardado>({
  titulo,
  cosa,
  propios,
  esActual,
  onPoner,
  onBorrar,
  onGuardar,
}: {
  /** "Mis baterías". */
  titulo: string;
  /** "batería". */
  cosa: string;
  propios: readonly T[];
  esActual: (x: T) => boolean;
  onPoner: (x: T) => void;
  onBorrar: (id: string) => void;
  onGuardar: (nombre: string) => void;
}) {
  const [nombre, setNombre] = useState('');
  return (
    <>
      {propios.length > 0 && (
        <>
          <p className={styles.rotulo} aria-hidden="true">
            {titulo}
          </p>
          <ul className={styles.propios} aria-label={titulo}>
            {propios.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  className={styles.kitPropio}
                  aria-pressed={esActual(x)}
                  onClick={() => onPoner(x)}
                >
                  {x.nombre}
                </button>
                <button
                  type="button"
                  className={styles.borrar}
                  aria-label={`Borrar ${x.nombre}`}
                  onClick={() => onBorrar(x.id)}
                >
                  <Trash2 aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <form
        className={styles.guardar}
        onSubmit={(ev) => {
          ev.preventDefault();
          onGuardar(nombre);
          setNombre('');
        }}
      >
        <label>
          Guardar {cosa === 'bajo' || cosa === 'ukelele' ? 'este' : 'esta'} {cosa} como
          <input
            value={nombre}
            maxLength={24}
            placeholder={`Mi ${cosa} ${propios.length + 1}`}
            onChange={(ev) => setNombre(ev.target.value)}
          />
        </label>
        <Button type="submit">Guardar</Button>
      </form>
    </>
  );
}
