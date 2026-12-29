# BITÁCORA

Una entrada por sesión, la más reciente arriba.

## Plantilla
```
### AAAA-MM-DD · Fase N · <tema>
- Hecho:
- Pruebas: (comandos y resultado)
- Probado por Jacobo: (qué, con qué equipo, resultado) / no aplica
- Pendiente para la próxima:
- Pedidos del usuario no atendidos: (ninguno / cuáles y por qué)
```

---

### 2026-12-29 · La nube no se duerme, CI y versión 0.3.0 (sin verificar por Jacobo)
- Pedidos: "haz una función que despierte la base de datos para que no se duerma"; "agrégale actualizador automático que busque los releases"; terminar lo pendiente y compilar.
- **Nube:** consultas automáticas cada 6 horas desde GitHub (ADR-020). Al probarlo, el proyecto `vqqivmrelxwuiajsjnrm` no contestaba: su dirección ni siquiera existe en el DNS, señal de que está pausado. Jacobo lo tiene que reanudar. La dirección `iechxbzrsedxxdjniduf` que pasó ese día está despierta, pero es de otro proyecto: no tiene la tabla `piezas`, y no se conectó.
- **Actualizador:** ya existía en PC (al abrir y en el menú) y en el celular (al abrir y en Ajustes); los dos miran el último release de GitHub. Corregido en el celular: si GitHub respondía con un error, decía "Ya tienes la última versión".
- **Celular:** guía, golpes de batería con silueta y compás, tempo y afinación del MIDI. Todas las pruebas de Kotlin en verde.
- **Partitura (BUG-018):** la barra de editar tapaba las notas vecinas; ahora se pone en el lado contrario a la nota tocada (web, PC y celular).
- **Exportar (BUG-019):** sin una buena tarjeta gráfica, la app se congelaba al dibujar el video y no dejaba cancelar. Medido sin GPU con la batería en 3D: antes, más de 75 s sin responder; ahora cancela un segundo después del clic.
- **Compilada la 0.3.0** (sin instalar ni probar todavía en un equipo): `apps/desktop/release/Impromptu-0.3.0-instalador.exe` (338 MB) y `apps/mobile/release/Impromptu-0.3.0.apk` (116 MB, misma firma que la 0.2.0 y `versionCode` 3). Falta publicar el release `v0.3.0` en GitHub: hasta entonces el actualizador no la ofrece.
- Pruebas: Kotlin completo en verde; en el navegador (escritorio), partituras, guía, selección, piano, exportar, guitarra, bajo, batería, ukelele, grabar y convertir audio. No se corrió `separar.spec.ts` (usa un puerto ajeno y descargas).
- **CI:** además, una prueba dependía de "Consuelo", que no está en el repositorio, y el video 3D sin GPU agotaba los 20 minutos (ahora 35). Estaba en rojo desde el 2026-12-25 por el formato de un archivo y por una prueba que encontraba dos botones "arpegios" (guitarra y ukelele).

### 2026-12-28 · Panel por instrumento, golpes de batería, guía dentro de la app y repaso de partituras (sin verificar por Jacobo)
- Pedidos: "es el mismo panel para todos los instrumentos"; "las notas de la batería brillan mucho y se ven muy genéricas"; "en las apps puedes hacer un tutorial guiado"; "échale una revisada a las partituras de todo".
- **Panel (BUG-015):** cada instrumento tiene su propia mesa (pieza, historial, audio y tiempo) y el panel muestra solo lo suyo. En batería ya no salen los estilos de nota del piano.
- **Golpes de batería (web, PC y celular):** cada golpe tiene la silueta de su pieza (tambor, platillo, hi-hat abierto o cerrado, bombo, pedal) con cuerpo mate, y solo se enciende al llegar. En 3D, lo mismo con fichas.
- **Guía dentro de la app:** en web y PC, 12 pasos que señalan el botón real y dejan usarlo; se abre desde la bienvenida o la brújula y puede cargar una pieza de ejemplo. En el celular se abre sola la primera vez, en el inicio y en la pieza, se puede saltar y se repite desde Ajustes.
- **Partituras (BUG-016):** la tablatura dice lo mismo que las notas que caen; unísonos en las dos cuerdas; 6/8, 9/8 y 12/8 bien agrupados; hammer, pull y slide con principio y fin; batería con cabezas distintas por golpe y su sonido al reproducir el MusicXML. El celular respeta el compás, el tempo y la afinación de la pieza.
- **Partituras, mirando la hoja dibujada (BUG-017):** corcheas y semicorcheas unidas con su barra (también en el MusicXML), plicas de batería hacia arriba, y swing y rasgueos en su sitio. En la pantalla: los botones del panel ya no se aplastan, desapareció el cuadrito oscuro que flotaba sobre la hoja y la línea ámbar cubre todo el pentagrama.
- **Guía:** Esc no la cerraba al abrirla desde la brújula (el foco no entraba a la tarjeta). Corregido.
- Medido en 24 piezas: ninguna tablatura distinta del mástil (antes 80, 22, 12 y 4 en cuatro de ellas), ningún compás con duración equivocada.
- Límites conocidos: una sola voz por pentagrama (una nota larga bajo una melodía se corta), la batería también en una voz, y el MIDI cuantizado sale con un solo tempo.

### 2026-12-25 · El video del piano salía sin sonido (sin verificar por Jacobo)
- **Error serio, ya publicado en la 0.2.0** (BUG-014): con el piano estudio, el que viene puesto, el video de una pieza de piano salía mudo y sin aviso. Se encontró al exportar los videos de revisión.
- Hecho: la app ya reconoce que el piano estudio cargó, y si el piano de verdad no carga, lo dice en vez de entregar un video sin sonido.
- Videos de 14 s exportados desde la app y revisados por cuadros y por sonido, en `D:\Impromptu-videos\pruebas`: `bajo.mp4`, `ukelele.mp4` y `piano.mp4` (el comienzo de "Consuelo", con las manos).
- Pruebas: 4 nuevas del piano. Kotlin en verde con los cambios de slides y tapping de la entrada anterior (8 min 43 s).

### 2026-12-25 · Más canciones de prueba, y los slides y tapping que no eran (sin verificar por Jacobo)
- Pedido: "prueba con más canciones".
- Hecho: cinco piezas nuevas en la biblioteca de prueba, todas de dominio público o propias: "En la gruta del rey de la montaña" (Grieg, 1875) para guitarra, bajo y batería con doble bombo; "Greensleeves" a dedos; y un blues con bajo caminante.
- **Error encontrado y corregido (web, PC y celular):** un riff pulsado se marcaba como slide si saltaba tres trastes, y como tapping si saltaba cinco, aunque todas las notas sonaran igual de fuertes. En la gruta, la mano derecha entraba a hacer tapping sin motivo. Ahora:
  - Un slide sin deslizamiento medido solo se marca si la segunda nota suena más suave (no se volvió a pulsar).
  - Un salto de 5 o 6 trastes solo es tapping si enseguida se suelta hacia donde estaba la izquierda. De 7 en adelante, como antes.
- Medido en las piezas nuevas: ukelele, 15 cuadros de 2859 con un dedo abierto más de 24°; bajo de la gruta, 36 de 2618; en la guitarra de la gruta ya no hay dedos cruzados.
- Lo que queda: en la guitarra de la gruta, el índice se estira hasta 51° durante una décima de segundo al saltar del traste 2 al 7. A esa velocidad una mano de verdad también se estira.
- Pruebas: 364 unitarias en verde. Los cambios de Kotlin se prueban en la siguiente entrada.

### 2026-12-25 · Ukelele: instrumento nuevo, en la vista plana y en 3D (sin verificar por Jacobo)
- Pedido: "investiga el mejor modelo para otros instrumentos, no sé, quizá ukelele… y si encuentras le das de la misma forma que los otros".
- Investigación: hay un ukelele CC0 en Poly Haven, pero con sus cuerdas y trastes habría que medirlo y prepararlo. Se hizo uno propio, como el bajo.
- Hecho (web y PC):
  - **Modelo propio** (`scripts/guitarras3d/ukelele.py`): ukelele de concierto con cuerpo de koa, boca, roseta, filete, puente de amarre, 18 trastes y dos clavijas por lado. Pesa 1 MB. La madera se puede teñir.
  - **Escala de verdad:** mide 38,1 cm de cejuela a puente, así que la mano se ve grande, como es.
  - **Mano derecha que rasguea** (`rasguea3d.ts`): el índice cruza las cuatro cuerdas en la dirección de cada golpe y toca cada una cuando suena. En las notas sueltas alterna abajo y arriba.
  - **Lo demás:** acordes con su diagrama, tablatura de cuatro líneas, partitura en clave de sol, cinco afinaciones (Sol Do Mi La, sol grave, medio tono abajo, en Re y barítono), MIDI de ida y vuelta, y separar o pasar un audio a notas.
  - Dos piezas nuevas: "Oh! Susanna" (Foster, 1848) y unos arpegios propios.
- **Provisional:** suena con la guitarra de nailon (P28).
- Errores encontrados por las pruebas y corregidos: antes del primer rasgueo la mano bajaba de golpe, y al terminar la pieza se iba volando.
- Pruebas: tipos, lint y unitarias en verde (13 nuevas) y 22 de 22 en el navegador (`fase11` e `instrumentos`), con una nueva del ukelele. Capturas miradas: cuerpo, mano que rasguea de cerca y de lado, y ocho acordes.
- No se hizo: el ukelele en el celular; dedos distintos para punteo (hoy todo lo pulsa el índice).

### 2026-12-25 · Bajo en 3D de verdad: modelo propio y dos manos (sin verificar por Jacobo)
- Pedido: "¿el bajo está igual de pulidito que la guitarra?" (pendiente 0l).
- Hecho (web y PC):
  - **Modelo propio**, hecho por código en Blender (`scripts/guitarras3d/bajo.py`): cuatro clavijas de trébol, pastilla partida y otra de puente, puente de cuatro silletas, 22 trastes y marcas. Pesa 1,4 MB y sale solo con las piezas de bajo.
  - **Escala de verdad:** un bajo mide 86,4 cm de cejuela a puente. La mano se calcula en metros reales y se achica con él, así que los trastes se ven más anchos que los dedos. En los primeros cinco usa índice, medio y meñique.
  - **Mano derecha:** el pulgar descansa y el índice y el medio se turnan. Al pasar a la cuerda grave de al lado repite dedo. Los ligados no se pulsan.
  - Se pinta como la guitarra, con sus colores aparte ("Pintar el bajo").
- **Error encontrado y corregido, también en la guitarra y en el celular:** una nota pisada seguida de la cuerda al aire se marcaba como slide, y la mano se iba arrastrada hasta la cejuela.
- Pruebas: lint, tipos y unitarias en verde (cuatro nuevas de las manos y una del slide); en el navegador, prueba nueva del bajo en 3D. Capturas miradas: cuerpo entero, puente, la derecha en las cuatro cuerdas y la izquierda cuadro a cuadro.
- No se hizo: tocar con púa, slap, ni bajos de cinco cuerdas.

### 2026-12-25 · Celular: se actualiza solo, como la app de PC, y todas las afinaciones (sin verificar por Jacobo)
- Pedido: "revisa la versión de celular, haz que se actualice automáticamente igual al de PC y así, y compila".
- Hecho:
  - **Actualizador:** al abrir, si GitHub tiene un APK más nuevo, el inicio ofrece "Actualizar ahora". La app lo baja con su porcentaje, comprueba que sea el publicado (SHA-256) y abre el instalador. Antes solo mandaba al navegador. En Ajustes hay "Buscar actualizaciones".
  - **Afinaciones:** las mismas ocho de guitarra y cuatro de bajo de la web, cada instrumento con la suya. Al cambiar de afinación, el traste guardado se corrige. Un MIDI importado ya usa la afinación elegida.
  - El cencerro (nota 56) no se dibujaba en la batería: ahora cae en el carril del ride.
- Lo que Android no permite: instalar sin preguntar. La primera vez pide permiso para instalar apps desde Impromptu y siempre pide confirmar.
- Pruebas: la app compila y las pruebas de Kotlin pasan, con cuatro nuevas (suma y avance de la descarga, afinaciones y cambio de afinación).
- No se hizo: probar una actualización real en un celular. Hace falta publicar en GitHub una versión mayor que la instalada, y que la instalada ya traiga este actualizador.

### 2026-12-25 · La mano estaba volteada: corregida, y ahora también hay manos en el piano (sin verificar por Jacobo)
- Pedido: "que las muñecas, falanges y así estén bien, que todo se vea natural… incluso toma fotos frame a frame", y "alcanzar un nivel así de pulidito para las manos del piano".
- **La causa de que se viera forzada:** el modelo se medía con el puño cerrado y la palma salía del lado contrario. Desde que existe la mano, el dorso iba hacia el mástil y la piel quedaba torcida en la base de cada dedo. Corregido en `mano/modelo.ts`, con una prueba que lo vigila.
- Hecho en la guitarra, medido cuadro a cuadro en cinco piezas (antes → después):
  - Un acorde con su bajo es una sola postura: giro de muñeca de 964 a 97 °/s en "La casa del sol naciente".
  - La mano se centra en los dedos que pisan: cuadros con un dedo abierto más de 24°, de 4029 a 662.
  - Dos dedos en el mismo traste se escalonan: cuadros con yemas encimadas, de 1071 a 3.
  - Tapping: la mano no se mece con cada nota y los nudillos de la derecha ya no se doblan tanto hacia atrás.
