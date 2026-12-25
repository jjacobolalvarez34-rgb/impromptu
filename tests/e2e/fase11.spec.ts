import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Fase 11 (gráficos): capturas de la guitarra y la batería con las piezas de prueba, para
 * revisar a ojo los números de traste, las gemas de la batería y lo demás de esta fase.
 */
async function abrirPrueba(
  page: Page,
  nombre: RegExp,
  instrumento: RegExp,
  desde = 0,
  /** En una pieza corta, a media velocidad: con el equipo ocupado se acababa antes de pausar. */
  lento = false,
) {
  await page.goto('/estudio');
  await page.getByRole('button', { name: nombre }).filter({ hasText: instrumento }).first().click();
  // Con el equipo ocupado, abrir la pieza puede pasar de los 5 s por omisión.
  await expect(page.getByRole('button', { name: /Reproducir/ }).first()).toBeEnabled({
    timeout: 30_000,
  });
  // Ir a un momento de la pieza con la línea de tiempo (Mayús + → avanza 10 s, → 2 s).
  if (desde > 0) {
    await page.getByRole('slider', { name: /Línea de tiempo/ }).focus();
    for (let s = 0; s + 10 <= desde; s += 10) await page.keyboard.press('Shift+ArrowRight');
    for (let s = 0; s + 2 <= desde % 10; s += 2) await page.keyboard.press('ArrowRight');
  }
  if (lento) await page.getByRole('radio', { name: '0,5×', exact: true }).click();
  // Que suene un rato: las notas quedan cerca del mástil o de los parches.
  await page.getByRole('button', { name: 'Reproducir', exact: true }).click();
  await page.waitForTimeout(lento ? 5000 : 2500);
  await page.getByRole('button', { name: 'Pausar', exact: true }).click();
  await page.waitForTimeout(300);
}

test('guitarra: números de traste legibles', async ({ page }, info) => {
  test.skip(info.project.name === 'celular', 'Capturas de escritorio');
  test.setTimeout(240_000);
  // Al final de la pieza hay rasgueos: flechas hacia abajo (ámbar) y hacia arriba (verde).
  await abrirPrueba(page, /rasgueo/, /Guitarra/, 2, true);
  await page.screenshot({ path: 'test-results/capturas/fase11-guitarra.png' });
});

test('batería: golpes como gemas que no se pegan', async ({ page }, info) => {
  test.skip(info.project.name === 'celular', 'Capturas de escritorio');
  test.setTimeout(240_000);
  await page.goto('/estudio');
  // El pulso del tempo en la esquina (pedido 18), con la opción de que suene.
  await page.getByRole('button', { name: /^Guías y pulso/ }).click();
  await page.getByRole('switch', { name: 'Pulso en una esquina' }).click();
  await expect(page.getByRole('switch', { name: 'Que suene el pulso' })).toBeVisible();
  await abrirPrueba(page, /rock/, /Batería/);
  await page.screenshot({ path: 'test-results/capturas/fase11-bateria.png' });

  // Vista de batería real (pedido 17): cada pieza en su lugar.
  await page.getByRole('radio', { name: 'Batería real' }).click();
  await expect(page.getByText('Cada pieza está donde va en una batería')).toBeVisible();
  await page.getByRole('button', { name: 'Reproducir', exact: true }).click();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: 'Pausar', exact: true }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/capturas/fase11-bateria-real.png' });
});

test('batería: el hi-hat abierto se ve hueco y el cerrado lleno', async ({ page }, info) => {
  test.skip(info.project.name === 'celular', 'Capturas de escritorio');
  test.setTimeout(240_000);
  await abrirPrueba(page, /funk/, /Batería/);
  await page.screenshot({ path: 'test-results/capturas/fase11-hihat.png' });
});

test('calidad del piano: elegir Alta baja más capas (pedido 33)', async ({ page }, info) => {
  test.skip(info.project.name === 'celular', 'Ajustes del escritorio');
  test.setTimeout(240_000);
  const pedidas = new Set<string>();
  page.on('request', (r) => {
    const m = /\/audio\/[A-Za-z]+\d+v(\d+)\.mp3$/.exec(r.url());
    if (m) pedidas.add(m[1]!);
  });
  await page.goto('/estudio?instrumento=piano');
  await page.getByRole('button', { name: /^Sonido del piano/ }).click();
  const calidad = page.getByRole('radiogroup', { name: 'Calidad del piano' });
  await calidad.getByRole('radio', { name: 'Alta' }).click();
  await expect(page.getByText(/8 capas de fuerza|Descargando el piano/)).toBeVisible();
  // Capas que solo tiene la calidad alta (3, 7, 11).
  await expect
    .poll(() => ['3', '7', '11'].every((c) => pedidas.has(c)), { timeout: 60_000 })
    .toBe(true);
});

