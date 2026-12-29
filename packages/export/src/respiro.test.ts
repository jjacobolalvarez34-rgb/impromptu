import { expect, it } from 'vitest';
import { avisosHastaCancelar, crearRespiro } from './respiro';

it('un bucle largo deja pasar lo demás (cancelar) sin parar en cada vuelta', async () => {
  let reloj = 0;
  const respiro = crearRespiro(100, () => reloj);
  let cancelado = false;
  setTimeout(() => (cancelado = true), 0);
  let vueltas = 0;
  let pausas = 0;
  while (!cancelado && vueltas < 100_000) {
    vueltas++;
    reloj += 40;
    if (await respiro()) pausas++;
  }
  expect(cancelado).toBe(true);
  expect(pausas).toBe(Math.floor(vueltas / 3));
});

it('después de cancelar no llega ningún aviso de avance', () => {
  const control = new AbortController();
  const vistos: number[] = [];
  const avisar = avisosHastaCancelar((v: number) => vistos.push(v), control.signal);
  avisar(0.1);
  control.abort();
  avisar(0.2);
  expect(vistos).toEqual([0.1]);
});