- **Manos del piano** (nuevo, Ajustes → Teclado → "Manos que tocan", apagado de fábrica): dos manos de cristal tocan con la digitación de la pieza; si no la tiene, se calcula. Se abren en las octavas, se meten en las negras, viajan antes de los saltos y la muñeca respira. Salen también en la vista previa y en el video. Con ellas el teclado sube solo para que quepan.
- La digitación sugerida ahora pone 1 y 5 en las octavas sobre blancas (a veces ponía 1 y 4).
- Exportar en 3D: la vista previa seguía dibujando mientras se hacía el video y le quitaba fuerza. Ahora se queda quieta. Además, la vista previa de la guitarra no recibía la afinación ni los colores: corregido.
- Pruebas: lint, tipos y unitarias en verde; en el navegador pasan las manos del piano, la guitarra y la batería en 3D y su video. Capturas miradas: escala, acordes con negras, bajo saltado y tapping.
- No se hizo: las manos no van en vivo (no se sabe qué nota viene) ni sobre el video de la cámara. En extensiones de más de una octava la mano hace trampa tocando la orilla de la tecla. No se probó con una pieza larga de verdad ni se midió en un equipo sin tarjeta gráfica.

### 2026-12-25 · Batería grande y editable, afinación de verdad, guitarra a colores y mano natural (sin verificar por Jacobo)
- Pedido: mano natural y por técnica, tapping con la otra mano, "una batería con más platillos, con doble bombo, como las de jazz", que batería y guitarra se puedan editar, y "la afinación creo que no está sirviendo".
- Hecho (web y PC):
  - **Mano de la guitarra 3D:** la mano se mueve entera y los dedos esperan donde está ella; bend con varios dedos, slide arrastrado, hammer que cae y pull que tira; la derecha entra al mástil para el tapping. Pieza propia nueva: "guitarra tapping".
  - **Batería 3D:** cuatro kits (Rock, Jazz, Metal, Fusión), uno o dos bombos o doble pedal que alterna los pies, y piezas nuevas: tres toms más, segundo crash, splash, china, segundo ride y cencerro. La campana del ride (nota 53) se golpea en la campana. Cada pieza se quita, se pone, se mueve, se inclina y se agranda; color propio, platillos bronce, negros o plateados, nombre en el bombo y "Mis baterías". La cámara se aleja hasta que cabe el kit.
  - Piezas propias nuevas para probarla: jazz, metal y fusión en 7/8.
  - **Afinación:** solo la usaba la partitura. Ahora cambia también la vista 3D, la plana, el panel y el video, y vale para el bajo. Ocho afinaciones de guitarra y cuatro de bajo; las cuerdas llevan su letra en la tablatura. La pieza suena igual: cambia el traste.
  - **Guitarra a colores:** cuerpo, golpeador, mástil, diapasón, herrajes y mano, con "Mis guitarras".
  - En vivo con la vista 3D elegida la pantalla quedaba negra: ahora se ve la vista plana. Sin pieza abierta se ve el instrumento 3D quieto.
- Error propio: el push `cf7e4e5` llevaba dos pruebas de `core` con un error de tipos, así que el CI de ese push debió fallar (no se miró). Corregido aquí.
- Pruebas: lint, tipos y 335 unitarias en verde; `instrumentos` 9 de 9 en el navegador. Capturas miradas: los cuatro kits en las tres cámaras, las tres piezas nuevas, cuatro afinaciones y las tres guitarras en tres combinaciones de color.
- No se hizo: el celular no tiene vistas 3D ni estas afinaciones. No se midieron los fps de la batería grande.

### 2026-12-23 · Piano: luz de verdad, polvo en hilos y editor de efectos (sin verificar por Jacobo)
- Pedido: "revisa los efectos de las teclas de piano, yo pienso en SeeMusic, los efectos y el editor de efectos que tiene".
- Hecho (web y PC; el celular todavía no lo tiene):
  - **Resplandor** (`packages/render/src/resplandor.ts`): las notas y la luz de las teclas alumbran el aire. Se dibuja a un cuarto de tamaño y se difumina, por eso cuesta poco.
  - **Polvo de luz** (`polvo.ts`): hilos de puntos que suben de la tecla y se enredan, en vez del humo en nube. Sale solo del tiempo, igual en vivo y en el video.
  - **Teclado:** la luz se abre en abanico sobre las teclas vecinas, el resto queda en penumbra y la línea de golpe son dos hilos que se cruzan.
  - **Editor** (Ajustes → Estilos y Efectos): ocho estilos de un toque (Ámbar, Neón rosa, Esmeralda, Aurora, Oro, Diamante, Chispa azul, Limpio), barras de resplandor, penumbra, línea de luz, altura y remolino del polvo, y estilos propios que se guardan en el equipo y se borran.
  - Tema de fondo "Medianoche", que DESIGN ya nombraba.
  - Guitarra, bajo y batería planos también usan el polvo nuevo; el resplandor y la penumbra son solo del piano.
- Encontrado al revisar: con la prueba de 2.000 notas la pantalla se quemaba en blanco e iba a 7 fps. Ver BUG-013.
- Fps medidos en el equipo de Jacobo (i5-4300M, Intel HD 4600, ventana 1920×1000): pieza normal, 60 sin efectos y entre 49 y 59 con todo encendido, según la medición. Con 2.000 notas a la vez, 22 con notas planas y sin efectos, y entre 9 y 12 con todo: **no llega a la meta de 60 fps**; ahí limita la tarjeta gráfica.
- Pruebas: lint, tipos y 317 unitarias en verde. En el navegador, escritorio con tarjeta gráfica: `efectos-piano` 1 de 1, `exportar` 5 de 5, `instrumentos` 7 de 7 y `fase11` 10 de 10. `fase11` "números de traste" fallaba con el equipo cargado porque la pieza (8 s) se acababa antes de pausar; ahora va a media velocidad. Capturas miradas: piano horizontal y vertical, guitarra y batería planas, y el panel de estilos.
- No se hizo: llevar estos efectos al celular.

### 2026-12-23 · Batería en 3D (sin verificar por Jacobo)
- Pedido: "sigue mirando la batería, quizá se pueda ver mejor".
- Hecho (web y PC; el celular no tiene vista 3D):
  - Vista nueva en Ajustes → Batería → Vista → **En 3D**, junto a Carriles y Batería real, que siguen igual. Código en `packages/render/src/bateria3d`:
    - `kit.ts`: dónde va cada pieza, con medidas reales y para diestro.
    - `cuerpo.ts`: tambores, platillos, soportes, pedales y tarima, hechos con código. No hay modelos descargados ni licencias que cuidar.
    - `golpes3d.ts`: el movimiento, que sale solo del tiempo de la pieza (igual en vivo y en el video).
    - `escena.ts`: luces, golpes que caen, chispas y cámaras.
  - Los golpes caen sobre su pieza con su color: ficha llena, aro para el hi-hat abierto y barra para los pedales. Las dos baquetas tocan con la mano que ya decidía `baquetas.ts` (cinta ámbar la derecha, cian la izquierda). Los platillos se mecen, el hi-hat abre, la maza pega y el filo de la tarima late con el bombo.
  - Ajustes: color de los tambores (roja, negra, azul, ámbar), cámara (del baterista, del público, desde arriba), intro de cámara y baquetas.
  - El video exportado y su vista previa salen igual que la pantalla. En vertical los golpes caen desde más alto.
- Pruebas: 11 unitarias nuevas y 2 de navegador (`fase11.spec.ts` y `exportar.spec.ts`), que pasan con tarjeta gráfica. Capturas en `test-results/capturas/bateria3d-*.png`.
- Videos de "La casa del sol naciente" con mano y sin mano exportados de nuevo (1080p, 100,8 s) en `D:\Impromptu-videos\guitarra 3D`. Revisados por cuadros y por volumen; falta que Jacobo los vea.
- No se hizo: exportar una canción completa de batería en 3D ni medir los fps en pantalla de esta vista.

### 2026-12-23 · Guitarra 3D: panel de acorde y tablatura, cámara que espera, intro antes de tocar
- Pedidos de Jacobo al ver el video de la canción: "se satura muchísimo la pantalla, la nota 1 tapa la 2, también las técnicas tapan"; "a la derecha o a la izquierda, que aparezca la forma del acorde y cuál es, y en el rasgueo la tablatura moviéndose al mismo tiempo; si el video es vertical, abajo en un cuadrito"; "del 17 al 3 debería esperar a que se toque la última nota y después bajar durísimo"; "la guitarra debería aparecer primero y luego comenzar a tocar"; "el audio está perfecto, bájale un tris".
- **Panel** (`guitarra3d/panel.ts`): nombre del acorde (cifrado y en español), su diagrama con cejilla, y debajo la tablatura que corre con las flechas del rasgueo, las técnicas y los compases. En un solo dice la nota o la técnica que suena. A la derecha con la cámara Baja; abajo en vertical, De frente y Desde arriba; en el bajo, solo tablatura. Sale igual en el video. Se apaga en Ajustes → Guitarra → "Acorde y tablatura al lado". Cuesta unos 0,5 ms por cuadro.
- **Acordes** (`core/acordes.ts`): los saca de las notas, rasgueadas o arpegiadas, y corta al cambiar la forma de la mano o el compás.
- **Mástil limpio:** fichas del ancho entre dos cuerdas con el número encima, solo la próxima nota de cada cuerda lleva número, anillos más chicos, y los nombres de las técnicas van en el panel (sin panel, al lado del mástil y de a uno).
- **Cámara por zonas** (`guitarra3d/zonas.ts`): quieta donde se toca; cuando la mano cambia de lugar, espera a que suene la última nota y salta en 0,3 a 0,5 s.
- **Intro antes de tocar:** el reloj del estudio y el video arrancan hasta 4,6 s antes de la primera nota (`Transport.entrada`, `Guitarra3D.entrada`); el audio del video lleva ese silencio delante.
- **Volumen** general de 2 a 1,7 (−1,4 dB) en web, PC y celular.
- **Mano izquierda con cada dedo en su traste** (Jacobo: "sigue con la mano, que quede bien definida"). `guitarra3d/dedos3d.ts` planea la digitación de toda la pieza (posición con el menor movimiento, un dedo por traste, acordes armados completos, cejilla, slide con el mismo dedo) y `guitarra3d/mano3d.ts` dobla las tres falanges de cada dedo hasta la cuerda, con el pulgar detrás del mástil. Aspecto de cristal con el contorno encendido. Sale solo del tiempo, igual en vivo y en el video. Medido en "La casa del sol naciente": de 168 pisadas, 166 a menos de 3 mm de su sitio y la peor a 4 mm; unos 0,1 ms por cuadro. No representa los taps (son de la otra mano). Sigue apagada por defecto. Pruebas: `dedos3d.test.ts` y `mano3d.test.ts`.
- **Pruebas:** lint y tipos sin errores, 279 unitarias, 43 de Kotlin. De las 14 de Playwright de guitarra, instrumentos y exportar (escritorio, con `--use-angle=d3d11`), 11 pasaron en la tanda completa y 3 se quedaron sin tiempo con el equipo cargado (tres cámaras, abrir con guitarra o batería, menú en 3D); repetidas solas pasaron sin cambios. El resto de Playwright no se repitió con este cambio.
- **Fluidez** (Intel HD 4600, 1440 × 900, tocando): 52 a 55 cuadros por segundo con el panel y 60 sin él. Con otros programas usando el procesador baja a unos 10.
- **Video completo sin mano** (1080p, 30 fps, 100,8 s): exportado en 416 s con la Intel HD 4600; el primer sonido entra a los 4,62 s. Audio: −8,9 dB de media (antes −8,3). Quedan 830 muestras sobre el máximo (0,017 %; antes 0,113 %), en toques de 1 a 26 muestras. La mezcla sale limitada a 0,96; al comprimir a AAC ese mismo sonido ya limitado reaparecen picos de 1,17 a 1,39. No se cambió nada por esto.
- **Notas que se quitan antes** (Jacobo, al ver el video sin mano: "deben desaparecer un poco más rápido, pero en las técnicas sí que permanezca; cuando es rápido, 0 1 0, se sobrepone y no se ve bien el último 0"). `guitarra3d/presencia.ts`: la ficha de una nota suelta dura 0,16 s y se encoge en 0,12 s (antes, lo que durara la nota más 0,3 s, opaca), aunque la cuerda siga encendida; los acordes rasgueados y las técnicas se quedan mientras suenan; una cuerda nunca muestra dos fichas sonando; y las notas a menos de 0,4 s llevan número aunque otra de su cuerda llegue antes. Pruebas: 283 unitarias y 4 de Playwright en 3D con GPU.
- **Cuerdas en su lugar (BUG-012):** la guitarra 3D estaba encordada como de zurdo; ahora el acorde en el mástil coincide con el diagrama y con las capturas de Whammy. Los videos exportados antes de esto salen con las cuerdas al revés.
- Probado por Jacobo: vio el video sin mano y pidió lo de las notas; falta que vea el nuevo (0g).