test('sonido del piano: sin el piano estudio publicado, suena el ligero (pedido 69)', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'celular', 'Ajustes del escritorio');
  test.setTimeout(240_000);
  let mp3 = 0;
  page.on('request', (r) => {
    if (/\/audio\/[A-Za-z]+\d+v\d+\.mp3$/.test(r.url())) mp3++;
  });
  await page.goto('/estudio?instrumento=piano');
  await page.getByRole('button', { name: /^Sonido del piano/ }).click();
  const sonido = page.getByRole('radiogroup', { name: 'Sonido del piano' });
  await expect(sonido.getByRole('radio', { name: 'Estudio (FLAC)' })).toBeChecked();
  await expect(page.getByText(/todavía no está publicado/)).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => mp3, { timeout: 60_000 }).toBeGreaterThan(0);
  await sonido.getByRole('radio', { name: 'Ligero (MP3)' }).click();
  await expect(page.getByText('La versión en MP3 de siempre: baja más rápido.')).toBeVisible();
});

test('con la guitarra no se baja el piano; al pasar a piano sí (Jacobo, 2026-12-20)', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'celular', 'Basta con una pantalla');
  test.setTimeout(240_000);
  let piano = 0;
  page.on('request', (r) => {
    if (/\/audio\/[A-Za-z]+\d+v\d+\.mp3$|piano-estudio\//.test(r.url())) piano++;
  });
  await page.goto('/estudio?instrumento=guitarra');
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 60_000 });
  // Tiempo de sobra para que arranquen las descargas (los sonidos de guitarra sí bajan).
  await page.waitForTimeout(8_000);
  expect(piano).toBe(0);
  await page.goto('/estudio?instrumento=piano');
  await expect.poll(() => piano, { timeout: 60_000 }).toBeGreaterThan(0);
});

/** MIDI de piano: arpegios en la izquierda y acordes con melodía en la derecha (4 compases). */
function midiPiano(): Buffer {
  const vlq = (n: number) => {
    const b = [n & 0x7f];
    while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80);
    return b;
  };
  const eventos: [number, number, number][] = []; // [tick, nota, 1 prende / 0 apaga]
  const acordes = [
    [48, 55, 60, 64, 72, 76, 79],
    [43, 50, 55, 59, 71, 74, 79],
    [45, 52, 57, 60, 72, 76, 81],
    [41, 48, 53, 57, 69, 72, 77],
  ];
  acordes.forEach((a, c) => {
    for (let k = 0; k < 8; k++) {
      const t = c * 1920 + k * 240;
      const nota = a[k % 4]!;
      eventos.push([t, nota, 1], [t + 230, nota, 0]);
    }
    for (const nota of a.slice(4)) eventos.push([c * 1920, nota, 1], [c * 1920 + 1800, nota, 0]);
  });
  eventos.sort((x, y) => x[0] - y[0] || x[2] - y[2]);
  const datos: number[] = [0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20];
  let antes = 0;
  for (const [t, nota, on] of eventos) {
    datos.push(...vlq(t - antes), on ? 0x90 : 0x80, nota, on ? 92 : 0);
    antes = t;
  }
  datos.push(0x00, 0xff, 0x2f, 0x00);
  const cabeza = Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0]);
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  return Buffer.concat([cabeza, Buffer.from('MTrk'), largo, Buffer.from(datos)]);
}

