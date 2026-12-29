import { expect, test } from '@playwright/test';

test('el estudio se abre con guitarra o batería y muestra sus opciones', async ({ page }, info) => {
  test.skip(info.project.name === 'celular', 'Las opciones están en el estudio de escritorio');
  await page.goto('/estudio?instrumento=guitarra');
  const selector = page.getByRole('button', { name: /^Instrumento: Guitarra/ });
  await expect(selector).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Tablatura' })).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'Sonido de la guitarra' })).toBeVisible();
  // Lo del piano no aparece.
  await expect(page.getByRole('button', { name: /^Manos y dedos/ })).toHaveCount(0);

  // El tablero de arriba cambia a batería.
  await selector.click();
  const tablero = page.getByRole('radiogroup', { name: 'Elegir instrumento' });
  await expect(tablero).toBeVisible();
  await page.screenshot({ path: `test-results/capturas/selector-${info.project.name}.png` });
  await tablero.getByRole('radio', { name: /Batería/ }).click();
  await expect(tablero).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Instrumento: Batería/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Partitura de batería' })).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'Sensibilidad del micrófono' })).toBeVisible();

  // Sin pieza, la hoja muestra el pentagrama vacío.
  await page.getByRole('tab', { name: 'Partitura de batería' }).click();
  await expect(page.getByText('Hoja vacía.')).toBeVisible();
});

test('el menú solo muestra lo que sirve en 3D y recuerda lo abierto', async ({ page }, info) => {
  test.skip(info.project.name === 'celular', 'Las opciones están en el estudio de escritorio');
  // Aquí importa el menú, no el dibujo: sin tarjeta gráfica la vista 3D frena toda la página.
  await page.route(/guitarra3d/, (r) => r.abort());
  await page.goto('/estudio?instrumento=guitarra');
  // En 3D se esconde lo que esa vista no usa (tema, estilo de notas, chispas y guías).
  const notas = page.getByRole('button', { name: /^Notas/ });
  await expect(notas).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('switch', { name: 'Guitarra en 3D' }).click();
  await expect(page.getByRole('radiogroup', { name: 'Cámara' })).toBeVisible();
  await expect(notas).toHaveCount(0);
  await page.getByRole('switch', { name: 'Guitarra en 3D' }).click();
  // Una sección abierta sigue abierta al recargar.
  await notas.click();
  await page.reload();
  await expect(page.getByRole('radiogroup', { name: 'Estilo de las notas' })).toBeVisible();
});

/** Tres notas de piano: la prueba no depende de las piezas de Jacobo, que no están en el repositorio. */
function midiPiano(): Buffer {
  const events: number[] = [0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20, 0x00, 0xc0, 0x00];
  for (const pitch of [60, 64, 67]) events.push(0x00, 0x90, pitch, 90, 0x83, 0x60, 0x80, pitch, 0);
  events.push(0x00, 0xff, 0x2f, 0x00);
  const header = Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0]);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(events.length);
  return Buffer.concat([header, Buffer.from('MTrk'), len, Buffer.from(events)]);
}

test('cada instrumento muestra solo lo suyo, también con una pieza abierta (BUG-015)', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'celular', 'Las opciones están en el estudio de escritorio');
  const elegir = async (de: RegExp, a: RegExp) => {
    await page.getByRole('button', { name: de }).click();
    await page
      .getByRole('radiogroup', { name: 'Elegir instrumento' })
      .getByRole('radio', { name: a })
      .click();
  };
  const manos = page.getByRole('button', { name: /^Manos y dedos/ });
  await page.goto('/estudio?instrumento=guitarra');
  // Abrir una pieza de piano pasa el selector a Piano, no lo deja en Guitarra.
  await page
    .locator('input[accept=".mid,.midi,audio/midi"]')
    .setInputFiles({ name: 'tres-notas.mid', mimeType: 'audio/midi', buffer: midiPiano() });
  await expect(page.getByRole('button', { name: /^Instrumento: Piano/ })).toBeVisible();
  await expect(manos).toBeVisible();

  // En la batería no queda nada del piano ni el estilo de las notas, que ahí no dibuja nada.
  await elegir(/^Instrumento: Piano/, /Batería/);
  await expect(manos).toHaveCount(0);
  await page.getByRole('radio', { name: 'Carriles' }).click();
  await page.getByRole('button', { name: /^Notas/ }).click();
  await expect(page.getByRole('slider', { name: 'Brillo de los golpes' })).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'Estilo de las notas' })).toHaveCount(0);

  // Al volver al piano sigue ahí lo que estaba abierto.
  await elegir(/^Instrumento: Batería/, /Piano/);
  await expect(manos).toBeVisible();
  await expect(page.getByText(/tres-notas/i).first()).toBeVisible();
});

