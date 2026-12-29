# BUGS — trampas conocidas y registro

## Trampas conocidas (léelas antes de tocar estas áreas)

| # | Área | Trampa | Cómo evitarla |
|---|---|---|---|
| B-001 | MIDI | Muchos teclados mandan *note on* con velocity 0 en lugar de *note off* | Tratar `0x9n` con velocity 0 como note off |
| B-002 | MIDI | Notas abiertas al parar de grabar o al desconectar el teclado | Cerrarlas con el tiempo de parada |
| B-003 | MIDI | Los teclados Yamaha y otros envían *active sensing* (0xFE) constantemente | Filtrar 0xFE, 0xF8 (clock) y demás mensajes de sistema |
| B-004 | MIDI | El pedal no siempre es 0/127: algunos mandan valores intermedios (medio pedal) | Guardar el valor completo; "pisado" si ≥ 64 para lógica binaria |
| B-005 | MIDI | Pedal FC4/FC5 con polaridad invertida según el teclado | Opción "invertir pedal" en ajustes del dispositivo |
| B-006 | MIDI | Web MIDI pide permiso y no existe en Safari | Detectar `navigator.requestMIDIAccess` y mostrar un aviso con alternativa |
| B-007 | MIDI | Usar la hora de llegada al handler en vez de `event.timeStamp` | Siempre `MIDIMessageEvent.timeStamp` |
| B-008 | Audio | `AudioContext` empieza suspendido hasta un gesto del usuario | Reanudar en el primer clic o tecla |
| B-009 | Audio | Doble sonido: el teclado suena por sus parlantes y la app también | Interruptor "sonido de la app" visible al conectar |
| B-010 | Video | Deriva de sincronía en videos largos de celular (fps variable) | Usar los timestamps de cada cuadro, no asumir fps fijo |
| B-011 | Exportar | Códec H.264 o AAC no disponible en algún navegador | `VideoEncoder.isConfigSupported` antes de empezar; ofrecer WebM |
| B-012 | Exportar | Partículas distintas en cada exportación | RNG con semilla por nota |
| B-013 | Render | Crear un objeto por nota en cada cuadro (basura y tirones) | Pool de sprites y geometría instanciada |
| B-014 | Teclado | Calcular posiciones de teclas negras como si fueran equidistantes | Usar posición por clase de nota (ver `render/keyboard`) |
| B-015 | Rango | MIDI de 88 teclas en teclado de 61 | Modo automático de rango y aviso de notas fuera de rango |
| B-016 | PWA | Caché vieja tras actualizar | Aviso "Hay una versión nueva. Recargar" |
| B-017 | Celular | La pantalla se apaga durante la grabación | Wake Lock API mientras se graba |

## Registro de bugs
```
### BUG-XXX · título
- Dónde:
- Cómo reproducir:
- Esperado / obtenido:
- Causa:
- Arreglo y prueba que lo cubre:
```

### BUG-001 · El audio propio y el video se sincronizaban con el desfase al revés
- Dónde: `packages/media/src/align.ts` (`alignAudioToNotes`), usado por "Mi audio" (fase 3) y por el video de la cámara.
- Cómo reproducir: abrir `consuelo.mid` y luego `consuelo.mp3`. La app decía "desfase +0,39 s" y el audio sonaba unos 0,8 s corrido respecto a las notas.
- Esperado / obtenido: esperado −0,39 s (el MP3 trae 0,39 s antes de la primera nota). Obtenido +0,39 s.
- Causa: la app usa MediaRef.offset como "segundo de la toma = segundo del archivo + offset", pero la alineación devolvía "archivo − toma". Las pruebas unitarias tenían la misma convención invertida, así que no lo detectaron.
- Arreglo y prueba que lo cubre: signo corregido en `align`, `alignNear` y el paso de cromagrama. `align.test.ts` ahora prueba la convención de la app (archivo con silencio al comienzo → offset negativo). Se confirmó con datos reales: al transcribir el MP3 de Consuelo, las notas de la IA calzan con el MIDI con −0,40 s, y no hay deriva en toda la pieza (±0,02 s por ventana de 20 s).