test('piano: las manos que tocan se cargan y se dibujan sobre las teclas', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'celular', 'Capturas de escritorio');
  test.setTimeout(120_000);
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await page.goto('/estudio?instrumento=piano');
  await page.locator('input[accept=".mid,.midi,audio/midi"]').setInputFiles({
    name: 'acordes.mid',
    mimeType: 'audio/midi',
    buffer: midiPiano(),
  });
  await expect(page.getByRole('button', { name: 'Reproducir', exact: true })).toBeEnabled();
  const modelo = page.waitForResponse((r) => r.url().includes('/modelos3d/mano/scene.gltf'));
  await page.getByRole('switch', { name: 'Manos que tocan' }).click();
  expect((await modelo).ok()).toBe(true);
  const lienzo = page.getByRole('img', { name: 'Visualizador de notas' });
  await page.waitForTimeout(4000);
  const conManos = await lienzo.screenshot({ path: 'test-results/capturas/fase11-manos.png' });
  await page.getByRole('switch', { name: 'Manos que tocan' }).click();
  await page.waitForTimeout(600);
  expect(conManos.equals(await lienzo.screenshot())).toBe(false);
  expect(errores).toEqual([]);
});

test('piano con acabado de calidad: notas redondeadas, teclado realista, humo (pedido 41)', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'celular', 'Capturas de escritorio');
  test.setTimeout(600_000);
  // eslint-disable-next-line no-console
  page.on('pageerror', (e) => console.log('ERROR DE LA PÁGINA:', e.message));
  await page.goto('/estudio?instrumento=piano');
  await page.locator('input[accept=".mid,.midi,audio/midi"]').setInputFiles({
    name: 'acordes.mid',
    mimeType: 'audio/midi',
    buffer: midiPiano(),
  });
  await expect(page.getByRole('button', { name: 'Reproducir', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Reproducir', exact: true }).click();
  await page.waitForTimeout(2600);
  await page.getByRole('button', { name: 'Pausar', exact: true }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/capturas/fase11-piano.png' });
  // El teclado más arriba (deja lugar para las manos).
  const altura = page.getByRole('slider', { name: 'Altura del teclado' });
  await altura.focus();
  for (let i = 0; i < 25; i++) await page.keyboard.press('ArrowRight');
  // Desde el inicio y pausando solo si sigue sonando (con el equipo lento la pieza de 8 s se acaba).
  const momento = async (espera: number) => {
    await page.getByRole('button', { name: 'Ir al inicio' }).click();
    await page.getByRole('button', { name: 'Reproducir', exact: true }).click();
    await page.waitForTimeout(espera);
    const pausar = page.getByRole('button', { name: 'Pausar', exact: true });
    // La pieza puede acabarse entre mirar y tocar: entonces ya está en pausa y el botón no existe.
    if (await pausar.isVisible()) await pausar.click({ timeout: 5000 }).catch(() => undefined);
    await expect(page.getByRole('button', { name: 'Reproducir', exact: true })).toBeVisible({
      timeout: 30_000,
    });
  };
  await momento(1200);
  await page.screenshot({ path: 'test-results/capturas/fase11-piano-arriba.png' });
  // Pedido 64: los ocho estilos con volumen que aprobó Jacobo; Vidrio es el de por defecto.
  await page.getByRole('button', { name: /^Notas/ }).click();
  const estilos = page.getByRole('radiogroup', { name: 'Estilo de las notas' });
  await expect(estilos.getByRole('radio', { name: 'Vidrio', exact: true })).toBeChecked();
  const lienzo = page.getByLabel('Visualizador de notas');
  for (const nombre of [
    'Vidrio',
    'Bloques',
    'Gemas',
    'Oro',
    'Diamantes',
    'Luz',
    'Claro',
    'Chispa',
  ]) {
    await estilos.getByRole('radio', { name: nombre, exact: true }).click();
    await momento(1500);
    await lienzo.screenshot({ path: `test-results/capturas/nota-${nombre.toLowerCase()}.png` });
  }
  // "Claro" pone su fondo gris; al volver a otro estilo regresa el tema Ámbar.
  await estilos.getByRole('radio', { name: 'Claro', exact: true }).click();
  await page.getByRole('button', { name: /^Pantalla y tema/ }).click();
  const temas = page.getByRole('radiogroup', { name: 'Tema' });
  await expect(temas.getByRole('radio', { name: 'Claro', exact: true })).toBeChecked();
  await estilos.getByRole('radio', { name: 'Satín' }).click();
  await expect(temas.getByRole('radio', { name: 'Ámbar', exact: true })).toBeChecked();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/capturas/fase11-piano-satin.png' });
  // Colores listos: "Hielo" (azul y blanco) con Cristal.
  await estilos.getByRole('radio', { name: 'Cristal' }).click();
  const hielo = page
    .getByRole('group', { name: 'Colores listos' })
    .getByRole('button', { name: 'Hielo' });
  await hielo.click();
  await expect(hielo).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/capturas/fase11-piano-hielo.png' });
});

test('bajo: mástil realista y el dedo que pulsa (i, m)', async ({ page }, info) => {
  test.skip(info.project.name === 'celular', 'Capturas de escritorio');
  test.setTimeout(240_000);
  await abrirPrueba(page, /rock/, /Bajo/);
  await page.screenshot({ path: 'test-results/capturas/fase11-bajo.png' });
});

test('guitarra en 3D: las tres cámaras (pedido 63)', async ({ page }, info) => {
  test.skip(info.project.name === 'celular', 'Capturas de escritorio');
  test.setTimeout(480_000);
  await page.goto('/estudio');
  await page
    .getByRole('button', { name: /arpegios/ })
    .filter({ hasText: /Guitarra/ })
    .first()
    .click();
  // Con el equipo ocupado, abrir la pieza puede pasar de los 5 s por omisión.
  await expect(page.getByRole('button', { name: /Reproducir/ }).first()).toBeEnabled({
    timeout: 30_000,
  });
  await page.getByRole('switch', { name: 'Guitarra en 3D' }).click();
  const lienzo = page.getByRole('img', { name: 'Guitarra en 3D' });
  await expect(lienzo).toBeVisible({ timeout: 30_000 });
  const camaras = page.getByRole('radiogroup', { name: 'Cámara' });
  for (const [nombre, archivo] of [
    ['Baja (diagonal)', 'baja'],
    ['De frente', 'frente'],
    ['Desde arriba', 'arriba'],
  ] as const) {
    await camaras.getByRole('radio', { name: nombre }).click();
    await page.getByRole('button', { name: 'Ir al inicio' }).click();
    await page.getByRole('button', { name: 'Reproducir', exact: true }).click();
    await page.waitForTimeout(1800);
    const pausar = page.getByRole('button', { name: 'Pausar', exact: true });
    // La pieza puede acabarse entre mirar y tocar: entonces ya está en pausa y el botón no existe.
    if (await pausar.isVisible()) await pausar.click({ timeout: 5000 }).catch(() => undefined);
    await expect(page.getByRole('button', { name: 'Reproducir', exact: true })).toBeVisible({
      timeout: 30_000,
    });
    await lienzo.screenshot({ path: `test-results/capturas/guitarra3d-${archivo}.png` });
  }
  // Como las capturas de Whammy que mandó Jacobo: vertical, cámara baja, la Roja superstrat.
  await page.getByRole('radio', { name: 'Roja superstrat' }).click();
  await camaras.getByRole('radio', { name: 'Baja (diagonal)' }).click();
  await page
    .getByRole('radiogroup', { name: 'Formato' })
    .getByRole('radio', { name: 'Vertical 9:16' })
    .click();
  await page.getByRole('button', { name: 'Ir al inicio' }).click();
  await page.getByRole('button', { name: 'Reproducir', exact: true }).click();
  await page.waitForTimeout(4000);
  const pausar = page.getByRole('button', { name: 'Pausar', exact: true });
  if (await pausar.isVisible()) await pausar.click();
  await lienzo.screenshot({ path: 'test-results/capturas/guitarra3d-vertical.png' });
});

test('bajo en 3D: su propio modelo, con las dos manos, y se puede pintar', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'celular', 'Capturas de escritorio');
  test.setTimeout(240_000);
  const modelo = page.waitForResponse((r) => r.url().includes('modelos3d/bajo/guitarra.gltf'));
  await page.goto('/estudio');
  await page.getByRole('button', { name: /rock/ }).filter({ hasText: /Bajo/ }).first().click();
  await expect(page.getByRole('button', { name: /Reproducir/ }).first()).toBeEnabled({
    timeout: 30_000,
  });
  await page.getByRole('switch', { name: 'Bajo en 3D' }).click();
  const lienzo = page.getByRole('img', { name: 'Bajo en 3D' });
  await expect(lienzo).toBeVisible({ timeout: 30_000 });
  expect((await modelo).ok()).toBe(true);
  // El modelo no se elige: es el del bajo.
  await expect(page.getByRole('radiogroup', { name: 'Modelo' })).toHaveCount(0);
  await page.getByRole('switch', { name: 'Manos translúcidas' }).click();
  await page.getByText('Pintar el bajo').click();
  await page
    .getByRole('radiogroup', { name: 'Cuerpo' })
    .getByRole('radio', { name: 'Azul' })
    .click();
  await page.waitForTimeout(3000);
  await lienzo.screenshot({ path: 'test-results/capturas/bajo3d.png' });
});