test('la pantalla principal abre el estudio con guitarra', async ({ page }) => {
  await page.goto('/app');
  // Pedido 67: dentro de la app el estudio se abre en la misma pestaña (máximo dos pestañas).
  await page.getByRole('button', { name: 'Abrir con guitarra' }).click();
  await expect(page).toHaveURL(/instrumento=guitarra/);
});

test('se bajan los sonidos grabados del instrumento elegido (pedido 25)', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'celular', 'Basta con probarlo en escritorio');
  const pedidos: string[] = [];
  page.on('response', (r) => {
    const ruta = new URL(r.url()).pathname;
    if (ruta.includes('/instrumentos/') && r.ok()) pedidos.push(ruta);
  });
  await page.goto('/estudio?instrumento=guitarra');
  // La guitarra de acero (timbre por defecto): manifiesto y sus grabaciones.
  await expect
    .poll(
      () => pedidos.filter((p) => p.includes('/instrumentos/acero/') && p.endsWith('.flac')).length,
      {
        timeout: 20_000,
      },
    )
    .toBeGreaterThan(15);
  expect(pedidos.some((p) => p.includes('/instrumentos/bateria/'))).toBe(false);

  await page.getByRole('button', { name: /^Instrumento: Guitarra/ }).click();
  await page
    .getByRole('radiogroup', { name: 'Elegir instrumento' })
    .getByRole('radio', { name: /Batería/ })
    .click();
  await expect
    .poll(
      () =>
        pedidos.filter((p) => p.includes('/instrumentos/bateria/') && p.endsWith('.flac')).length,
      {
        timeout: 30_000,
      },
    )
    .toBeGreaterThan(60);

  // Cada banco se decodifica en el navegador (FLAC) y no está en silencio.
  const picos = await page.evaluate(async () => {
    const ctx = new OfflineAudioContext(2, 44100, 44100);
    const salida: Record<string, number> = {};
    for (const banco of ['nylon', 'acero', 'electrica', 'bajo', 'bateria']) {
      const m = (await (await fetch(`/instrumentos/${banco}/manifiesto.json`)).json()) as {
        zonas?: { archivo: string }[];
        piezas?: Record<string, { archivos: string[] }[]>;
      };
      const archivo = m.zonas?.[0]?.archivo ?? Object.values(m.piezas ?? {})[0]![0]!.archivos[0]!;
      const datos = await (await fetch(`/instrumentos/${banco}/${archivo}`)).arrayBuffer();
      const canal = (await ctx.decodeAudioData(datos)).getChannelData(0);
      salida[banco] = canal.reduce((mx, v) => Math.max(mx, Math.abs(v)), 0);
    }
    return salida;
  });
  expect(Object.keys(picos)).toHaveLength(5);
  for (const pico of Object.values(picos)) expect(pico).toBeGreaterThan(0.05);
});

test('En vivo dentro del estudio y la pantalla para transmitir (pedido 47)', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'celular', 'El estudio de escritorio');
  test.setTimeout(120_000);
  await page.goto('/estudio');
  await page.getByRole('tab', { name: 'En vivo' }).click();
  // Sigue en el estudio, con sus columnas, y la pestaña En vivo marcada.
  await expect(page).toHaveURL(/\/estudio/);
  await expect(page.getByRole('tab', { name: 'En vivo' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('complementary', { name: 'Ajustes del visualizador' })).toBeVisible();
  const barra = page.getByRole('status').filter({ hasText: 'En vivo · toca tu instrumento' });
  await expect(barra).toBeVisible();
  const [pantalla] = await Promise.all([
    page.waitForEvent('popup'),
    barra.getByRole('button', { name: 'Pantalla para transmitir' }).click(),
  ]);
  await expect(pantalla).toHaveURL(/\/en-vivo/);
  // Volver a la pestaña Estudio sale del modo en vivo.
  await page.getByRole('tab', { name: 'Estudio' }).click();
  await expect(barra).toHaveCount(0);
});

test('ocultar la interfaz y escribir un color con números (pedido 65)', async ({ page }, info) => {
  test.skip(info.project.name === 'celular', 'El estudio de escritorio');
  await page.goto('/estudio?instrumento=piano');
  const ajustes = page.getByRole('complementary', { name: 'Ajustes del visualizador' });
  await expect(ajustes).toBeVisible();
  // Color con números: el tono de la mano derecha a 200 (azul).
  await ajustes.getByRole('button', { name: /^Notas/ }).click();
  await ajustes.getByLabel('Números de Mano derecha').click();
  const tono = ajustes.getByLabel('Tono de Mano derecha');
  await tono.fill('200');
  await expect(ajustes.getByLabel('Tono de Mano derecha')).toHaveValue('200');
  // Solo el visualizador; Esc lo trae de vuelta.
  await page.getByRole('button', { name: 'Ocultar la interfaz' }).click();
  await expect(ajustes).toBeHidden();
  await expect(page.getByRole('button', { name: 'Mostrar la interfaz' })).toBeVisible();
  await page.screenshot({ path: 'test-results/capturas/solo-visualizador.png' });
  await page.keyboard.press('Escape');
  await expect(ajustes).toBeVisible();
});