### 2026-12-22 (noche) · Una canción completa con rasgueos, rasgueos legibles en 3D y versión 0.3.0
- Pedido de Jacobo: "busca una canción para meterle en guitarra, completa, que rasguee y tal, a ver cómo se ve; mejóralo si es necesario, revisa bajo y batería igual, y si todo está bien, compila PC y celular, haz el push y que quede todo listo".
- **"La casa del sol naciente"** (tradicional; arreglo propio en `scripts/demos-midi.mjs`): 92 s a 6/8, con arpegio, rasgueo, solo y rasgueo final. Hay versión de guitarra (729 notas), bajo (169) y batería (465); salen solas en la lista de piezas del estudio.
- **Rasgueos en 3D** (`guitarra3d/rasgueos3d.ts`): con seis notas por golpe y ocho golpes a la vez no se leía ningún acorde. Ahora la forma se ve grande y con números una sola vez, sobre el mástil; los golpes que la repiten caen pequeños, y si cambia el acorde, el nuevo se anuncia entero. Al lado del mástil baja una **flecha por golpe** (ámbar abajo, menta arriba), también en el video. El interruptor "Flechas de rasgueo" vale ya para las dos vistas.
- **Arreglos que salieron al revisar:**
  - La vista 3D crecía sola en el estudio y se metía bajo los ajustes, y un nombre de pieza largo cortaba el panel izquierdo (BUG-010).
  - Las octavas del bajo salían marcadas como "tap". Ahora un salto de 5 trastes o más solo es tap si no suena más fuerte que la nota anterior (web y celular).
  - El metal de las clavijas va más mate: con la cámara cerca, una de la Azul seguía deslumbrando.
  - El sonido recortaba en los ataques de la guitarra, también en el video (BUG-011): ya no.
- Bajo y batería (kit y carriles) revisados con la misma canción: bien, sin más cambios.
- Pruebas: lint, typecheck (13/13), 255 unitarias y 43 de Kotlin en verde. Navegador: 57 bien y 35 que no aplican, en varias tandas. En la primera (de noche, con otro proyecto corriendo a la vez) fallaron 9 por tiempo. Repetidas con la tarjeta gráfica: 6 pasaron sin cambios y 3 después de corregir las propias pruebas (`fase11`, `seleccion`): esperas más largas, y no quedarse esperando "Pausar" si la pieza ya se acabó.
- Probado por Jacobo: pendiente (0f).

### 2026-12-22 · Menú de ajustes por secciones y notas al aire de la guitarra 3D
- Pedidos de Jacobo: "las notas están cayendo en un lugar donde no hay trastes", "la 1 también cae mal" y "el menú donde uno coloca las cosas está desorganizado o poco intuitivo".
- **Notas al aire y traste 1.** Medidos los alambres de los modelos: el primero está a 34,4 mm de la cejuela en la Negra y a 36,4 en la Roja (el cálculo da 36,4), así que el 1 sí caía en su casilla. Faltaba la **cejuela** en esas dos guitarras: sin ella no se ve dónde empieza el diapasón y el 1 parecía caer en el clavijero. Ya la tienen, y las cuerdas al aire (0) caen justo encima, como un **aro**; antes caían 12 mm dentro del clavijero, como una ficha igual a las demás.
- **Menú por secciones** (`SettingsPanel.tsx`, `SeccionAjustes.tsx`, `SonidoPiano.tsx`): cada sección se abre y se cierra, dice en su cabecera lo que está elegido y recuerda cómo se dejó. Orden: el instrumento, Notas, Pantalla y tema, Efectos al tocar, Manos y dedos, Pedales a la vista, Guías y pulso, Sonido del piano.
- Qué se arregló de fondo:
  - El sonido del piano estaba dentro de "Pedales", y "Teclado" salía dos veces. Todas las opciones llevan ya su nombre a la vista.
  - **Solo aparece lo que hace algo:** con la guitarra en 3D se esconden plantilla, tema, estilo de notas, efectos, guías, velocidad, perspectiva y flechas (esa vista no los usa); en la batería real, las chispas y el humo.
  - "Que suene el pulso" está siempre a la mano: antes desaparecía al apagar el pulso y el sonido seguía encendido.
- **Arreglado de paso (BUG-009):** los sonidos grabados de guitarra, bajo y batería no bajaban al abrir el estudio, solo al darle a Reproducir. Lo rompió el cambio del 2026-12-20.
- **Exportar sin bajar el piano:** un video de guitarra, bajo o batería esperaba a que bajara el piano entero (unos 45 s la primera vez) aunque no lo usara. Y el interruptor, que ahora se llama "Incluir el sonido de la app", también vale para esos instrumentos: antes solo callaba el piano.
- **Equipos sin tarjeta gráfica:** la vista 3D nunca soltaba el suavizado si cada cuadro tardaba más de 120 ms, justo donde más falta hacía. Ahora lo suelta al tercer cuadro (`ritmo.ts`).
- **Cámara más cerca** ("el video salió bien pero está muy lejos"): la cámara baja conserva el ángulo de Whammy y queda a la mitad de distancia (60 % en vertical), con la zona donde se toca hacia el centro y lugar encima para ver caer las notas. Las fichas ya no se tapan entre sí. Con notas en los primeros trastes el cuerpo de neón solo se ve en la intro.
- **Metal menos pulido** en los modelos: de cerca, una clavija de la Azul deslumbraba entera.
- Nota: en 3D no se ve lo que se toca **en vivo**, solo las piezas abiertas (ver PENDIENTES).
- Pruebas: lint, typecheck (13/13) y unitarias en verde (render 60, web 15, export 5). En el navegador, escritorio: `instrumentos` 7 de 7; `fase11` batería, calidad y sonido del piano, piano al cambiar de instrumento, estilos de nota y las tres cámaras 3D; `exportar` con la guitarra en 3D (vista previa y avance). No se repitieron las demás de `exportar` ni las de celular. Con la GPU del equipo: "Guitarra arpegios" exportada en 3D, 1920×1080 a 30 fps, 38,5 s con audio, en 214 s (con la cámara anterior).
- Probado por Jacobo: pendiente (0c y 0d).

### 2026-12-22 · Guitarra 3D: repaso de realismo con skills, y el video en 3D comprobado
- Pedido de Jacobo: "sigue" y "mejorar con las skills que instalé, para revisarlo". Usadas: `3d-realism-with-dream-loop` (fotos con cámaras fijas, antes y después), `3d-metal-material` y `optimize-threejs-games`. La revisión la hizo Claude solo, sin jueces aparte.
- **Video exportado en 3D: funciona.** "Guitarra arpegios" (38 s) sale en 1920×1080 a 30 fps con audio e intro, en unos 2 minutos en el equipo de Jacobo (75 s de dibujo). La prueba que había fallado se quedaba sin tiempo porque el navegador de pruebas dibuja sin tarjeta gráfica; ni una pieza de 2 s sale ahí en 4 minutos. Ahora la prueba comprueba la vista previa y que el video avanza, y el archivo completo se comprueba con GPU.
- **Cuerdas**: las tres guitarras las traían cruzadas sobre el diapasón (hasta 6 mm), así que la nota caía en su traste pero no encima de la cuerda, y las de la Negra medían 3 mm de grueso. Se quitan del modelo (`scripts/guitarras3d/cuerdas.py`) y las dibuja la app (`cuerdas.ts`): con su calibre, justo donde caen las notas, de la clavija al puente. En el bajo salen cuatro.
- **Metal** (`estudio.ts`): se refleja una sala oscura con paneles de luz de borde definido, en vez de una sala clara y pareja. La Negra ya no necesita el ajuste contra el deslumbre.
- **Madera** con veta hecha por código (`madera.ts`) en la Roja y la Sencilla, que eran de color plano.
- **Puntos del diapasón** en la Negra y la Roja, y el poste de clavija que le faltaba a la Negra (segunda cuerda).
- **La cuerda que suena conserva su color**: antes se quemaba en blanco sobre el arce.
- **Neón** también en los cuernos del cuerpo: con la cámara baja es lo que se ve de la guitarra negra.
- **Bordes sin dientes** (`pasoEscena.ts`): el paso del brillo quitaba el suavizado. Cuesta ~9 ms por cuadro a 720p en la Intel HD 4600 (de ~17 a ~26), así que en el estudio (`ritmo.ts`) se suelta mientras suena si el equipo no va fluido, y vuelve en pausa. El video siempre va suavizado.
- Pruebas: las de la entrada de arriba (se subió todo junto).
- Probado por Jacobo: todavía no.
- Falta: los dedos de la mano uno por uno; medir la fluidez en el estudio con la pantalla real de Jacobo.

### 2026-12-20 (noche) · La guitarra flota en el espacio y la cámara llega con una intro, como Whammy
- Pedido de Jacobo: "está como en un espacio y la guitarra flotando, y entra como en un video de introducción, se acerca a la guitarra y comienza a tocar".
- Hecho:
  - **Espacio** alrededor de la guitarra: 1800 estrellas fijas con semilla (siempre iguales), sin niebla, y tres nubes de color muy tenues (magenta, cian y violeta).
  - **Luces de borde** cian y magenta por detrás, para que la guitarra se recorte contra el fondo (la Negra se perdía).
  - **Intro de cámara** (3,2 s al empezar la pieza): la cámara parte de un plano general de la guitarra flotando y llega en arco hasta la cámara elegida. Depende solo del tiempo de la pieza, así sale igual en el video exportado. Ajuste "Intro de cámara" en Guitarra (encendido de entrada; `show.intro3d`).
- Verificado: cuadros a 0; 0,8; 1,6; 2,4 y 3,3 s con la Negra y la Roja (`D:/.cache/claude-tmp/camara/intro*.png`). Lint, typecheck y pruebas en verde.
- **Mano translúcida** (interruptor "Mano translúcida" en Ajustes → Guitarra 3D, apagado por defecto): la mano "Rigged hand" (CC BY-SA) en pose de garra, como un fantasma cian. Se baja solo si se pide; sigue el traste más bajo que se pisa (el índice en ese traste), se desliza suave entre posiciones y baja un poco en cada golpe. En la cámara baja va con opacidad 0,4; de frente y desde arriba baja a 0,16 porque, al estar tan cerca, tapaba las notas. Verificado con capturas del estudio real (Negra, Roja y Azul; 16:9 y 9:16), lint, typecheck, pruebas y e2e fase 11 en verde.
- **Púa translúcida** (va con la mano, mismo interruptor): una púa de tamaño real entre las pastillas que salta a la cuerda que se pulsa y la cruza en cada golpe, alternando hacia abajo y hacia arriba si los golpes van seguidos. Los ligados, slides y taps no la mueven. Al rebobinar ya no se queda congelada. Verificado con capturas de cerca (Roja) y en cámara baja (Negra).
- **Borde de neón del cuerpo** (interruptor "Borde de neón", prendido por defecto): contorno de luz alrededor del cuerpo, de cian (lado del mástil) a magenta (cola), como en Whammy. Técnica de casco invertido: una copia del cuerpo inflada 2 mm de la que solo se ven las caras traseras, en `packages/render/src/guitarra3d/neon.ts`. Solo prende del mástil hacia el cuerpo y debajo de la tapa, porque la Negra es una sola malla y sin ese filtro las cuerdas y los trastes se volvían tubos cian. Un primer intento con efecto Fresnel casi no se notaba. Verificado con capturas de las cuatro guitarras (baja, frente, arriba). Los destellos de color en los trastes de la Negra de frente ya estaban: son las luces de contorno reflejadas en el metal.
- **Video exportado con la guitarra 3D (2026-12-21; comprobado el 2026-12-22, ver arriba):** con "Guitarra en 3D" activa, el exportador ahora dibuja cada cuadro con la escena 3D (con la intro) en vez de la guitarra 2D, y la vista previa del diálogo también (esta sí verificada con captura). Opciones compartidas en `apps/web/src/studio/video3d.ts`. La cámara, la mano y la púa se suavizan por tiempo y no por cuadro, para que el video a 30 fps se mueva igual que la pantalla. **Falta:** comprobar que el video completo sale bien y cuánto tarda (la prueba `exportar.spec.ts` "con la guitarra en 3D…" pasó de 10 minutos y Jacobo pidió parar; está saltada en el CI).
- Falta (mano): los dedos no se mueven uno por uno según cuerda; es la misma pose que se desplaza. Mover cada dedo es el siguiente paso si a Jacobo le gusta la idea.

### 2026-12-20 (noche) · Las técnicas de guitarra se ven en 3D
- Pedido de Jacobo: "el entendimiento de cada técnica y cómo se debería ver, es importante eso".
- Hecho (`escena.ts`, `tecnicas3d.ts`):
  - la vista 3D ahora reconoce las técnicas (`conTecnicas`), igual que la 2D;
  - **bend**: la nota se corre empujando la cuerda (las agudas hacia las graves y al revés, unos 3,5 mm por semitono), con una flecha curva y la etiqueta "bend ½ / 1 / 1½";
  - **slide**: la nota de antes se desliza por la cuerda hasta el traste nuevo, sobre un riel con flecha;
  - **hammer y pull**: un arco de la nota anterior a la nueva, sin el anillo de golpe de púa (es la misma pulsación);
  - **tap**: anillo blanco grande;
  - cada técnica lleva su nombre en una pastilla sobre la nota, desde 1,1 s antes de llegar.
- Además, el metal de la Roja (cuerdas y trastes) refleja menos: de frente encandilaba.
- Verificado: pieza de prueba con las cinco técnicas renderizada en momentos clave, con la cámara de frente y la baja, en la Roja y la Negra (capturas en `D:/.cache/claude-tmp/camara/tec*.png`). 4 pruebas nuevas en `tecnicas3d.test.ts`. Lint, typecheck y pruebas en verde.
- Falta: vibrato, muteo y armónicos no existen todavía en el modelo de datos (`Tecnica`). Agregarlos es otro paso (detección y tablatura).

