import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** Guía sobre el estudio (Jacobo, 2026-12-25): ilumina cada parte de verdad y se puede repetir. */
const PASOS = 12;

const tarjeta = (page: Page) =>
  page.getByRole('dialog', { name: /./ }).and(page.locator('[data-paso]'));

test('la guía se ofrece la primera vez, recorre todo y no vuelve a salir', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'celular', 'La guía completa es la del estudio de escritorio');
  // Doce pasos con capturas y una recarga: en un equipo lento pasa de los 60 s por omisión.
  test.setTimeout(180_000);
  await page.goto('/estudio?instrumento=piano');
  const oferta = page.getByRole('region', { name: 'Guía del estudio' });
  await oferta.getByRole('button', { name: 'Ver la guía' }).click();
  const guia = tarjeta(page);
  await expect(guia).toBeVisible();

  const vistos: string[] = [];
  for (let i = 0; i < PASOS; i++) {
    vistos.push((await guia.getAttribute('data-paso'))!);
    // Todos los pasos están en pantalla: ninguno se salta ni queda sin marca.
    await expect(guia).toContainText(`${i + 1} de ${PASOS}`);
    await page.waitForTimeout(400);
    const t = (await guia.boundingBox())!;
    const v = page.viewportSize()!;
    expect(t.x).toBeGreaterThanOrEqual(0);
    expect(t.y).toBeGreaterThanOrEqual(0);
    expect(t.x + t.width).toBeLessThanOrEqual(v.width);
    expect(t.y + t.height).toBeLessThanOrEqual(v.height);
    if (['instrumento', 'abrir', 'lienzo', 'ajustes', 'exportar'].includes(vistos[i]!))
      await page.screenshot({ path: `test-results/capturas/guia-${vistos[i]}.png` });
    // Sin pieza abierta ofrece una de ejemplo, y con ella abierta deja de ofrecerla.
    if (vistos[i] === 'abrir') {
      const ejemplo = guia.getByRole('button', { name: 'Abrir una de ejemplo' });
      await ejemplo.click();
      await expect(page.getByText('Oda a la alegría').first()).toBeVisible();
      await expect(ejemplo).toHaveCount(0);
    }
    // Lo iluminado se puede usar sin cerrar la guía.
    if (vistos[i] === 'reproducir') {
      await page.getByRole('button', { name: 'Reproducir', exact: true }).click();
      await page.getByRole('button', { name: 'Pausar', exact: true }).click();
      await expect(guia).toBeVisible();
    }
    await guia.getByRole('button', { name: i === PASOS - 1 ? 'Terminar' : 'Siguiente' }).click();
  }
  expect(new Set(vistos).size).toBe(PASOS);
  await expect(guia).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Ver la guía' })).toBeVisible();
  await expect(oferta).toHaveCount(0);
  // Se puede repetir desde la brújula, y Esc la cierra.
  await page.getByRole('button', { name: 'Ver la guía' }).click();
  await expect(guia.getByRole('button', { name: 'Siguiente' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(guia).toHaveCount(0);
});

test('la guía de la batería abre una pieza de batería y no habla de cuerdas', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'celular', 'La guía completa es la del estudio de escritorio');
  await page.goto('/estudio?instrumento=bateria&guia');
  const guia = tarjeta(page);
  for (let i = 0; i < 2; i++) await guia.getByRole('button', { name: 'Siguiente' }).click();
  await guia.getByRole('button', { name: 'Abrir una de ejemplo' }).click();
  await expect(page.getByRole('button', { name: /^Instrumento: Batería/ })).toBeVisible();
  for (let i = 0; i < 2; i++) await guia.getByRole('button', { name: 'Siguiente' }).click();
  await expect(guia).toContainText('Cada golpe cae en su pieza');
});