test('opacidad del video de las manos (pedido 65)', async ({ page }, info) => {
  test.skip(info.project.name === 'celular', 'El estudio de escritorio');
  await page.goto('/estudio?instrumento=piano');
  const ajustes = page.getByRole('complementary', { name: 'Ajustes del visualizador' });
  await expect(ajustes.getByRole('slider', { name: 'Opacidad del video' })).toHaveCount(0);
  await ajustes.getByRole('button', { name: /^Pantalla y tema/ }).click();
  await ajustes.getByRole('radio', { name: 'Cámara en recuadro' }).click();
  await expect(ajustes.getByRole('slider', { name: 'Opacidad del video' })).toBeVisible();
});

test('la batería en 3D se arma a gusto y se guarda', async ({ page }, info) => {
  test.skip(info.project.name !== 'escritorio', 'el editor es el mismo en todos los tamaños');
  await page.route(/bateria3d/, (r) => r.abort());
  await page.goto('/estudio?instrumento=bateria');
  await page
    .getByRole('radiogroup', { name: 'Vista de la batería' })
    .getByRole('radio', { name: 'En 3D' })
    .click();
  await page.getByText('Piezas, lugares y tamaños').click();
  const piezas = page.getByRole('group', { name: 'Piezas de la batería' });
  const china = piezas.getByRole('button', { name: 'China' });
  await expect(china).toHaveAttribute('aria-pressed', 'false');

  // El kit de metal trae china y dos bombos; el de rock, no.
  await page.getByRole('radiogroup', { name: 'Kit' }).getByRole('radio', { name: 'Metal' }).click();
  await expect(china).toHaveAttribute('aria-pressed', 'true');
  const bombos = page.getByRole('radiogroup', { name: 'Bombos' });
  await expect(bombos.getByRole('radio', { name: 'Dos bombos' })).toBeChecked();

  await china.click();
  await expect(china).toHaveAttribute('aria-pressed', 'false');
  await page.getByLabel('Pieza', { exact: true }).selectOption({ label: 'Ride' });
  await page.getByLabel('Tamaño', { exact: true }).fill('120');
  await page.getByLabel('Altura', { exact: true }).fill('-10');
  await page.getByLabel('Guardar esta batería como').fill('La mía');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();

  // De vuelta al de fábrica y otra vez a la guardada: trae la china quitada y el ride grande.
  await page.getByRole('button', { name: 'Dejar el kit como venía' }).click();
  await expect(china).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'La mía', exact: true }).click();
  await expect(china).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByLabel('Tamaño', { exact: true })).toHaveValue('120');
});

test('la afinación cambia las cuerdas y la guitarra 3D se pinta a gusto', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'escritorio', 'los ajustes son los mismos en todos los tamaños');
  await page.route(/guitarra3d/, (r) => r.abort());
  await page.goto('/estudio?instrumento=guitarra');
  await expect(page.getByText(/De la más grave a la más aguda: E A D G B E\./)).toBeVisible();
  await page
    .getByRole('radiogroup', { name: 'Afinación' })
    .getByRole('radio', { name: 'Drop D' })
    .click();
  await expect(page.getByText(/De la más grave a la más aguda: D A D G B E\./)).toBeVisible();

  await page.getByRole('switch', { name: 'Guitarra en 3D' }).click();
  await page.getByText('Pintar la guitarra').click();
  const cuerpo = page.getByRole('radiogroup', { name: 'Cuerpo' });
  await cuerpo.getByRole('radio', { name: 'Verde' }).click();
  await page.getByLabel('Guardar esta guitarra como').fill('La verde');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await page.getByRole('button', { name: 'Dejarla como venía' }).click();
  await expect(cuerpo.getByRole('radio', { name: 'Original' })).toBeChecked();
  // Lo guardado (y la afinación) sigue ahí al recargar.
  await page.reload();
  await expect(page.getByText(/D A D G B E\./)).toBeVisible();
  await page.getByText('Pintar la guitarra').click();
  await page.getByRole('button', { name: 'La verde', exact: true }).click();
  await expect(cuerpo.getByRole('radio', { name: 'Verde' })).toBeChecked();
});