### 2026-12-20 (noche) · Modelos de guitarra preparados, con puntos en cada traste, y clavijas que no se ven falsas
- Pedido de Jacobo: mejorar las guitarras, sobre todo las clavijas ("se ve muy falso"), y ponerle al modelo puntos para saber dónde están los trastes.
- Hecho:
  - `scripts/guitarras3d/hornear.py` escribe `guitarra.gltf` junto a cada `scene.gltf` original:
    - un nodo raíz con la matriz que acomoda la guitarra (cejuela en 0, mástil en +x, escala real 0,648);
    - puntos vacíos `Impromptu_traste_00` … `_22` y los bordes del diapasón en la cejuela y en el 12;
    - en la Negra, sin la versión gastada y con los herrajes cromados (rugosidad baja donde la textura marca metal).
    La geometría no se toca. La app carga `guitarra.gltf` y toma el ancho de los puntos. La alineación automática queda solo para modelos nuevos sin preparar. Se quitó `calibre` de `modelos.ts`: ahora va dentro del archivo.
  - Roja: la regla que la pinta por forma pintaba cuerdas y trastes color madera, y las llaves de las clavijas color arce. Ahora cuerdas y llaves son de cromo y los trastes de níquel.
  - Sencilla: el clavijero era un bloque. Ahora es una pala con forma, con seis clavijas en línea (poste, buje, eje y llave) y las cuerdas siguen de la cejuela a cada poste.
- Verificado: capturas desde arriba con guías (coinciden en las tres) y primeros planos de las clavijas; lint, typecheck y pruebas en verde.

### 2026-12-20 · Guitarras 3D calibradas con Blender: las notas caen en su traste
- Lo que vio Jacobo: "las notas tienen que caer en el traste que es", "las cuerdas de la de abajo están corridas" y "el cálculo de trastes no está bien". Propuso usar Blender.
- Causa: la alineación automática adivina el eje por la forma de toda la guitarra (el cuerpo es asimétrico). Por eso la Negra quedó girada 3,0° y la Roja 4,6°, y las tres con otra escala (0,835, 0,693 y 0,795 en vez de 0,648). Las notas, las cuerdas de la escena y la vibración quedaban fuera de los trastes y las cuerdas del modelo.
- Hecho: con Blender (`D:\Herramientas\blender-5.2.4`) se sacaron los vértices de cada modelo en coordenadas de la escena. Se midieron los dos extremos de cada alambre de traste (en la Azul, los puntos del diapasón) y se ajustó la regla de los doce semitonos. Error máximo: 3,2 mm, 2,7 mm y 1,2 mm. El resultado va en `calibre` de `modelos.ts` y corrige cada modelo: cejuela al origen, mástil derecho y escala real. Scripts y pasos en `scripts/guitarras3d/LEEME.md`. No se tocaron los archivos de los modelos.
- Verificado: vista desde arriba con guías rojas (`__camaraGuitarra.guias`) sobre los alambres de las tres guitarras. Capturas en 16:9 y 9:16 con las notas en su traste. Lint, typecheck y pruebas en verde.

### 2026-12-20 · La guitarra 3D por fin funciona: notas cayendo, cuerdas que vibran y la Negra sin deslumbrar
- Lo que vio Jacobo: "la negra brilla muchísimo, y ninguna muestra las notas cayendo, ni las cuerdas vibrando, ni nada".
- Causas encontradas:
  - **Sin notas:** la vista 3D solo dibujaba notas que ya traían cuerda y traste. Las piezas de demostración, lo grabado con el teclado y lo sacado de audio traen solo la altura (la vista 2D calcula la digitación al vuelo), así que en 3D no caía nada y ninguna cuerda se encendía. Ahora `setTake` usa `asignarTrastes` (el mismo cálculo de la 2D; lo puesto a mano se respeta).
  - **La Negra deslumbraba:** su material trae `roughnessFactor 0`, que anula su textura de rugosidad y deja toda la guitarra como espejo. Se usa la textura tal cual (regla general para cualquier modelo así) y la Negra lleva menos reflejo del estudio (`entorno: 0.15` en `modelos.ts`; las demás, 0.5).
- Hecho además:
  - **Cuerdas que vibran:** una cinta del color de la cuerda desde el traste pisado hasta el puente, ancha en el centro y fina en las puntas, que respira rápido y se calma en medio segundo.
  - Notas con menos brillo, para que se vea el color de cada cuerda y no salgan blancas.
  - La cámara baja hasta el clavijero cuando se toca en los primeros trastes.
  - La Sencilla tiene ahora cuerpo con cuernos, dos pastillas y puente.
- Verificado: lint, typecheck y pruebas unitarias en verde. Capturas de las cuatro guitarras en 16:9 y 9:16 (`D:/.cache/claude-tmp/camara/hoy-*.png`) donde se ven las notas, la vibración y la Negra sin brillo. Las pruebas e2e de fase 11 se anotan en el commit.
- Falta: que Jacobo lo vea en la web. Del estilo Whammy siguen faltando el borde de neón del cuerpo, la mano y la púa translúcidas, y el fondo de escenario. (Neón, mano y púa hechos el 2026-12-20; ver arriba.)