### BUG-002 · Celular: al cancelar la conversión de una grabación, la app se queda "grabando" y se traba
- Dónde: app de Android (Capacitor), pantalla Grabando (`apps/web/src/pages/Celular.tsx`, `studio/transcribeStore.ts`).
- Cómo reproducir (Jacobo, 2026-11-17): Grabar, Detener, y Cancelar mientras la IA convierte lo grabado.
- Esperado / obtenido: volver al inicio sin la grabación (o con el audio guardado). Obtenido: la pantalla sigue en "Grabando", la app se traba y no deja hacer nada.
- Causa: pendiente de investigar. Probablemente la pantalla Grabando solo sale con un error o con la pieza abierta, y cancelar no hace ninguna de las dos cosas.
- Arreglo y prueba que lo cubre (2026-11-18, app nativa, ADR-019): la conversión vive fuera de la pantalla (`Impromptu.convertir`); Cancelar detiene ONNX Runtime a mitad (`RunOptions.setTerminate`) y vuelve al inicio enseguida; una conversión nueva espera a que la anterior termine. **Sin verificar en un celular.**

### BUG-003 · Celular: no hay un botón claro para volver, y el "atrás" de Android cierra la app
- Dónde: app de Android (Capacitor), todas las pantallas.
- Cómo reproducir (Jacobo, 2026-11-17): estando en una pieza, grabando o en ajustes, buscar cómo volver; el botón atrás del sistema sale de la app.
- Esperado / obtenido: un "volver" evidente en cada pantalla, y el atrás del sistema debe ir a la pantalla anterior. Obtenido: la app se cierra.
- Causa: la app no maneja el botón atrás de Android (`@capacitor/app`, evento `backButton`), y el botón de volver de la pieza es solo un ícono pequeño.
- Arreglo y prueba que lo cubre (2026-11-18, app nativa): botón de volver de 48 dp en cada pantalla y `BackHandler` que vuelve a la anterior; solo en el inicio sale de la app. Grabando o con el micrófono abierto, pregunta antes de descartar. **Sin verificar en un celular.**

### BUG-004 · Celular: la app se cierra al convertir una grabación
- Dónde: app de Android (Capacitor), conversión con el piano con pedal (Transkun).
- Cómo reproducir (Jacobo, 2026-11-17): grabar algo con el micrófono y esperar la conversión: se quedó cargando y la app se cerró.
- Esperado / obtenido: la pieza convertida. Obtenido: la app se cierra.
- Causa (medida 2026-11-18): ONNX Runtime ocupa ~2,5 GB por segmento de 16 s: la atención arma matrices de ~3 GB si se calcula de una vez, el puntuador hace varias copias de S (691×691×90, 172 MB cada una) y el reservador de memoria de ONNX Runtime guarda los bloques sin soltarlos.
- Arreglo y prueba que lo cubre (app nativa, ADR-019): modelo para celular con la atención por partes y el puntuador aparte (de a 10 teclas), sin el reservador; el modelo se suelta al terminar cada conversión. `TranskunTest.transcribeComoPython` mide la memoria: de +2,5 GB a +0,67 GB, con las mismas 153 notas que Python. **Sin verificar en un celular.**

### BUG-008 · La app se cierra al terminar de grabar con el micrófono
- Dónde: **app de Android** (APK 0.1.0), confirmado por Jacobo el 2026-11-19.
- Cómo reproducir (Jacobo, 2026-11-19): grabar con el micrófono y tocar "Terminar": la app se cierra. Pasa **cada vez**.
- Esperado / obtenido: que la grabación pase a convertirse en notas (o quede guardada). Obtenido: la app se cierra.
- Causa (encontrada por la sesión de Velora con `adb logcat -b crash`, Redmi 12C, Android 14): `Etapa.frase` en `trabajo/AvanceSuave.kt:71` calcula el índice con `%` sobre un tiempo que puede salir negativo (el reloj de cuadros de `ColaPanel.kt` trae un valor viejo y el trabajo ya tiene un `inicio` nuevo) y da índice -1: `ArrayIndexOutOfBoundsException`. Detalle y arreglo sugerido en `docs/error-2026-11-19-frase-indice-negativo.md`.
- Arreglo (2026-11-25): `Etapa.frase` usa `Math.floorMod` sobre un tiempo nunca negativo, y el reloj de la cola arranca con la hora actual al volver a activarse. Prueba `AvanceTest` (tiempos negativos, cero y grandes en todas las etapas). **Sin verificar en el celular** (falta compilar el APK, cuando Jacobo diga).