test('ukelele: se elige, y en 3D trae su modelo, sus acordes y sus afinaciones', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'celular', 'Capturas de escritorio');
  test.setTimeout(240_000);
  const modelo = page.waitForResponse((r) => r.url().includes('modelos3d/ukelele/guitarra.gltf'));
  await page.goto('/estudio?instrumento=ukelele');
  await expect(page.getByRole('button', { name: /^Instrumento: Ukelele/ })).toBeVisible();
  await page
    .getByRole('button', { name: /susanna/i })
    .first()
    .click();
  await expect(page.getByRole('button', { name: /Reproducir/ }).first()).toBeEnabled({
    timeout: 30_000,
  });
  await expect(page.getByRole('tab', { name: 'Tablatura' })).toBeVisible();
  await expect(page.getByText(/G C E A/)).toBeVisible();
  await page.getByRole('switch', { name: 'Ukelele en 3D' }).click();
  const lienzo = page.getByRole('img', { name: 'Ukelele en 3D' });
  await expect(lienzo).toBeVisible({ timeout: 30_000 });
  expect((await modelo).ok()).toBe(true);
  await expect(page.getByRole('radiogroup', { name: 'Modelo' })).toHaveCount(0);
  await page.getByRole('switch', { name: 'Manos translúcidas' }).click();
  await page.getByText('Pintar el ukelele').click();
  await expect(page.getByRole('radiogroup', { name: 'Golpeador y pastillas' })).toHaveCount(0);
  await page.waitForTimeout(3000);
  await lienzo.screenshot({ path: 'test-results/capturas/ukelele3d.png' });
});

