package com.mamutherd.impromptu.pantallas

import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.mamutherd.impromptu.Impromptu
import com.mamutherd.impromptu.instrumentos.Instrumento
import com.mamutherd.impromptu.Navegador
import com.mamutherd.impromptu.Pantalla
import com.mamutherd.impromptu.datos.Smf
import com.mamutherd.impromptu.datos.formatoTiempo
import com.mamutherd.impromptu.ui.C3
import com.mamutherd.impromptu.ui.Chip
import com.mamutherd.impromptu.ui.Icono
import com.mamutherd.impromptu.ui.Iconos
import com.mamutherd.impromptu.ui.GuiaPantalla
import com.mamutherd.impromptu.ui.Lcd
import com.mamutherd.impromptu.ui.Marcas
import com.mamutherd.impromptu.ui.PasoGuia
import com.mamutherd.impromptu.ui.marcaGuia
import com.mamutherd.impromptu.ui.Tecla
import com.mamutherd.impromptu.ui.Tipos
import com.mamutherd.impromptu.visual.Renderizador
import com.mamutherd.impromptu.visual.EstiloNota
import com.mamutherd.impromptu.visual.PALETAS
import com.mamutherd.impromptu.ui.Etiqueta
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.fillMaxHeight

/** Lienzo que se redibuja en cada cuadro de la pantalla (60 fps), sin recomponer nada. */
@Composable
fun Lienzo(modifier: Modifier, dibujo: (android.graphics.Canvas, Float, Float) -> Unit) {
    var cuadro by remember { mutableLongStateOf(0L) }
    LaunchedEffect(Unit) { while (true) withFrameNanos { cuadro = it } }
    Canvas(modifier) {
        cuadro.let { }
        drawIntoCanvas { dibujo(it.nativeCanvas, size.width, size.height) }
    }
}