### BUG-005 · Celular: el video exportado sale con el audio corrido (~2 s)
- Dónde: app de Android, Exportar video (`visual/Exportador.kt`).
- Cómo reproducir (Jacobo, 2026-11-18, APK 0.1, en 720p): exportar una pieza y verla: el sonido va corrido respecto a las notas.
- Causa probable: los cuadros se dibujaban con el lienzo directo sobre la superficie del codificador, que les pone la hora del reloj; si se dibuja más rápido de lo que el codificador alcanza, puede saltarse cuadros y el video queda más corto que el audio.
- Arreglo: OpenGL ES con la hora exacta de cada cuadro (`eglPresentationTimeANDROID`), sin perder cuadros; se vacía la salida del codificador antes de cada cuadro. **Sin verificar en el celular.**

### BUG-007 · En la web, la batería grabada nunca se escuchaba (sonaba la sintetizada)
- Dónde: web y PC, cualquier pieza de batería (`apps/web/vite.config.ts`).
- Cómo se encontró (Claude, 2026-11-19): al agregar los sonidos grabados, la prueba e2e no veía ninguna descarga de `/instrumentos/`.
- Causa: la carpeta pública de Vite es `assets/brand` (el ícono), no `apps/web/public`. Los FLAC de `apps/web/public/bateria` nunca se servían ni se copiaban al build; el pedido devolvía la página y la batería caía, sin aviso, a la sintetizada. En el celular sí sonaba (Gradle los copia aparte). Puede explicar por qué Jacobo sentía que la batería "no suena a batería" en la web.
- Arreglo y prueba: plugin `sonidos()` en `vite.config.ts` que los sirve en desarrollo y los copia al build. Prueba e2e `se bajan los sonidos grabados…` en `instrumentos.spec.ts` (descarga y decodifica cada banco).

### BUG-006 · La tablatura del bajo salía con 6 líneas y las notas en cuerdas equivocadas
- Dónde: web, pestaña Tablatura con una pieza de bajo (`score/ScoreTab.tsx`).
- Cómo reproducir (Jacobo, 2026-11-18): abrir "Bajo: rock" y ver la tablatura: 6 líneas, casi todo 0 en la misma cuerda y notas que cambiaban sin cambiar de cuerda.
- Causa: la hoja le pasaba la afinación de la guitarra también al bajo; la nota más grave del bajo no cabe en una guitarra.
- Arreglo y prueba: el bajo usa su afinación (4 cuerdas); prueba `bajo: tablatura de 4 cuerdas…` en `packages/notation/src/instrumentos.test.ts`. Verificado con captura (`test-results/capturas/tab-bajo.png`).

### BUG-019 · La app se congelaba al exportar un video sin una buena tarjeta gráfica
- **Qué pasaba:** el bucle que dibuja los cuadros nunca soltaba la ventana. En un equipo sin GPU, con la batería en 3D, "Cancelar" no respondía en más de un minuto. Lo mostró el CI, que dibuja sin GPU: la prueba se colgaba y agotaba los 20 minutos.
- **Arreglo:** `packages/export/src/respiro.ts` suelta la ventana cada 100 ms en los dos exportadores (video y partitura) y actualiza el avance. Usa `MessageChannel`, no `setTimeout`: el navegador frena los temporizadores con la ventana tapada.
- **Segunda parte:** al cancelar, un aviso de avance que llegaba tarde volvía a poner la ventana en "Dibujando cuadros" y ahí se quedaba. Los avisos se callan al cancelar (`avisosHastaCancelar`).
- **Para no repetirlo:** `respiro.test.ts`, y las dos pruebas de `exportar.spec.ts` que cancelan un video en 3D.

### BUG-018 · La barra de editar tapaba las notas vecinas en la partitura
- **Qué pasaba:** al tocar una nota salía la barra siempre abajo. En una ventana de 1280 × 720 tapaba medio renglón: el siguiente toque caía en un botón de la barra y podía cambiar la nota anterior sin querer.
- **Arreglo:** la barra se pone en el lado contrario a la nota tocada (`BarraEdicion.ubicar`) y no se mueve mientras se edita esa misma nota.
- **Para no repetirlo:** `tests/e2e/editor-consuelo.spec.ts` toca todas las notas de los cinco primeros compases (solo corre donde está la pieza de Jacobo).

