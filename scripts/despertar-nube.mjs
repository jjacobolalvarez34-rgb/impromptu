/**
 * Despierta la nube (Jacobo, 2026-12-29). Supabase pausa los proyectos gratis que pasan una semana
 * casi sin consultas a la base de datos. Esto hace unas pocas consultas de verdad; lo corre
 * `.github/workflows/despertar-nube.yml` varias veces al día. No lee ni cambia datos de nadie: va
 * con la clave pública de la app y las reglas por fila no le dejan ver ninguna pieza.
 *
 * Si el proyecto ya está pausado no lo puede reanudar: falla, y GitHub avisa por correo.
 */
import { pathToFileURL } from 'node:url';

const URL_NUBE = process.env.SUPABASE_URL ?? 'https://vqqivmrelxwuiajsjnrm.supabase.co';
const CLAVE_NUBE = process.env.SUPABASE_KEY ?? 'sb_publishable__v3_7ZuM17BOBMMSBERRBQ_T4ubxwPT';

/**
 * ¿Contestó la base de datos? Sí con un 200, y también con un error propio de Postgres (código de
 * 5 caracteres, como 42501 "sin permiso"): para negarlo tuvo que estar despierta.
 */
export function contestoLaBase(estado, cuerpo) {
  if (estado === 200) return true;
  try {
    return /^[0-9A-Z]{5}$/.test(JSON.parse(cuerpo).code);
  } catch {
    return false;
  }
}

async function consultar() {
  const r = await fetch(`${URL_NUBE}/rest/v1/piezas?select=id&limit=1`, {
    headers: { apikey: CLAVE_NUBE },
    signal: AbortSignal.timeout(20_000),
  });
  const cuerpo = await r.text();
  if (!contestoLaBase(r.status, cuerpo))
    throw new Error(`respondió ${r.status}: ${cuerpo.slice(0, 200)}`);
}

async function despertar({ consultas = 3, intentos = 4, espera = 15_000 } = {}) {
  let hechas = 0;
  let ultimo;
  for (let i = 0; i < intentos && hechas < consultas; i++) {
    try {
      while (hechas < consultas) {
        await consultar();
        hechas++;
      }
    } catch (e) {
      ultimo = e.cause?.code ?? e.message;
      if (i < intentos - 1) await new Promise((ok) => setTimeout(ok, espera));
    }
  }
  if (hechas < consultas) throw new Error(ultimo);
  return hechas;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    console.log(`La nube está despierta: contestó ${await despertar()} consultas.`);
  } catch (e) {
    console.error(
      `La nube no contesta (${e.message}). Si está pausada: supabase.com → proyecto impromptu → "Resume project".`,
    );
    process.exitCode = 1;
  }
}