test('batería en 3D: cámaras, colores y vuelta a la vista plana', async ({ page }, info) => {
  test.skip(info.project.name === 'celular', 'Capturas de escritorio');
  test.setTimeout(480_000);
  await page.goto('/estudio');
  await page
    .getByRole('button', { name: /rock/ })
    .filter({ hasText: /Batería/ })
    .first()
    .click();
  await expect(page.getByRole('button', { name: /Reproducir/ }).first()).toBeEnabled({
    timeout: 30_000,
  });
  const vistas = page.getByRole('radiogroup', { name: 'Vista de la batería' });
  await vistas.getByRole('radio', { name: 'En 3D' }).click();
  const lienzo = page.getByRole('img', { name: 'Batería en 3D' });
  await expect(lienzo).toBeVisible({ timeout: 30_000 });
  // Sin intro, para que la captura sea de los golpes y no de la cámara llegando.
  await page.getByRole('switch', { name: 'Intro de cámara' }).click();
  const camaras = page.getByRole('radiogroup', { name: 'Cámara de la batería' });
  const colores = page.getByRole('radiogroup', { name: 'Color de los tambores' });
  for (const [camara, color, archivo] of [
    ['Del baterista', 'Roja', 'baterista'],
    ['Del público', 'Ámbar', 'publico'],
    ['Desde arriba', 'Azul', 'arriba'],
  ] as const) {
    await camaras.getByRole('radio', { name: camara }).click();
    await colores.getByRole('radio', { name: color }).click();
    await page.getByRole('button', { name: 'Ir al inicio' }).click();
    await page.getByRole('button', { name: 'Reproducir', exact: true }).click();
    await page.waitForTimeout(1800);
    const pausar = page.getByRole('button', { name: 'Pausar', exact: true });
    // La pieza puede acabarse entre mirar y tocar: entonces ya está en pausa y el botón no existe.
    if (await pausar.isVisible()) await pausar.click({ timeout: 5000 }).catch(() => undefined);
    await lienzo.screenshot({ path: `test-results/capturas/bateria3d-${archivo}.png` });
  }
  // Lo que en 3D no hace nada se esconde, y al volver a los carriles regresa.
  await expect(page.getByRole('button', { name: /^Notas/ })).toHaveCount(0);
  await vistas.getByRole('radio', { name: 'Carriles' }).click();
  await expect(lienzo).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Notas/ }).first()).toBeVisible();
});