/** La pieza en horizontal: notas cayendo, transporte, partitura, video y MIDI. */
@Composable
fun PiezaPantalla(id: String, nav: Navegador) {
    val pieza = Impromptu.piezas.buscar(id)
    if (pieza == null) {
        LaunchedEffect(Unit) { nav.volver() }
        return
    }
    val context = LocalContext.current
    val motor = Impromptu.motor
    val renderizador = remember { Renderizador() }
    val rango = remember(pieza) { pieza.rango() }
    var opciones by remember(pieza) { mutableStateOf(Impromptu.opcionesVista(pieza.instr)) }
    // Pedido 59: el diseño de las notas se cambia desde la misma pieza.
    var diseno by remember { mutableStateOf(false) }
    var tocando by remember { mutableStateOf(false) }
    var tiempo by remember { mutableDoubleStateOf(0.0) }
    var velocidad by remember { mutableDoubleStateOf(1.0) }
    var controles by remember { mutableStateOf(true) }
    val marcas = remember { Marcas() }

    DisposableEffect(pieza) {
        val ficha = motor?.cargar(pieza)
        onDispose { if (ficha != null) motor.soltar(ficha) }
    }
    // Tiempo de la interfaz (LCD y barra): unas 15 veces por segundo basta.
    LaunchedEffect(motor) {
        while (true) {
            withFrameNanos { }
            if (motor != null) {
                tiempo = motor.posicionVisible
                tocando = motor.reproduciendo
            }
            kotlinx.coroutines.delay(60)
        }
    }
    val guardarMidi = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("audio/midi")) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        runCatching { context.contentResolver.openOutputStream(uri)!!.use { it.write(Smf.escribir(pieza)) } }
            .onSuccess { Toast.makeText(context, "MIDI guardado.", Toast.LENGTH_SHORT).show() }
            .onFailure { Toast.makeText(context, "No se pudo guardar el MIDI.", Toast.LENGTH_LONG).show() }
    }

    Box(Modifier.fillMaxSize().background(C3.FondoVisualizador)) {
        Lienzo(
            Modifier
                .fillMaxSize()
                .semantics { contentDescription = "Notas cayendo de ${pieza.titulo}" }
                .pointerInput(Unit) { detectTapGestures { controles = !controles } },
        ) { c, w, h ->
            renderizador.dibujar(c, w, h, pieza.notas, pieza.pedales, motor?.posicionVisible ?: tiempo, rango, op = opciones)
        }
        if (controles) {
            Row(
                Modifier
                    .fillMaxWidth()
                    .background(C3.Carbon.copy(alpha = 0.88f))
                    .windowInsetsPadding(WindowInsets.safeDrawing)
                    .padding(horizontal = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                BotonIcono(Iconos.Volver, "Volver", { nav.volver() })
                Text(pieza.titulo, style = Tipos.TituloPanel, maxLines = 1, modifier = Modifier.weight(1f).padding(start = 4.dp))
                Tecla(when (pieza.instr) { Instrumento.Guitarra, Instrumento.Bajo -> "Tablatura"; else -> "Partitura" }, { motor?.pausar(); nav.ir(Pantalla.Partitura(id)) }, Modifier.marcaGuia(marcas, "partitura"), altura = 40.dp, icono = { Icono(Iconos.Partitura, null, tamano = 18.dp) })
                Box(Modifier.width(8.dp))
                Tecla("Video", { motor?.pausar(); nav.ir(Pantalla.Exportar(id)) }, Modifier.marcaGuia(marcas, "video"), altura = 40.dp, icono = { Icono(Iconos.Video, null, tamano = 18.dp) })
                Box(Modifier.width(8.dp))
                Tecla("MIDI", { guardarMidi.launch("${pieza.titulo}.mid") }, altura = 40.dp, icono = { Icono(Iconos.Descargar, null, tamano = 18.dp) })
                if (pieza.instr == Instrumento.Piano) {
                    Box(Modifier.width(8.dp))
                    Tecla("Diseño", { diseno = !diseno }, Modifier.marcaGuia(marcas, "diseno"), altura = 40.dp, icono = { Icono(Iconos.Editar, null, tamano = 18.dp) })
                }
            }
            Column(
                Modifier
                    .align(Alignment.BottomCenter)
                    .fillMaxWidth()
                    .background(C3.Carbon.copy(alpha = 0.88f))
                    .windowInsetsPadding(WindowInsets.safeDrawing)
                    .padding(horizontal = 12.dp, vertical = 6.dp),
            ) {
                if (motor == null) {
                    Text("Sin sonido: instala el piano en Ajustes para escuchar y reproducir.", style = Tipos.Secundario)
                }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Tecla(
                        "",
                        { motor?.buscar(0.0) },
                        altura = 44.dp,
                        habilitada = motor != null,
                        descripcion = "Al comienzo",
                        icono = { Icono(Iconos.Inicio, null, tamano = 18.dp) },
                    )
                    Tecla(
                        if (tocando) "Pausa" else "Tocar",
                        { if (tocando) motor?.pausar() else motor?.tocar() },
                        Modifier.marcaGuia(marcas, "tocar"),
                        principal = true,
                        habilitada = motor != null,
                        altura = 44.dp,
                        icono = { Icono(if (tocando) Iconos.Pausa else Iconos.Tocar, null, color = C3.Carbon, tamano = 18.dp) },
                    )
                    Lcd("${formatoTiempo(tiempo)} / ${formatoTiempo(pieza.duracion)}", tamano = 13)
                    BarraTiempo(tiempo, pieza.duracion, Modifier.weight(1f).marcaGuia(marcas, "barra")) { motor?.buscar(it); tiempo = it }
                    Row(Modifier.marcaGuia(marcas, "velocidad"), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        for (v in listOf(0.5, 0.75, 1.0)) {
                            Chip("${(v * 100).toInt()}%", velocidad == v, { velocidad = v; motor?.velocidad = v })
                        }
                    }
                }
            }
        }
        if (diseno) {
            PanelDiseno(
                opciones,
                Modifier.align(Alignment.CenterEnd),
                alCambiar = { estilo, der, izq ->
                    Impromptu.guardarDiseno(estilo, der, izq, opciones.redondeo)
                    opciones = Impromptu.opcionesVista(pieza.instr)
                },
                alCerrar = { diseno = false },
            )
        }
        GuiaPantalla("pieza", guiaPieza(pieza.instr), marcas)
    }
}

/** Guía de la pieza: solo habla de lo que ese instrumento tiene. */
private fun guiaPieza(i: Instrumento) = buildList {
    add(PasoGuia("tocar", "Tócala", "La pieza suena y las notas caen. Toca la pantalla para esconder los botones y verla completa."))
    add(PasoGuia("barra", "Ir a un momento", "Toca la barra o arrástrala para saltar a otra parte."))
    add(PasoGuia("velocidad", "Más lento", "Baja la velocidad para estudiar un pasaje difícil. El tono no cambia."))
    if (i.cuerdas) add(PasoGuia("partitura", "La tablatura", "Se escribe sola, con cuerda y traste. Toca una nota para corregirla."))
    else add(PasoGuia("partitura", "La partitura", "Se escribe sola. Toca una nota para corregirla y compártela con otras apps."))
    add(PasoGuia("video", "Haz tu video", "Horizontal o vertical, listo para tus redes. Queda en la galería del celular."))
    if (i == Instrumento.Piano) add(PasoGuia("diseno", "Dale tu estilo", "Cambia la forma de las notas y el color de cada mano. El video sale igual."))
}