### BUG-017 · Un MIDI con swing o con rasgueo salía corrido un tiempo en la partitura
- **Qué pasaba:** "Oh! Susanna" y el jazz empezaban con un silencio de negra que no existe, y el swing se escribía en corcheas rectas. Al ajustar la cuadrícula del archivo se añadía un pulso suelto al comienzo, y el swing se tomaba por una cuadrícula corrida. Un rasgueo abierto (60 ms) se partía en dos figuras o hacía desconfiar del tempo del archivo.
- **Arreglo:** el corrimiento va hacia el lado más cercano y, si quedan notas antes, se añaden compases enteros (`alignPhase`); el swing no mueve nada; las notas de un rasgueo se escriben juntas (`acorde.ts`).
- **Para no repetirlo:** dos pruebas en `packages/notation/src/instrumentos.test.ts`. **Mirar siempre la hoja dibujada**: las mediciones de compases y figuras daban bien y no lo mostraban.

### BUG-016 · Partituras: la tablatura no coincidía con las notas que caen, y los 6/8 salían llenos de ligaduras
- **Qué pasaba:** al hacer la hoja se volvían a calcular cuerda y traste, así que podía decir otra cosa que el mástil (en la pieza de tapping, 80 de 210 notas). Los unísonos perdían una de las dos cuerdas. En 6/8 el pulso se tomaba como negra y se partían figuras sin necesidad (el bajo de "La casa del sol naciente": 41 ligaduras de más). El celular escribía todo en 4/4 a 120 al importar un MIDI.
- **Arreglo:** la hoja usa la posición de la pieza (`ScoreEvent.posiciones`), los compases compuestos van por negra con puntillo (`esCompuesto`) y el celular guarda el compás y el tempo del MIDI.
- **Para no repetirlo:** `packages/notation/src/instrumentos.test.ts` y `GuiaYCompasTest.kt`.

### BUG-015 · El panel de ajustes era el mismo para todos los instrumentos
- Dónde: web y PC, estudio (`apps/web/src/studio/store.ts`, `SettingsPanel.tsx`, `TutorialPanel.tsx`, `EditBar.tsx`, `practice.ts`).
- Cómo reproducir (Jacobo, 2026-12-25): abrir una pieza de piano y elegir "Guitarra" arriba: el panel seguía mostrando lo del piano. Al revés también: con "Guitarra" elegida, abrir un MIDI de piano dejaba el selector en guitarra.
- Causa: el panel miraba la pieza abierta y el selector miraba otra cosa; cambiar de instrumento no cambiaba de pieza. Además varias opciones se ofrecían donde no hacen nada (manos, dedos y pedal fuera del piano; "Estilo de las notas" en batería; redondeo y brillo interno con los estilos que no los dibujan).
- Arreglo y prueba: cada instrumento tiene su propia mesa (pieza, historial, audio, video y tiempo) y el selector siempre dice de quién es la pieza abierta: `apps/web/src/studio/mesas.test.ts` y `tests/e2e/instrumentos.spec.ts`. Las opciones que no aplican se esconden.

### BUG-014 · El video del piano salía sin sonido con el "piano estudio" (v0.2.0)
- Dónde: `packages/audio/src/piano.ts` (`loaded`) y `packages/export/src/export.ts`. Afecta a la 0.2.0 en cualquier equipo donde suene el piano estudio, que es el sonido puesto de fábrica (la app de PC lo trae). Guitarra, bajo, batería y el celular no lo tienen.
- Cómo reproducir: pieza de piano con el piano estudio → "Exportar video" con "Incluir el sonido de la app". El archivo no trae pista de audio y la app no avisa.
- Causa: `loaded` comparaba la cantidad de muestras; el piano estudio guarda además los 88 ruidos de los apagadores, la cuenta no daba nunca y el exportador creía que no había piano.
- Arreglo y prueba: `loaded` mira que estén todas las notas, por nombre (`packages/audio/src/piano.test.ts`). Y si el piano no carga, el diálogo lo dice en vez de entregar un video mudo. Verificado exportando desde la app: `ffprobe` da pista AAC de 18 s, máximo −1,8 dB.