### 2026-12-20 · Release v0.2.0 en GitHub, actualizador, piano solo cuando se usa y cámara de guitarra tipo Whammy
- Hecho:
  - **Release v0.2.0 publicado** (https://github.com/jjacobolalvarez34-rgb/impromptu/releases/tag/v0.2.0) con la etiqueta `v0.2.0` sobre d07a2f5 y los dos archivos ya compilados (sin volver a compilar, como pidió Jacobo): `Impromptu-0.2.0.apk` (sha256 c2197881…) e `Impromptu-0.2.0-instalador.exe` (sha256 33070ab8…). Los botones "Descargar" del landing (releases/latest) ya llevan ahí.
  - **Actualizador automático** (entra en la próxima versión que se compile; la 0.2.0 instalada no lo trae): PC `apps/desktop/src/actualizar.cts` (sin dependencias: mira el último release, ofrece "Actualizar ahora / Más tarde / Ver qué cambió", baja el instalador con avance en la barra de tareas, comprueba el SHA-256 que da GitHub, lo abre y cierra la app; también "Ayuda → Buscar actualizaciones"). Celular `datos/Actualizador.kt` + aviso "Versión nueva" en el inicio con "Descargar" (abre el APK del release en el navegador; se instala encima con la misma llave). JUnit `ActualizadorTest` 3/3.
  - **Con guitarra, bajo o batería ya no se baja el piano** (Jacobo lo vio en la web): `engine.preloadSiHaceFalta()` en el arranque (main.tsx), al entrar al estudio y al dar play; si luego se cambia a piano o se abre una pieza de piano, se baja en ese momento. Prueba e2e nueva en `fase11.spec.ts`.
  - **Guitarra 3D, cámara "Baja" con el mismo ángulo de las capturas de Whammy** que mandó Jacobo: cámara alta detrás del puente, corrida hacia las graves, el cuerpo abajo y el mástil subiendo en diagonal con el clavijero fuera de cuadro; fija. Se afinó con capturas lado a lado (40 encuadres probados con `globalThis.__camaraGuitarra`, un ajuste que solo usan las pruebas). Reflejos de estudio (RoomEnvironment) para que la laca y el metal no se vean negros. Captura `guitarra3d-vertical.png`.
  - Los modelos 3D de guitarra sí están en la web publicada y en la PC (se revisó que Vercel los entrega); lo que se veía mal era la cámara.
- Pruebas: lint, typecheck y test en verde; `ActualizadorTest` 3/3; e2e de piano y cámaras (ver abajo).
- Probado por Jacobo: no.
- Pedidos del usuario no atendidos: los trailers de 15 y 30 s (aprobados por Jacobo) quedan para seguir ahora.

### 2026-12-20 · Compilar 0.2.0 y comprobar que no se pierdan las grabaciones del celular
- Hecho: landing actualizado (piano de estudio, tarjeta "Tu cuenta y la nube" en lugar de "Hecho por un músico", "Guitarra en 3D" en Lo que viene, crédito CC-BY del Salamander). La lectura de piezas del celular pasó a `leerPiezas(carpeta)` (mismo comportamiento) para poder probarla; prueba nueva `PiezasViejasTest` con archivos en el formato exacto de la 0.1.0. Versión 0.2.0 (código 2) en celular y PC; APK firmado con la misma llave (se instala encima). P26 aplazado por Jacobo; lo que falta del pedido 69 quedó en PENDIENTES.
- Pruebas: `testDebugUnitTest` PiezasViejasTest 4/4 y NubeTest 8/8; lint, typecheck y test en verde; `landing.spec.ts` 9 bien y 1 saltada; APK 0.2.0 firmado (116 MB, mismo certificado SHA-256 622d13… que la 0.1.0); instalador 0.2.0 (337 MB, lleva el piano estudio).
- Probado por Jacobo: no (falta instalar la 0.2.0 encima de la 0.1.0 en su teléfono).
- Pedidos del usuario no atendidos: ninguno.

### 2026-12-20 · Cuenta y nube (Supabase) y piano "estudio" (pedido 69)
- Jacobo pidió: un piano de la mejor calidad posible para lo grabado con el micrófono; cuentas y nube en la web, la PC y el celular, sin perder lo guardado. Decidió: los dos pianos a elegir, Hugging Face para los archivos grandes, Supabase, gratis solo las piezas.
- Hecho (**sin verificar por Jacobo**):
  - Supabase: proyecto `impromptu` (MamutHerd_Portal, plan gratis, us-east-1), tabla `piezas` con seguridad por fila, sin borrado real, topes de 5 MB y 2000 piezas. Sin avisos de seguridad del asesor.
  - Web y PC: panel "Tu cuenta y la nube" en la pantalla principal (correo → código → dentro). Sincronización con `apps/web/src/cuenta/plan.ts`; cada pieza guardada o borrada se avisa sola. `Take.updatedAt` nuevo (ADR-020).
  - Celular: `datos/Nube.kt` (HTTP directo, misma regla, traducción Pieza ↔ Take que conserva lo que el celular no maneja) y panel en Ajustes.
  - Piano "estudio": Salamander V3 original → FLAC (568 archivos, 154 MB), con ruido de los apagadores. Web en desarrollo y app de PC; la web publicada y el celular siguen con el MP3 hasta subirlo a Hugging Face.
- Pruebas: lint, typecheck y unitarias en verde (6 nuevas del plan en la web, 8 en `NubeTest` del celular); e2e de la cuenta (escritorio y celular) con el pedido del código simulado; en un Chromium real se bajaron las 238 muestras FLAC sin errores y una nota renderizada suena (RMS 0,23 en el ataque, cola natural, silencio antes); `compileDebugKotlin` en verde.
- No probado: que llegue el correo real (falta P26) ni la sincronización contra la nube real con una sesión de verdad.
- Pendiente: P26 (plantilla del correo), cuenta de Hugging Face (P21) para publicar el piano, Steinway de Sofia_MZ (lo baja Jacobo), compilar APK e instalador cuando Jacobo diga.

### 2026-12-17 · Técnicas, pestañas, portada, cuerdas y colores con números
- Hecho (**sin verificar por Jacobo**; APK sin compilar): técnicas de guitarra y bajo (56, primera versión), máximo dos pestañas (67), fondo de la portada con flechas y deslizar y más liviano (66), cuerdas que vibran y púa (63), H S L con números y ocultar la interfaz (65). La línea de luz ya no usa filtro de desenfoque (era lo que trababa el piano).
- Pruebas: lint, typecheck y unitarias en verde; `landing.spec.ts` (flechas del fondo), `instrumentos.spec.ts` (misma pestaña; ocultar interfaz y H S L), `fase11.spec.ts` (guitarra).
- Competencia revisada: MuScriptor (código MIT, pesos no comerciales, ver P24), Songscription (de pago, el más fuerte), "Particella" no se encontró como app de IA.
- Más tarde ese día: la técnica se ve delante del traste sobre la nota (h7, p5…), barra "Opacidad del video" y el mástil entero inclinado (63). La web no se actualizaba porque Vercel está conectado a la copia impromptoficial-bot/impromptu (6 commits atrás): hay que darle "Sync fork" o conectar Vercel al repo principal.
- Pendiente: 65 (cronómetro, Sync), 60 (hoja dañada en el celular, falta captura), P24, letras de técnica sobre la nota, compilar APK e instalador cuando Jacobo diga.

### 2026-11-25 · Notas con volumen (SeeMusic), colores, hoja libre y BUG-008
- Jacobo aprobó los ocho estilos de nota de la maqueta (artefacto "Notas para elegir") y pidió "arregla lo demás, no compiles el APK aún". Lista: (1) BUG-008, (2) estilos en el estudio, (3) colores (65), (4) hoja libre (61), (5) editar el pedal (58), (6) guitarra por micrófono (55), (7) guitarra en perspectiva (63), (8) celular (59, 62), (9) técnicas (56).
- Hecho (**sin verificar por Jacobo**):
  1. **BUG-008** (celular se cerraba al terminar de grabar): índice negativo en `Etapa.frase`; arreglado y con prueba `AvanceTest`. Sin probar en el teléfono (no se compiló el APK).
  2. **Ocho estilos de nota** (Vidrio, Bloques, Gemas, Oro, Diamantes, Luz, Claro, Chispa) en web y PC, con la línea de luz sobre el teclado y el tema Claro. Vidrio por defecto.
  3. **Colores**: por mano, uno solo, dividido por una tecla, por pista, por canal, 12 notas, degradado y al azar.
  4. **Hoja libre** mientras suena, con "Volver a donde vamos".
- Pruebas: lint, typecheck y unitarias en verde; `fase11.spec.ts` (capturas de los ocho estilos) y `editor.spec.ts` (botón de volver); JUnit `AvanceTest`.
- Nota de trabajo: desde hoy los archivos temporales de Claude van a `D:\.cache\claude-tmp` (antes se usaba la carpeta temporal de Claude Code en C:).

### 2026-11-19 (noche) · Notas Cristal y Satín, colores listos, menos curva
- Hecho (web y PC, **sin verificar por Jacobo**): pedidos 50 a 53 de PENDIENTES. Notas **Cristal** (por defecto: vidrio, borde de luz, reflejo y estela de rayos) y **Satín** (llena y suave), según sus dos imágenes; **colores listos** (Ámbar, Hielo, Neón, Fuego, Menta, Rosa); **menos curva** (redondeo 30, con migración de los ajustes guardados); la **columna izquierda** ya no se sale del margen al convertir o descargar.
- Pruebas: lint, typecheck y pruebas unitarias en verde; `fase11.spec.ts` (piano con Cristal, Satín y Hielo) y `separar.spec.ts` (mide que la columna no desborde). Capturas `fase11-piano*.png` y `separar-columna.png`. Nota: con el equipo cargado, la compilación de la web para las pruebas tarda casi 3 minutos y a veces pasa el límite; se deja prendida la vista previa (puerto 4173) para reusarla.
- Probado por Jacobo: no.
- Pendiente para la próxima: pasar lo gráfico nuevo al celular y compilar el APK y el instalador de PC **cuando Jacobo diga** (pidió no compilar aún).
- Pedidos del usuario no atendidos: el paso al celular y la compilación, por pedido de Jacobo de parar aquí.

### 2026-11-19 (tarde) · Todo al celular, video en segundo plano, separar instrumentos y compilados
- Orden que pidió Jacobo: (1) pasar todo al celular, (2) el video del visualizador en segundo plano, (3) pedido 35, (4) compilar. Hecho en ese orden:
  1. Celular: trastes en círculos, gemas de batería, hi-hat abierto, batería real, panel de rasgueo, volumen, hoja más rápida y manos nuevas (ver la entrada de la mañana).
  2. Web y PC: "Seguir en segundo plano" al exportar video; sale en la burbuja y se descarga solo.
  3. **Separar instrumentos (pedido 35)** con Spleeter (pesos MIT; Demucs descartado por sus pesos solo para investigación), en web, PC y celular. Pruebas: `separar.spec.ts` (canción sintética; la web publicada baja el separador de Hugging Face) y `SeparadorTest` en el celular.
  4. **Compilados**: APK firmado `apps/mobile/release/Impromptu-0.1.0.apk` (116 MB) e instalador de PC `apps/desktop/release/Impromptu-0.0.0-instalador.exe` (187 MB; ahora lleva también el separador para usarlo sin internet; sin certificado de firma de Windows, así que la primera vez Windows avisa).
- **Sin verificar por Jacobo**: todo lo de esta entrada y de la mañana. En el celular nada se probó en el teléfono.
- Pendiente: pedido 37 (la página principal con todo lo nuevo y un tutorial opcional al empezar), pedido 38 (nombre: decisión de Jacobo), el teclado de piano más realista (fase 11), la versión del instalador de PC dice 0.0.0 y la del APK 0.1.0 (igualarlas), publicar las redes en la cuenta de Mamut Herd (P21).

### 2026-11-19 · Pedido 25: sonidos grabados de guitarra, bajo y batería
- Lo que pasó en la noche: después de grabar en la hoja (web y celular) y el video de la hoja en el celular (3 commits, CI verde), un comando de Claude quedó esperando permiso (un `curl` a GitHub para ver el CI, que Jacobo había prohibido en modo nocturno) y no se avanzó más hasta la mañana. Anotado en la memoria para que no vuelva a pasar.
- Hecho (web y PC). **Sin verificar de oído por Jacobo**:
  - **Sonidos grabados** en vez de sintetizados: guitarra nylon, acero y eléctrica, bajo (FreePats) y una batería de rock con 3 capas de fuerza y 2 variaciones por pieza (MuldjordKit). Licencias verificadas en cada paquete (ver LICENCIAS). `scripts/muestras.mjs` arma los bancos desde los originales en `D:/.cache/muestras` (13 MB en total). Cada banco se baja solo cuando se usa su instrumento; mientras baja suena lo de antes. Al exportar se espera a que terminen de bajar. Sin conexión: se guardan la primera vez (service worker).
  - **BUG-007**: en la web la batería grabada nunca llegaba (la carpeta pública de Vite es la de la marca); arreglado con un plugin que sirve y copia los sonidos.
  - Créditos en "Acerca de".
  - Pruebas: `muestras.test.ts` (banco por instrumento, nota más cercana y su altura, capa por fuerza, variaciones de la batería); e2e `instrumentos.spec.ts` baja la guitarra y la batería y decodifica una grabación de cada banco (ninguna en silencio).
- Hecho en la **app de Android** (**sin verificar en el celular**): los mismos bancos van en los assets (Gradle los copia de la web); se decodifica solo el del instrumento en uso (al iniciar, al elegir instrumento o timbre y al abrir una pieza), en mono y a su frecuencia original; la voz se lee con interpolación (cambia de tono y de frecuencia en un paso). Al exportar se espera el banco y se usa el timbre elegido (antes el video siempre salía con guitarra de acero). JUnit `MuestrasTest` (3: banco por instrumento, nota y capa, y los manifiestos reales con todos sus archivos); APK debug de 120 MB con los 162 archivos.
- Pendiente: que Jacobo los escuche (web y celular); la fase 11.
- Fase 11, paso A (web y PC; **sin verificar por Jacobo**): pedidos 15 y 16. **Números de traste legibles**: cada número va en un círculo del color de su cuerda, en la punta de la nota y con tamaño propio (antes dependía del ancho de la nota y casi no se leía). **Batería más elegante**: cada golpe es una gema corta de alto fijo, más angosta que el carril y un poco más ancha con más fuerza; los golpes seguidos (hi-hat en semicorcheas) ya no se pegan en una columna. Sin letras encima (los nombres van en los parches). Capturas en `test-results/capturas/fase11-{guitarra,bateria}.png` (prueba `fase11.spec.ts`).
- Fase 11, paso B (web y PC; **sin verificar por Jacobo**): pedido 18, **el pulso del tempo en una esquina**. En Ajustes, "Pulso en una esquina": un punto por pulso del compás arriba a la derecha (el primero en ámbar); el que suena se enciende y crece un poco. Sale también en el video. "Que suene el pulso": un clic por pulso al reproducir (más agudo al empezar el compás), el mismo del metrónomo. Prueba `fase11.spec.ts` (lo enciende con la batería y saca la captura).
- Fase 11, paso C (web y PC; **sin verificar por Jacobo**): pedido 17, **vista de batería real**. En Ajustes de la batería, "Carriles" o "Batería real". En la real, cada pieza está donde va vista desde el baterista (hi-hat y crash a la izquierda, toms en arco, bombo abajo, tom de piso y ride a la derecha), cada una en su propia columna para que ningún golpe cruce otra pieza; los golpes bajan hasta el centro de su pieza, que se enciende y brilla al sonar. Los platillos se ven más planos. Sin línea de aterrizaje ni líneas de compás (cada pieza es su meta). En vertical, las piezas se achican para caber. Captura `test-results/capturas/fase11-bateria-real.png`.
- Fase 11, paso D (web y PC; **sin verificar por Jacobo**): **cómo rasguear**. Cada acorde de 3 cuerdas o más que suenan casi juntas lleva una flecha a su izquierda: hacia abajo en ámbar (de la 6.ª a la 1.ª cuerda) o hacia arriba en verde; el ritmo se lee en la separación de las flechas. La dirección sale del orden en que suenan las cuerdas; si suenan exactamente a la vez (MIDI cuantizado), del lugar en el pulso (en el pulso abajo, entre pulsos arriba). Se apagan en Ajustes ("Flechas de rasgueo"). `packages/render/src/rasgueo.ts` con 3 pruebas; la pieza de prueba "arpegios" ahora tiene rasgueos arriba en el contratiempo. Captura `fase11-guitarra.png`.
- Hecho después, en web y PC (ver PENDIENTES 27 a 36): editor de la hoja que elige la nota tocada, editar más rápido, video de la hoja en segundo plano con burbuja y descarga sola, hi-hat abierto hueco, panel de rasgueo a la derecha, más volumen, calidad del piano, escuchar original o nuestros sonidos, mejores manos.
- **App de celular** (pedido de Jacobo: pasar todo al celular). **Sin verificar en el celular**: números de traste en círculos, gemas de batería, hi-hat abierto hueco, vista de batería real, panel de rasgueo (con su detección en Kotlin; sin tempo en el celular, los acordes a la vez se alternan abajo/arriba), opciones en Ajustes (vista de la batería, flechas de rasgueo), cadena maestra de volumen (compresor, +6 dB y limitador), la hoja se reusa al editar y elige la nota tocada (mismo editor que la web), y las manos del piano con el algoritmo nuevo al crear una pieza (`Manos.kt`). JUnit `ManosYRasgueoTest` (4) en verde; APK debug armado. No pasó al celular: el pulso del tempo (la pieza del celular no guarda el tempo), la calidad del piano (el paquete de piano del celular tiene sus capas fijas) y escuchar el original (el celular no guarda el audio de las grabaciones).
- Pedidos nuevos de Jacobo al probar (2026-11-19, mañana), **pendientes**: (a) en el editor de la hoja, al tocar una nota se edita la siguiente; (b) editar se siente lento con piezas largas; (c) el video de la partitura se cancela al cambiar de instrumento: que siga en segundo plano y una burbujita que muestre lo que trabaja por detrás.

### 2026-11-18 (tarde) · Pedidos de Jacobo tras probar la app
- Probado por Jacobo en su celular (verificado): la conversión ya no cierra la app, el teclado suena sin retraso, el micrófono graba bien con su piano vertical y la partitura sale muy bien.
- Decisiones de Jacobo: **licencia GPL-3.0** (`LICENSE`); muestras y modelo en **Hugging Face con la cuenta de Mamut Herd** (falta que Jacobo cree la cuenta y deje el token; pasos en PENDIENTES).
- Hecho, paso 1 (sus comentarios). **Sin verificar en el celular** salvo lo marcado:
  - **Cursor suave de la partitura** (web y celular): ya no salta de nota en nota. Se lee una vez dónde cae cada nota y una línea ámbar propia se desliza a 60 fps (`packages/notation/src/cursor.ts`); la hoja baja con suavidad al cambiar de renglón. En el celular, Kotlin manda el reloj y la página extrapola entre avisos.
  - **Barra continua con mensajes** (web y celular): entre avisos de la IA la barra sigue al ritmo promedio de los tramos y espera antes del final del tramo si todavía no termina (la idea de Jacobo); debajo, frases que se turnan y "Faltan unos N s". La IA ahora avisa varias veces por tramo. `packages/transcribe/src/avance.ts` y `AvanceSuave.kt`.
  - **Cola de conversiones** (web y celular): se puede grabar otra o convertir otro audio mientras la anterior trabaja; se hacen de a una para no llenar la memoria. En el celular el audio se guarda hasta convertirse: si la app se cierra, la cola se retoma al abrirla.
  - **Segundo plano en el celular**: servicio en primer plano con notificación de avance (como las descargas de WhatsApp) mientras hay conversiones o un video armándose.
  - **Pantalla del micrófono nueva**: estado "Grabando" que late, tiempo grande, onda en vivo, botón con anillo, consejos y la cola debajo.
  - **Exportar video rediseñado**: vista previa animada con la forma del formato, opciones compactas, tiempo restante; en tableta, centrado.
  - **Animaciones**: transiciones entre pantallas, tarjetas que se hunden al tocarlas, lista de piezas animada, barra "trabajando" que va y viene. **Tableta**: inicio en dos columnas.
  - **"Cuenta y nube · Próximamente"** en Ajustes (P23).
- Pruebas: notación 16/16 (cursor), transcripción (avance) 4/4, web e2e de transcripción y partitura en verde; app: Gradle BUILD SUCCESSFUL y JUnit 6/6 (Transkun igual a Python, +685 MB).
- Hecho, paso 2 (web y PC):
  - **App de PC**: abre en la pantalla principal de la web (intro animada y elegir instrumento), como pidió Jacobo, en vez de entrar directo al estudio. **Sin verificar** (no se armó el instalador de nuevo; se hará al final).
  - **Vista previa al exportar** en web y PC: miniatura animada con la forma del formato (horizontal, vertical o cuadrado) y los ajustes del video. Prueba e2e `exportar.spec.ts` (verifica la forma) y captura `test-results/capturas/exportar-escritorio.png`.
  - **"Próximamente: cuenta y nube"** en la pantalla principal de la web y la PC.
- Hecho, paso 3 (fase 9, web y PC). **Sin verificar con un instrumento real** (Jacobo no tiene guitarra MIDI ni batería electrónica; se probó con MIDIs y ritmos sintetizados):
  - Núcleo: afinaciones y **cuerda y traste** con la mano como estado (cubre 4 trastes; solo cuesta cambiar de posición); mapa General MIDI de la batería.
  - **Partitura**: guitarra y bajo con pentagrama y **tablatura**; batería en **pentagrama de percusión** con platillos en cruz.
  - **Sonido sintetizado** (sin descargas ni licencias): guitarra y bajo con Karplus-Strong (nylon, acero, eléctrica) y batería por pieza. Suena en el estudio, en vivo y en el video exportado.
  - **Video**: guitarra sobre un **mástil** (un carril por traste y una línea por cuerda, color por cuerda y punto donde se pisa); batería con **parches** por pieza que se encienden.
  - **MIDI**: abrir reconoce batería (canal 10), guitarra (programas 24–31) y bajo (32–39); guardar los escribe igual.
  - **Audio a notas**: guitarra y bajo con Basic Pitch y cuerda y traste; batería con un **detector propio por bandas** (los modelos de batería revisados no tienen licencia de pesos clara o son no comerciales: ADTOF es CC BY-NC-SA). En la prueba con un ritmo sintetizado acierta todos los golpes.
  - **Estudio**: elegir instrumento (Piano, Guitarra, Bajo, Batería); la pantalla principal abre con guitarra o batería; las opciones cambian (sonido y afinación de la guitarra, sensibilidad de la batería; lo de piano se esconde).
  - Pruebas: core 6, notación 19, audio 21, transcripción 14 (detector), MIDI 26, e2e `instrumentos.spec.ts`; capturas `test-results/capturas/estudio-{guitarra,bateria}-pieza.png`.
- Hecho después, con Jacobo mirando el localhost:
  - MIDIs de prueba de guitarra, bajo y batería en **Pruebas** (`fixtures/demos`, `scripts/demos-midi.mjs`); al abrir una pieza el selector toma su instrumento.
  - **Guitarra y bajo no sonaban** (verificado por Jacobo): el sintetizador programaba `stop` antes de `start`. Arreglado.
  - **Batería con grabaciones reales** (Sonic Pi, CC0) porque la sintetizada no sonaba a batería (Jacobo): golpe suave o fuerte según la fuerza; el hi-hat cerrado corta al abierto; también en el video.
- Hecho, fase 9 en **Android** (**sin verificar en el celular**):
  - Selector de instrumento en el inicio; el instrumento al lado de cada pieza; guitarra y batería en Instrumentos como incluidos.
  - Sonido: guitarra y bajo con Karplus-Strong y batería grabada (los mismos FLAC de la web, en los assets) en el motor de audio y en el video.
  - Video: mástil y parches, como en la web.
  - MIDI: abrir y guardar con su instrumento (canal 10, programas de guitarra y bajo).
  - Audio a notas: guitarra y bajo con **Basic Pitch nativo** (ONNX de 230 kB, Apache-2.0; mismo corte en ventanas y extracción de notas que la web, con el paso de la melodía optimizado) y cuerda y traste; batería con el detector por bandas portado.
  - Ajustes: sonido y afinación de la guitarra, sensibilidad de la batería. Partitura con tablatura o percusión.
  - Pruebas JUnit: guitarra (mismas posiciones que la web), detector de batería, **Basic Pitch de punta a punta** con una melodía sintetizada (todas las notas en su lugar), Transkun igual a Python.
- Hecho, pedidos pendientes de Jacobo (web; algunos también en el celular). **Sin verificar por Jacobo**:
  - 13. **Hoja vacía**: sin pieza, la pestaña muestra el pentagrama vacío del instrumento elegido (4 compases), con exportar desactivado.
  - 14. **Insignia del instrumento** al lado de cada pieza (Tus grabaciones, Tus piezas, Pruebas); en el celular, en la lista de piezas.
  - 19. **Notas y tablatura, o solo tablatura** (web y celular).
  - 20. **La pestaña se llama según el instrumento**: Partitura, Tablatura o Partitura de batería (en el celular, el botón de la pieza).
  - 21. **Selector arriba sin saturar** (decisión de diseño): un solo botón compacto en la barra superior con el instrumento; al tocarlo se abre un tablero con las cuatro tarjetas grandes y se cierra al elegir. Se quitaron los botones del panel izquierdo.
  - **Animaciones al cargar o cambiar de instrumento** (web y PC): las teclas suben escalonadas, las cuerdas se tienden y los trastes aparecen, los parches saltan; un anuncio grande con el ícono del instrumento. Apagadas al exportar (el video sale igual cuadro por cuadro).
  - **BUG-005** (exportar en el celular con el audio corrido ~2 s): el video ahora se arma con OpenGL y la hora exacta de cada cuadro. Exportar sigue en segundo plano y se arma un video a la vez (dicho en la pantalla).
  - Los pedidos 15 a 18 quedan para la fase 11, como pidió Jacobo.
  - Pruebas: notación 21, render 26, e2e `instrumentos.spec.ts` (selector, tablero, nombre de la pestaña, hoja vacía) y `partitura`, `exportar`; captura `test-results/capturas/selector-escritorio.png`.
- Hecho, fase 10 (parte). **Sin verificar por Jacobo**:
  - **Seleccionar varias notas** en el visualizador: arrastrar una zona o Ctrl + clic; transponer de a semitono u octava, cambiar de mano juntas. Prueba `seleccion.spec.ts`.
  - **BUG-006**: la tablatura del bajo salía con 6 líneas; ahora 4 y cada nota en su cuerda (verificado con captura). En la app, el piano muestra las 88 teclas por defecto.
  - **Editor de la hoja** (web, PC y celular): tocar una nota o un silencio y una barra pequeña la cambia (altura, octava, figura, puntillo, borrar, poner nota, mano, cuerda; batería: otra pieza del kit), con deshacer y rehacer; al primer cambio la pieza toma el ritmo escrito. `packages/notation/src/editor.ts`; pruebas unitarias (6) y e2e `editor.spec.ts`.
  - **Video de la partitura** (web y PC): la hoja con la línea ámbar avanzando y desplazándose por renglones, con el audio del instrumento, la cola y el fundido. `packages/export/src/partitura.ts`; e2e descarga el video.
  - El botón de conectar dice teclado, guitarra MIDI o batería según el instrumento.
  - Despertadores a las 3:03 y 5:47 para seguir trabajando solo (pedido de Jacobo).
- Hecho, fase 10 (noche, modo nocturno). **Sin verificar por Jacobo**:
  - **Grabar directo en la partitura** (web y PC): en la pestaña Partitura, "Grabar en la partitura" graba con el teclado y la hoja se reescribe cada segundo mientras se toca (la línea ámbar sigue el tiempo y la hoja baja sola); con el metrónomo (los mismos controles del Estudio) los compases caen en su lugar. "Parar y abrir" guarda la toma como cualquier grabación y la deja abierta para editar. Con el **micrófono**: la IA en vivo escribe lo que oye con ~1 s de retraso y, al parar, la IA repasa todo y la pieza se abre ahí. Prueba e2e `grabar-hoja.spec.ts` con un teclado MIDI simulado (captura `test-results/grabar-hoja.png`). El micrófono en la hoja no tiene prueba automática (falta probarlo con un piano real).
  - **Volver a la página principal** desde la pantalla de elegir instrumento (`/app`), pedido de Jacobo; en la app de PC no aparece (no tiene página web).
  - **Video de la partitura en el celular**: botón de video en la pantalla de la partitura. La página pasa la hoja a imagen (1600 px de ancho) y anota dónde va la línea en cada cuadro; Kotlin arma el MP4 horizontal 1080p con el mismo exportador del visualizador (OpenGL con hora exacta, audio del instrumento, cola y fundido), en segundo plano y de a uno, con avance, cancelar y compartir debajo de la hoja. Se guarda como "<pieza> (partitura).mp4" en Películas/Impromptu. Verificado en Chromium que la página entrega la imagen y la línea avanza cuadro por cuadro; Gradle BUILD SUCCESSFUL y JUnit en verde. **Sin verificar en el celular.**
  - **Grabar directo en la hoja en el celular**: en Grabar, los botones "Notas" y "Hoja" (o "Tablatura") cambian la vista; con la hoja, cada segundo se manda lo tocado (las notas apretadas cortadas en el instante) y la página la redibuja sin editor y baja hasta el final, con la línea siguiendo el tiempo. Al detener se guarda y se abre como siempre. Verificado en Chromium (la hoja vacía y luego con 3 y 8 notas, sin barra de edición); Gradle BUILD SUCCESSFUL. **Sin verificar en el celular** (falta probar con el Yamaha que dibujar cada segundo no trabe el sonido).
- Pendiente: fase 11 (gráficos, pedidos 15–18 y el rasgueo de guitarra); sonidos más reales (pedido 25); compilar todo al final.

---

### 2026-11-18 · Fase 8 · App de Android nativa (Kotlin + Compose)
- Hecho (ADR-019). **Todo esto está sin verificar en un celular**: no hubo teléfono conectado ni emulador (falta el controlador de virtualización de Windows).
  - Se quitó Capacitor: `apps/mobile` es ahora una app nativa en Kotlin + Jetpack Compose. Se borraron `apps/web/src/native/{install,midi}.ts` y las dependencias `@capacitor/*`; la web no cambia.
  - **Presentación** la primera vez (notas que caen sobre un teclado, el logo y cuatro líneas de qué hace la app) y **elegir instrumentos**: Piano trae todo (sonido Salamander, ~90 MB, se descarga una vez y se puede cancelar y retomar; IA Transkun, viene dentro del APK). Batería y Guitarra: "pronto".
  - **Inicio nuevo** ("Piezas primero"): franja LCD con el teclado conectado, cuatro formas de crear (Grabar, Micrófono, Audio a notas, Abrir MIDI) y la lista de piezas con renombrar, guardar MIDI, video y borrar (con confirmación). Aviso de la conversión en curso.
  - **Motor de sonido propio** en AudioTrack de baja latencia a la frecuencia del celular: muestras decodificadas una vez a PCM y leídas con memoria mapeada; sustain, sostenuto, una corda, sustain sin pedal (Ajustes), 64 voces y limitador.
  - **Teclado MIDI por USB (OTG)** con la API MIDI de Android y **grabación** con notas que suben del teclado; al detener se guarda y se abre la pieza.
  - **Pieza en horizontal**: notas cayendo a 60 fps (mismo dibujo para pantalla y video), tocar/pausa, ir al comienzo, barra de tiempo, velocidad 50/75/100 %, ocultar controles con un toque.
  - **Micrófono** (fuente sin procesar si el celular la tiene) y **audio a notas** (MP3, WAV, M4A…) con **Transkun nativo en ONNX Runtime**: espectro, Viterbi y unión de segmentos portados a Kotlin.
  - **Partitura** en un WebView con el mismo paquete de notación de la web y OpenSheetMusicDisplay (`apps/mobile/partitura`): compás, tocar con cursor que sigue lo que suena, compartir MusicXML.
  - **Exportar video** en el celular (H.264 + AAC): horizontal, vertical o cuadrado; 1080p o 720p; 4 s de cola con fundido; queda en Películas/Impromptu y se puede compartir. Sigue aunque se salga de la pantalla.
  - **Abrir y guardar MIDI** (tipo 1, PPQ 480, con pedales), también abrir un .mid desde otra app.
  - **BUG-002, BUG-003 y BUG-004**: arreglos hechos (ver BUGS).
  - Ícono de la app con el logo, tema C3 (Archivo y Martian Mono), íconos al estilo Lucide.
  - APK firmado con la llave de Mamut Herd: `apps/mobile/release/Impromptu-0.1.0.apk` (~100 MB, solo celulares de 64 bits).
  - VS Code: la extensión de Gradle ya no importa el proyecto por su cuenta (escribía su caché en C:).
- Pruebas (en la PC):
  - Gradle `assembleDebug` y `assembleRelease`: BUILD SUCCESSFUL. Firma verificada con apksigner (CN=Mamut Herd).
  - `pnpm --filter @impromptu/mobile pruebas` (JUnit): 6/6. **Transkun en Kotlin contra Python** con 30 s de Consuelo: 153 notas contra 153, F1 100 %, fuerza idéntica; Viterbi igual nota a nota; MIDI de ida y vuelta; secuencia y grabación.
  - Memoria de Transkun medida en esa prueba: de +2,5 GB a +0,67 GB (BUG-004).
  - `pnpm lint`, `pnpm typecheck` y `pnpm test`: verdes.
- Probado por Jacobo: todavía no. Pasos en PENDIENTES ("Para que pruebe Jacobo").
- Pendiente para la próxima:
  - Lo que diga Jacobo al probar el APK.
  - Velocidad real de la conversión en su celular (en la PC: 30 s de audio en ~58 s).
  - Dónde alojar las muestras (P15) y el modelo (P21); hoy el modelo va dentro del APK.
- Pedidos del usuario no atendidos: ninguno de la V1 pedida (grabar con el teclado, ver y escuchar, micrófono y MP3 a MIDI, partitura y exportar video, presentación, paquetes, inicio nuevo). Todo está hecho pero sin verificar en un celular.

### 2026-11-17 · Fase 8 · Apps de PC y Android
- Hecho (ADR-018):
  - **Diseño:** cuatro propuestas navegables en un lienzo. Jacobo eligió PC "Estudio directo" y celular "Piezas primero", con la pieza en horizontal (DESIGN §5).
  - **App de PC con Electron**, todo en D:: protocolo propio con COOP/COEP, MIDI, micrófono y cámara permitidos, modelo de piano adentro, menú Archivo/Editar/Ver/Ayuda con atajos, bienvenida al abrir e instalador NSIS (175 MB).
  - **Animación del logo sin trabas:** el resto espera a que termine (57 cuadros por segundo) y la app usa la GPU aunque esté en la lista de bloqueo.
  - **App de Android de prueba con Capacitor**, todo en D: (Java 21, SDK, Gradle): puente MIDI nativo (`ImpromptuMidi`) con relleno de `navigator.requestMIDIAccess` y APK de 62 MB con el modelo de piano.
  - **Interfaz de celular "Piezas primero"**: inicio en vertical; pieza y grabación en horizontal (Ver, Partitura, Practicar, Exportar).
  - Exportar deja 4 s de cola con desvanecido. La sección marcada se quita con un clic fuera o con Esc.
  - El remoto de git quedó fijo con la cuenta jjacobolalvarez34-rgb.
- Pruebas:
  - lint, typecheck y pruebas unitarias en verde (separador de mensajes MIDI incluido).
  - App de PC con Playwright: aislada, MIDI disponible, modelo servido, animación y bienvenida.
  - Celular con Playwright: inicio, aviso de girar, pieza, partitura y práctica en horizontal.
  - APK: Gradle BUILD SUCCESSFUL.
- Errores en el camino (corregidos):
  - VS Code deja `ELECTRON_RUN_AS_NODE=1`, y con eso Electron arrancaba como Node.
  - Una ruta mal escrita dejó la caché de Electron dentro del proyecto; se movió a D:.
  - Capacitor 8 pide Java 21, no 17.
  - Hay que llamar a `.\gradlew.bat` con su ruta.
- Probado por Jacobo: pendiente (APK e instalador de PC). Ver "Lo que queda" en PENDIENTES.
- Pendiente para la próxima: lo que diga Jacobo de las apps; sonido del piano dentro de las apps; modelo nativo en la PC.
- Pedidos del usuario no atendidos: ninguno de esta fase.

---

### 2026-11-17 · Fase 7 · Tutoriales y práctica
- Hecho (ADR-017):
  - Pestaña **Tutorial**:
    - Mano que se practica (las dos, derecha o izquierda) y si la otra la toca la app.
    - **Modo espera**: se detiene en cada acorde y sigue al tocarlo bien. Muestra qué notas faltan, con su nombre en español.
    - Precisión discreta ("Precisión 92 % · 24 acordes · 2 teclas equivocadas") y "Empezar de nuevo".
    - Accesos a números de dedo, nombres de nota y **pedal grande**.
  - Exportar: opción **Video tutorial** (dedos y pedal grande).
  - ROADMAP: **fase 10**, editor de partitura y video de la partitura, pedidos por Jacobo.
- Pruebas:
  - 3 pruebas nuevas de `WaitMode` (acordes por mano, avanza en cualquier orden, errores, reubicar al repetir).
  - Pedal grande en `frameLayout`.
  - Local (`scripts/local/tutorial-check.mjs`): con Still learning y mano derecha, la reproducción se detiene en el primer acorde y pide "La♯3"; el pedal grande y los dedos se ven.
- Probado por Jacobo: pendiente.
  - Modo espera con el Yamaha: que avance al tocar el acorde correcto y cuente bien los errores.
  - Practicar una mano con la otra sonando.
  - Exportar un video tutorial.
- Pendiente para la próxima: fase 8 (escritorio y Android).
- Pedidos del usuario no atendidos: ninguno de la fase.

---

### 2026-11-17 · Fase 6 · Partitura
- Hecho:
  - `packages/notation` (ADR-016): tempo y pulsos, cuantización con tresillos, figuras, ligaduras, silencios, dos pentagramas por mano, armadura, pedal con línea, MusicXML 4.0 y MIDI cuantizado.
  - Pestaña **Partitura**:
    - OpenSheetMusicDisplay 2.2.1, con el cursor siguiendo la reproducción.
    - Tempo editable (detectado o del archivo) y compás 4/4, 3/4, 2/4 o 6/8.
    - Exportar MusicXML, MIDI cuantizado e imprimir o guardar PDF.
  - **Metrónomo al grabar** con el teclado (tempo y compás; el primer compás es de cuenta).
  - Cuadrícula del archivo realineada cuando viene corrida: Still learning pasó de tresillos falsos a negras y corcheas.
- Pruebas:
  - 13 pruebas de `notation`:
    - Tempo a ±3 %.
    - Tresillos solo donde encajan.
    - Ligadura en la barra.
    - El pedal alarga la nota escrita.
    - Cambio de pedal.
    - Armaduras de re mayor y la menor.
    - MusicXML bien formado.
    - Cuadrícula corrida.
    - Compases vacíos del comienzo.
  - Playwright `partitura.spec.ts`: un MIDI de 5 notas se escribe y el MusicXML trae las 5.
  - Local: Consuelo y Still learning se dibujan en 2 a 9 s, y el cursor avanza al reproducir (`scripts/local/score-check.mjs`, `cursor-check.mjs`).
- Probado por Jacobo: pendiente. Tiene que juzgar si la partitura se ve como una que él tocaría.
  - Still learning: negras y acordes en 3/4, con pedal.
  - Consuelo: tocada con rubato; el ritmo sale aproximado.
  - Grabar algo nuevo con el metrónomo y mirar su partitura.
- Pendiente para la próxima: fase 7 (tutoriales y práctica).
- Pedidos del usuario no atendidos:
  - Varias voces por pentagrama: hoy, una sola voz.
  - beat_this: se dejó para después (ADR-016).

---

### 2026-11-17 · Fase 5 (continuación) · Piano con pedal, micrófono en vivo y Mamut Herd
- Hecho:
  - **Transkun V2 como "Piano con pedal" (ADR-015).**
    - En 30 s de Consuelo, contra su MIDI: F1 99 % en el navegador, igual que el original en Python.
    - Kong (ADR-014) daba 65 % y Basic Pitch 54 %.
    - Red y cabezas en ONNX; espectro y decodificación portados a TypeScript, con pruebas contra Python.
    - Se quitó Kong.
  - **Micrófono en vivo:** las notas suben mientras se toca, con ~1 s de retraso (IA rápida por bloques). Al detener, el modelo elegido repasa todo.
  - Las grabaciones del micrófono quedan como "Grabación de audio N", con su audio, en "Tus grabaciones".
  - **Panel del estudio ordenado** en bloques:
    - Grabar, Tus grabaciones, Abrir y Con esta pieza.
    - Aviso de avance fijo arriba.
    - Íconos de origen en cada grabación.
    - "Ver todas" cuando hay muchas.
  - **Grabar con el teclado y a la vez el sonido con el micrófono** (interruptor).
    - En desarrollo, "Guardar para pruebas" deja el MIDI y el audio en `fixtures/jacobo/pares/`.
  - **Guardar MIDI**: cualquier pieza a .mid tipo 1, con tempo, compás, una pista por mano y pedales CC64/66/67.
  - **Sustain sin pedal** (como el botón SUSTAIN del PSR-E343): corto, medio o largo; limitador para que no sature.
  - **Mamut Herd** (P20):
    - Sello en el pie de la página de inicio y de la app.
    - Pantalla "Acerca de" (`/acerca`) con contacto y créditos.
    - © 2026 Mamut Herd.
    - El enlace va al correo de la empresa, por ahora.
  - **BUG-001:** la sincronía de "Mi audio" y del video tenía el desfase con el signo al revés.
  - **CI rojo desde la fase 5:** pnpm bloqueaba los scripts de instalación de core-js y protobufjs. Ya se ignoran.
- Pruebas:
  - lint, typecheck y pruebas unitarias en verde.
  - 14/14 de Playwright con las cabeceras COOP/COEP.
  - Transkun en el navegador (`scripts/local/piano-check.mjs`): F1 99 % contra el MIDI.
  - Micrófono en vivo con un micrófono simulado (15 s de Consuelo): notas en cada bloque.
  - Grabación de audio: se guarda, se recarga y vuelve con su audio.
- Probado por Jacobo:
  - Basic Pitch con micrófono: confundía el ventilador y se le escapaban notas.
  - Kong: mejor, pero metía notas.
  - Con pedal pisado, las notas se veían larguísimas. Con Transkun el final es el soltar de la tecla.
- Pendiente de prueba de Jacobo:
  - Transkun con su piano, idealmente con "Grabar también el sonido" y "Guardar para pruebas" para medirlo.
  - Micrófono en vivo.
  - Sustain sin pedal.
  - Revisar que "Mi audio" ahora suena sincronizado (BUG-001).
- Pendiente para la próxima:
  - Fase 6 (partitura): la duración de las notas sale del ritmo, como pidió Jacobo.
  - P21: dónde publicar el modelo (~58 MB). Sin eso, en la web publicada solo está el modelo rápido.
- Pedidos del usuario no atendidos:
  - Instantáneo como el MIDI no se pudo: en su portátil el retraso mínimo es ~1 s, y el modelo preciso corre a ~0,2× tiempo real en el navegador. En la app de PC (nativo) debería ir cerca de 2× tiempo real.

### 2026-11-17 · Fase 5 · Audio a notas
- Hecho:
  - `packages/transcribe`: Basic Pitch (Spotify, Apache-2.0) con TensorFlow.js en un Web Worker. El modelo (900 KB) va empaquetado con la app y entra en la caché de la PWA, así que funciona sin conexión. Cancelar termina el worker de inmediato.
  - Sección "Audio a notas" en el Estudio: convertir un archivo (MP3, WAV, M4A, FLAC, OGG) o grabar con el micrófono. La pieza se abre con manos y dedos sugeridos, y el audio original queda como "Mi audio", sincronizado con desfase 0.
  - Umbrales ajustados con las grabaciones de Jacobo: ataque 0,6, cuadro 0,4, largo mínimo 8 cuadros. Quedan como parámetros de `transcribe()` para un control de sensibilidad más adelante.
  - Pedal y modelo de piano de ByteDance: quedan para después (ADR-013).
  - **BUG-001 arreglado** (commit aparte): la sincronía de "Mi audio" y del video usaba el desfase con el signo al revés. Apareció al medir la transcripción.
- Pruebas:
  - `pnpm lint`, `pnpm typecheck` y `pnpm test` en verde (133 pruebas).
  - Playwright `transcribir.spec.ts`: un WAV sintético (do, mi, sol) da exactamente esas 3 notas y abre la pieza (34 s; captura `test-results/capturas/transcribir-escritorio.png`).
  - F1 de ataques (misma tecla, ±50 ms) contra el MIDI de Jacobo, con `scripts/local/transcribe-f1.mjs`:

    | Pieza | Umbrales de Basic Pitch (0,5 / 0,3 / 5) | Umbrales elegidos (0,6 / 0,4 / 8) | Tiempo |
    |---|---|---|---|
    | Consuelo (138 s) | 54 % | **58 %** (precisión 61 %, exhaustividad 55 %) | 67 s |
    | Still learning (102 s) | 52 % | **61 %** (precisión 52 %, exhaustividad 72 %) | 34 s |

  - Análisis de errores (Consuelo):
    - No hay deriva entre el MP3 y el MIDI: −0,40 ± 0,02 s en todas las ventanas de 20 s.
    - Casi no hay errores de octava.
    - De las notas falsas, 2 de cada 3 son re-ataques de una tecla que ya suena. Un filtro para unirlas no mejoró la F1, así que no se agregó.
    - Para piano, el techo de Basic Pitch está cerca del 60 %. Un modelo especializado (ByteDance) es el paso siguiente si hace falta más.
- Probado por Jacobo: pendiente.
  - Convertir una grabación suya de piano (celular o MP3 sin MIDI) y decir si las notas sirven como punto de partida para editar.
  - Probar "Grabar con el micrófono".
  - Revisar que "Mi audio" ahora suene sincronizado con Consuelo y Still learning (BUG-001).
- Pendiente para la próxima: fase 6 (partitura).
- Pedidos del usuario no atendidos: ninguno.

### 2026-11-17 · Fase 4 · Manos y dedos
- Hecho:
  - `packages/practice`, con algoritmo propio (ADR-012):
    - Separación de manos por acordes, con costo de registro, continuidad, apertura máxima y cruce. Respeta lo que fija el usuario.
    - Digitación con Viterbi y las distancias de Parncutt et al. (1997), con reglas de pulgar y meñique en tecla negra, paso del pulgar y acordes. Tiene tamaño de mano (pequeña, mediana, grande) y los dedos fijados actúan como anclas.
  - Al abrir una toma sin manos (un MIDI de una pista o una toma en vivo), se asignan solas manos y dedos. "Deshacer" recupera la original.
  - Visualizador:
    - Número de dedo y nombre de la nota (Do, Re, Mi…) sobre cada nota, en texto de mapa de bits, con contraste automático.
    - Selección con borde ámbar y búsqueda de la nota bajo el cursor según el último cuadro.
  - Editor:
    - Con la pieza pausada, clic en una nota (Shift suma).
    - Barra con mano, dedo (o automático), mover, alargar o acortar, subir o bajar un semitono y borrar.
    - Atajos: I/D, 1–5, 0, flechas, Supr, Esc, Ctrl+Z y Ctrl+Y.
    - Deshacer y rehacer (50 pasos). Las ediciones de una toma guardada se guardan solas.
  - Ajustes, sección "Manos y dedos": interruptores de dedos y nombres, tamaño de mano y "Recalcular manos y dedos".
- Pruebas:
  - Practice 13, con las piezas de Jacobo: todas las notas con mano y dedo en menos de 1 s.
  - Edición: 9 pruebas. En total hay 135.
  - Captura con *Consuelo*: dedos y nombres visibles, selección y barra funcionando.
- Pendiente de Jacobo (prueba de la fase):
  - Revisar la digitación sugerida en 3 piezas que conozca y anotar aquí el porcentaje de notas que cambiaría.
  - Revisar si la separación de manos de *Consuelo* tiene sentido.
- Pedidos del usuario no atendidos: ninguno.

### 2026-11-17 · Fase 3 · Cámara, plantillas, exportar y publicar (v0.1)
- Hecho:
  - `packages/export`: MP4 (H.264 + AAC, o WebM VP9 + Opus si falta H.264, B-011) cuadro por cuadro con Mediabunny.
    - El piano se toca en un OfflineAudioContext por tramos de 5 s, con progreso y Cancelar inmediato.
    - Se puede exportar con el audio propio en vez del piano.
    - Se puede exportar con el video de la cámara: cada cuadro sale decodificado con `CanvasSink` en el instante exacto.
  - `packages/media`: sincronía audio ↔ MIDI con cromagrama más el afinado por ataques y una segunda opinión. Los umbrales se midieron con las grabaciones de Jacobo.
  - Audio propio (MP3/WAV): sincronía automática con aviso si no es la misma pieza, ajuste fino de ±500 ms, carril de onda, y reproducción y exportación con ese audio.
  - Video de las manos:
    - Importarlo, con sincronía por su sonido o ajuste manual de ±2 s.
    - Cámara en vivo con getUserMedia: se ve al tocar y se graba con la toma (MediaRecorder VP8). El desfase sale de performance.now y el video queda guardado con la toma en OPFS (MediaRef).
    - Calibración de teclas (primera, última y línea) sobre el video o sobre la cámara.
    - Plantillas: solo visualizador, cámara en recuadro, cámara arriba (las notas caen sobre las teclas reales) y fondo (video, desenfoque o color).
  - Visualizador:
    - Notas brillantes (degradado, borde y halo), haz de luz desde la tecla, chispas del color de la nota; brillo y chispas hasta 200 % (ADR-010).
    - Líneas de compás y pulso que caen, y LCD de compás y tempo (ADR-011).
  - Página principal (`/`):
    - Presentación con el visualizador en vivo de fondo y el título que cae letra por letra.
    - Qué es, cómo funciona, descargas (web activa; PC y Android en "Próximamente") y donaciones (P7 provisional).
    - Intro del logo una vez por sesión.
    - La app pasa a `/app` y el estudio a `/estudio`.
  - Apariciones animadas por tipo de elemento, visibles aunque el sistema tenga las animaciones apagadas (P19).
  - Publicación: `vercel.json` (Jacobo publica en Vercel); GitHub Pages queda como flujo manual. README para usuarios.
  - Arreglos encontrados en las pruebas:
    - El visualizador se congelaba al terminar la pieza (recursión en `Transport.now`).
    - Exportar fallaba con un pedal que nunca se suelta (release infinito).
    - El sonido se cortaba con 2.000 notas: polifonía de 64 voces.
    - La intro se trababa por la descarga del piano; el piano ahora se descarga después.
    - La cámara grababa vacío en VP9; se cambió a VP8.
- Pruebas:
  - Vitest: core 32, midi 22, render 26, audio 18, media 6, export 4 y web 5 (113 en total).
  - Lint y typecheck en verde; CI en verde.
  - Exportaciones de prueba con video (recuadro y cámara arriba), verificadas cuadro por cuadro.
  - Cámara simulada: graba y guarda en OPFS.
- Probado por Jacobo:
  - Exportó *Sorry I filed you* (3:35) en unos 2 minutos, más rápido que el tiempo real.
  - La sincronía MIDI + MP3 se probó con sus archivos: Consuelo +0,39 s y Still learning −0,89 s coinciden por dos métodos.
- Pendiente de Jacobo:
  - Publicar en Vercel.
  - Grabar un video de sus manos y probar la calibración y "Cámara arriba".
  - Probar en el celular Android con OTG una vez publicado (https).
  - Revisar la deriva de la sincronía de oído al final de una pieza.
  - P16 (rediseño de celular), P17 (OBS), P14 (logo).
- Pedidos del usuario no atendidos: ninguno de esta fase. El teclado realista sigue para el final, por decisión de Jacobo.

### 2026-11-16 · Fase 2 · Teclado en vivo, pedales y modo en vivo
- Hecho:
  - `packages/midi`, en vivo:
    - Adaptador Web MIDI: permiso explicado, lista de dispositivos y conexión y desconexión en caliente. Si Safari no tiene MIDI, se avisa (B-006).
    - Normalizador: B-001, B-003, B-004, B-005 y B-007.
    - Perfil del PSR-E343, que Windows muestra como "Digital Keyboard-1".
    - `Recorder`, que cierra las notas abiertas al parar (B-002).
  - `packages/audio`:
    - `LivePlayer`: sustain, sostenuto, una corda y repetición de tecla en vivo.
    - Polifonía máxima de 64 voces con robo de la voz más vieja; la prueba de 2.000 notas cortaba el sonido.
    - Al buscar o repetir una sección, se oyen las notas que ya sonaban (pedido de Jacobo).
  - `packages/render`:
    - Modo `rise`: en vivo, las notas nacen en la tecla y suben.
    - Fondo del tema, de color o transparente.
  - Estudio:
    - Conexión del teclado, que se reconecta sola si ya hay permiso.
    - Vista en vivo explícita: el indicador del teclado muestra el teclado limpio (pedido de Jacobo).
    - Grabar y Detener; tomas en IndexedDB que se pueden abrir, renombrar y borrar con confirmación.
    - Línea de tiempo con carriles (notas por mano y pedal): clic para buscar y arrastrar para repetir una sección. Estos dos puntos venían pendientes de la fase 1.
    - Botón de bocina para silenciar el piano de la app (B-009).
    - Ajustes visuales guardados entre sesiones.
  - `/en-vivo`: pantalla completa para OBS, con fondo verde, transparente o del tema y controles que se esconden solos.
  - `/celular`: vista Grabar de DESIGN §5, con Wake Lock al grabar (B-017). A la pantalla `/` se llega en el celular por el ancho.
- Pruebas: vitest core 27, midi 22, render 23 y audio 17 (89 en total); lint y typecheck en verde; CI verde en cada push.
- Probado por Jacobo (PSR-E343 por USB, Chrome en Windows, sin el controlador de Yamaha):
  - Lo reconoció de inmediato. Retraso tecla → luz "muy poco". El sonido no se siente con retraso.
  - Grabó, reprodujo y repitió secciones.
  - Pedal: no lo había encontrado; solo tiene sustain.
- Pendiente:
  - Prueba del sustain con el FC4/FC5.
  - P16: rediseñar la vista de celular, que a Jacobo no le gustó; se retoma al final.
  - P17: prueba en OBS.
  - P18: sostenuto y una corda con testers.
  - Probar en un celular Android real necesita https (fase 3, despliegue).
- Pedidos del usuario no atendidos: ninguno. Lo que pidió dejar para después está anotado en P16, P17 y P18.

### 2026-11-16 · Fase 1 · Visualizador desde un MIDI
- Hecho:
  - `packages/midi`: lector de .mid con `midi-file`. Maneja velocity 0, notas sin cerrar, repeticiones FIFO, tempo variable en cualquier pista, SMPTE, compás y armadura, y canal 10 como batería. Aplica a la pista del piano el pedal que viene en una pista aparte, y quita pistas duplicadas aunque una esté cuantizada (caso Nostalgia).
  - `packages/core`: rangos de 61, 76 y 88 teclas y ajuste automático (B-015).
  - `packages/render`, con PixiJS 8:
    - Geometría del teclado con las negras ubicadas por clase de nota (B-014).
    - Notas cayendo recortadas en la línea, teclas iluminadas, brillo, guías de octava y barra de pedal continua.
    - Chispas con semilla sin estado (B-012) y pools de objetos (B-013).
    - Temas Ámbar y Sala; colores por mano personalizables, que pueden ser iguales.
  - `packages/audio`: piano Salamander propio con Web Audio (ADR-009). Resuelve sustain, sostenuto, una corda y la repetición de una tecla. Descarga 5 capas una sola vez y las guarda en caché.
  - Pantalla Estudio:
    - Abrir MIDI o arrastrarlo; las piezas locales de Jacobo y una prueba de 2.000 notas.
    - Formato 16:9, 9:16 o 1:1; teclado Auto, 61, 76 u 88.
    - Panel de tema, notas, efectos y pedales.
    - Transporte con LCD, buscar, velocidad de 0,5× a 1,5× y botón para silenciar.
  - Animación de marca `/intro` y exportación a MP4 (`pnpm intro:mp4`), hecha por un agente.
- Pruebas: vitest de core 27, midi 14, render 22 y audio 11; las 4 piezas reales pasan. CI verde en cada push.
- Probado por Jacobo (Chrome, Windows): abrió sus MIDIs, se ve fluido, suena y "funciona todo correcto".
  - Arreglado a partir de su prueba: el lienzo salía en blanco por perderse el contexto WebGL en el doble montaje de desarrollo; el selector de color trababa la pantalla; el botón de sonido estaba en un lugar confuso.
- Pendiente:
  - "Repetir sección" y la línea de tiempo con carriles (MD, MI, pedal y video) pasan a la fase 2, porque ahí se graban las tomas.
  - Falta la cifra de fps con la prueba de 2.000 notas medida por Jacobo (el contador aparece al abrir esa prueba).
  - El teclado realista queda para el final.
  - P14 (detalles del logo) y P15 (espejo del piano).
- Pedidos del usuario no atendidos: "repetir sección" y "línea de tiempo con carriles" del prompt de la fase 1 no se hicieron todavía; se harán en la fase 2.

### 2026-11-16 · Fase 0 · Cimientos
- Hecho:
  - Kit descomprimido y commit inicial en `main`. Toda la fase va en la rama `f0/cimientos`. Git configurado solo para este repo (Jacobo, jjacobolalvarez34@gmail.com).
  - Monorepo pnpm + Turborepo: `apps/web` (Vite 8 + React 19 + PWA con `vite-plugin-pwa`) y `packages/{core,midi,render,audio,export,media,ui}`. `transcribe`, `notation`, `practice`, `apps/desktop` y `apps/mobile` son carpetas con un README de una línea.
  - `packages/core`: tipos copiados exactos de ARQUITECTURA, más utilidades sin DOM: `createNoteEvent`, `createTrack`, `createTake`, `sortNotes`, `sortPedals`, `validate*`, `PEDAL_CC`, `pedalKindFromCC`, `isPedalDown` y `pedalValueAt`. El modelo no cambió, así que no hace falta ADR.
  - `packages/ui`: tokens exactos de DESIGN §2, Martian Mono y Archivo empaquetadas con `@fontsource`, y los 9 componentes de §4 más `<Logo size variant>`. `Logo` acepta un tamaño fluido (`clamp()`) para que quepa a 390 px.
  - Página `/componentes`, armada como el lienzo de identidad: logo, color, tipografía y componentes.
  - `assets/brand/icon.svg` como favicon y como ícono de la PWA. Los PNG de 192 y 512 se generan con `pnpm brand:icons`. Íconos de la interfaz con `lucide-react`.
  - ESLint 10 + typescript-eslint, Prettier, TypeScript 6.0 `strict` + `noUncheckedIndexedAccess`, Vitest, Playwright (escritorio 1440 y celular 390) y CI en GitHub Actions.
  - Graphify: `graphify install --project` (skill, sección en CLAUDE.md y hooks en `.claude/settings.json`) y `graphify hook install` (post-commit, post-checkout y post-merge). Primer grafo AST: 567 nodos y 673 aristas. Falta la pasada semántica de los documentos con `/graphify .`, porque gasta tokens de IA.
  - Regla nueva: todo en D:. El store y la caché de pnpm, la caché de npm y los navegadores de Playwright quedaron configurados en D: (ver HERRAMIENTAS).
  - Fixtures: 4 piezas copiadas, sin mover nada, de `C:\Cakewalk Projects` a `fixtures/jacobo/` (MIDI y MP3). Quedan fuera de git hasta decidir P11.
- Pruebas:
  - `pnpm lint`: verde.
  - `pnpm typecheck`: 8/8 paquetes.
  - `pnpm test`: 22/22, con velocity 0, pedal intermedio, tempo variable y desorden.
  - `pnpm e2e`: 13 pasan y 1 se omite (toques de 44 px solo aplica en celular).
  - Contraste AA medido: el par más bajo es blanco sobre `--grabacion`, con 5,76:1.
  - Capturas en `test-results/capturas/componentes-{escritorio,celular}.png`.
- Probado por Jacobo: no aplica todavía (no hay MIDI). Pendiente: comparar `/componentes` con el lienzo de identidad.
- Notas técnicas:
  - TypeScript se queda en 6.0 porque typescript-eslint aún no soporta TS 7.
  - pnpm 12 agregó `minimumReleaseAgeExclude` para typescript-eslint 8.73.0, por ser una versión muy reciente.
  - Playwright corre con 1 worker en local porque la máquina se satura, y bloquea el service worker en las pruebas.
  - La primera corrida de e2e falló por 36 px de desborde del logo a 390 px. Se arregló.
- Pendiente para la próxima:
  - Decidir P12 (app de celular instalable, no web), que cambia ADR-001 y las fases 2 y 8.
  - Hacer push y abrir el PR cuando exista el remoto.
  - Hacer la pasada semántica de Graphify.
  - Agregar el aviso "Hay una versión nueva. Recargar" (B-016) en la fase 3.
- Pedidos del usuario no atendidos: ninguno de la Fase 0. No se hizo push porque el remoto de GitHub aún no existe (lo crea Jacobo).

### 2026-11-16 · Planeación
- Investigación, producto, identidad (C3 · Consola ámbar) y documentos iniciales listos en chat.
- Siguiente: Fase 0.