/** Barra de tiempo: tocar o arrastrar para ir a ese punto. */
@Composable
fun BarraTiempo(tiempo: Double, duracion: Double, modifier: Modifier = Modifier, alBuscar: (Double) -> Unit) {
    Canvas(
        modifier
            .height(44.dp)
            .semantics { contentDescription = "Posición ${formatoTiempo(tiempo)} de ${formatoTiempo(duracion)}" }
            .pointerInput(duracion) {
                detectTapGestures { alBuscar((it.x / size.width).coerceIn(0f, 1f) * duracion) }
            }
            .pointerInput(duracion) {
                detectHorizontalDragGestures { change, _ ->
                    alBuscar((change.position.x / size.width).coerceIn(0f, 1f) * duracion)
                }
            },
    ) {
        val y = size.height / 2
        val p = if (duracion > 0) (tiempo / duracion).toFloat().coerceIn(0f, 1f) else 0f
        drawRect(C3.Linea, topLeft = Offset(0f, y - 2), size = Size(size.width, 4f))
        drawRect(C3.Ambar, topLeft = Offset(0f, y - 2), size = Size(size.width * p, 4f))
        drawRect(C3.Chasis, topLeft = Offset(size.width * p - 4, y - 12), size = Size(8f, 24f))
    }
}

/**
 * Pedido 59 (Jacobo): después de grabar no se veía dónde cambiar el diseño. Aquí, en la misma
 * pieza: el estilo de las notas (los de la web) y los colores listos. Vale también para el video.
 */
@Composable
private fun PanelDiseno(
    op: Renderizador.Opciones,
    modifier: Modifier,
    alCambiar: (EstiloNota, Int, Int) -> Unit,
    alCerrar: () -> Unit,
) {
    Column(
        modifier
            .fillMaxHeight()
            .width(300.dp)
            .background(C3.Carbon.copy(alpha = 0.95f))
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .verticalScroll(rememberScrollState())
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Diseño", style = Tipos.TituloPanel, modifier = Modifier.weight(1f))
            BotonIcono(Iconos.Cerrar, "Cerrar el diseño", alCerrar)
        }
        Etiqueta("Estilo de las notas")
        for (fila in EstiloNota.entries.chunked(3)) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                for (e in fila) {
                    Chip(e.texto, op.estilo == e, { alCambiar(e, op.colorDerecha, op.colorIzquierda) }, Modifier.weight(1f))
                }
                repeat(3 - fila.size) { Box(Modifier.weight(1f)) }
            }
        }
        Etiqueta("Colores", Modifier.padding(top = 8.dp))
        for (fila in PALETAS.chunked(3)) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                for (p in fila) {
                    val elegida = op.colorDerecha == p.derecha && op.colorIzquierda == p.izquierda
                    Chip(p.nombre, elegida, { alCambiar(op.estilo, p.derecha, p.izquierda) }, Modifier.weight(1f))
                }
            }
        }
        // Pedido 65: un color exacto con números de tono, saturación y luz (H, S, L).
        Etiqueta("Color propio", Modifier.padding(top = 8.dp))
        ColorConNumeros("Mano derecha", op.colorDerecha) { alCambiar(op.estilo, it, op.colorIzquierda) }
        ColorConNumeros("Mano izquierda", op.colorIzquierda) { alCambiar(op.estilo, op.colorDerecha, it) }
        if (op.estilo == EstiloNota.Claro) {
            Text("Claro trae su fondo gris y teclas en rojo (derecha) y azul (izquierda).", style = Tipos.Secundario)
        }
        Text("También se usa al exportar el video.", style = Tipos.Secundario, modifier = Modifier.padding(top = 6.dp))
    }
}

/** Un color con tres barras numeradas: tono (0–360), saturación y luz (0–100). */
@Composable
private fun ColorConNumeros(nombre: String, color: Int, alCambiar: (Int) -> Unit) {
    val hsl = FloatArray(3).also { androidx.core.graphics.ColorUtils.colorToHSL(color, it) }
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(top = 4.dp)) {
        Box(
            Modifier
                .width(18.dp)
                .height(18.dp)
                .background(androidx.compose.ui.graphics.Color(color)),
        )
        Text(nombre, style = Tipos.Texto, modifier = Modifier.padding(start = 8.dp))
    }
    val partes = listOf(Triple("H", 360f, hsl[0]), Triple("S", 100f, hsl[1] * 100f), Triple("L", 100f, hsl[2] * 100f))
    for ((i, parte) in partes.withIndex()) {
        val (letra, maximo, valor) = parte
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(letra, style = Tipos.Etiqueta, modifier = Modifier.width(16.dp))
            androidx.compose.material3.Slider(
                value = valor.coerceIn(0f, maximo),
                onValueChange = { v ->
                    val nuevo = hsl.copyOf()
                    nuevo[i] = if (i == 0) v else v / 100f
                    alCambiar(androidx.core.graphics.ColorUtils.HSLToColor(nuevo))
                },
                valueRange = 0f..maximo,
                modifier = Modifier
                    .weight(1f)
                    .semantics { contentDescription = "${if (i == 0) "Tono" else if (i == 1) "Saturación" else "Luz"} de $nombre" },
            )
            Text("${valor.toInt()}", style = Tipos.Mono, modifier = Modifier.width(36.dp).padding(start = 6.dp))
        }
    }
}