### BUG-013 · Con muchas notas a la vez el piano se quemaba en blanco y se trababa
- Dónde: web y PC, `packages/render/src/visualizer.ts` y `pool.ts`. El blanco y parte de la lentitud son de los efectos nuevos (no se llegaron a publicar); rearmar la escena en cada cuadro venía de antes.
- Cómo reproducir: Pruebas → "2.000 notas en pantalla".
- Causas: el resplandor sumaba luz sin límite; la caché de caminos del polvo se vaciaba entera y se recalculaban miles por cuadro; y PixiJS rearmaba todas las notas en cada cuadro, porque basta con esconder un objeto o limpiar un `Graphics` (aunque ya esté vacío) para que lo haga.
- Arreglo y prueba: el resplandor se modera según cuánto cuadro cubren las notas; polvo y chispas se reparten entre las notas seguidas; los objetos que sobran se sacan del cuadro y se esconden por tandas; `limpiar()` no toca lo vacío. Pruebas: `pool.test.ts` y `polvo.test.ts`.
- Queda: con 2.000 notas a la vez la Intel HD 4600 no pasa de 22 fps ni sin efectos.
- **Trampa al medir:** desde un script, `import('/src/studio/store.ts')` puede dar una copia distinta de la que usa la página si Vite ya recargó en caliente. Hay que importar la dirección exacta que cargó la página (está en `performance.getEntriesByType('resource')`).

### BUG-012 · Las cuerdas de la guitarra 3D iban al revés
- Dónde: web y PC, `packages/render/src/guitarra3d/geometria.ts` (`cuerdaZ`). Desde el pedido 63.
- Cómo reproducir: con la cámara Baja o Desde arriba y el clavijero arriba, la 1.ª cuerda (aguda) salía a la izquierda, del lado de las clavijas; las tres guitarras son de diestro, donde ahí va la 6.ª. El acorde en el mástil quedaba en espejo respecto al diagrama del panel.
- Causa: la 1.ª cuerda se puso del lado z positivo.
- Arreglo y prueba: `cuerdaZ` con la aguda en z negativo, los recorridos del modelo ordenados igual (`ordenarRecorridos`), y bends, púa, flechas y etiquetas del lado que toca. Pruebas: `geometria.test.ts` y `cuerdas.test.ts`; capturas de los tres modelos y del bajo desde arriba.

### BUG-011 · El sonido recortaba en los ataques de la guitarra
- Dónde: web y PC, `packages/audio/src/maestro.ts` (en vivo y en el video exportado). Desde el pedido 32.
- Cómo reproducir: exportar "La casa del sol naciente" o "Guitarra arpegios" y medir el audio: picos de 1,43 y 1,57 veces el máximo, y un 0,25–0,29 % de las muestras recortadas.
- Causa: el `DynamicsCompressorNode` que hace de limitador reacciona en 1 ms y además sube el nivel por su cuenta; los ataques rápidos pasaban antes de que bajara.
- Arreglo y prueba: un último paso que redondea los picos (hasta 0,8 no toca nada; nunca pasa de 0,96). Medido con los sonidos grabados en el trozo de rasgueos: guitarra 0,956, bajo 0,816 y batería 0,956, con 0 % recortado. Prueba: `maestro.test.ts`.

### BUG-010 · La vista 3D crecía sola y se metía bajo el panel de ajustes
- Dónde: web, `apps/web/src/pages/Estudio.module.css` (`.centro`, `.lista`).
- Cómo reproducir: abrir una pieza con "Guitarra en 3D": el ancho del lienzo pasaba de 896 a 940 y a 1068 px. Con un nombre de pieza largo, el panel izquierdo salía cortado.
- Causa: una columna de cuadrícula sin medida mínima (`1fr`) crece con su contenido; el lienzo se ajustaba a la columna y la columna al lienzo.
- Arreglo y prueba: `grid-template-columns: minmax(0, 1fr)`. Medido después: se queda en 896 px.

### BUG-009 · Los sonidos de guitarra, bajo y batería no bajaban al abrir el estudio
- Dónde: web, `apps/web/src/studio/audio.ts` (`preloadSiHaceFalta`).
- Cómo reproducir: abrir `/estudio?instrumento=guitarra` sin haber tocado nada: no se pedía ningún archivo de `/instrumentos/` hasta el primer Reproducir, que empezaba a sonar con la guitarra sintetizada.
- Causa: desde e64432c (2026-12-20, "el piano solo se baja si se usa") al abrir con otro instrumento ya no se preparaba el motor de audio, que es el que pide esos sonidos. La 0.2.0 publicada (d07a2f5) es anterior y no lo tiene.
- Arreglo y prueba: si no hace falta el piano, se prepara el motor igual. Lo detectó `se bajan los sonidos grabados del instrumento elegido` en `tests/e2e/instrumentos.spec.ts`.
