import { expect, it } from 'vitest';
import { crearRespiro } from './respiro';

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
