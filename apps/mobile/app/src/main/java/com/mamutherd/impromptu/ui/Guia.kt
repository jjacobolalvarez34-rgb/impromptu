package com.mamutherd.impromptu.ui

import android.content.Context
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.boundsInRoot
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp

/** Un paso de la guía: qué parte de la pantalla ilumina y qué dice de ella. */
data class PasoGuia(val marca: String, val titulo: String, val texto: String)

/** Dónde está cada parte señalable de una pantalla. */
class Marcas {
    val lugares = mutableStateMapOf<String, Rect>()
}

/** Marca una parte de la pantalla para que la guía la pueda iluminar. */
fun Modifier.marcaGuia(marcas: Marcas, id: String) = onGloballyPositioned {
    val r = it.boundsInRoot()
    if (marcas.lugares[id] != r) marcas.lugares[id] = r
}

/**
 * Dónde va la tarjeta para no tapar lo que señala (misma idea que `lugar.ts` de la web): debajo,
 * encima, a la derecha o a la izquierda; si no cabe en ningún lado, abajo y centrada.
 */
fun lugarTarjeta(marca: Rect?, ancho: Int, alto: Int, pantallaAncho: Int, pantallaAlto: Int, aire: Int, orilla: Int): Pair<Int, Int> {
    val maxX = maxOf(orilla, pantallaAncho - ancho - orilla)
    val maxY = maxOf(orilla, pantallaAlto - alto - orilla)
    val abajoCentro = ((pantallaAncho - ancho) / 2).coerceIn(orilla, maxX) to maxY
    if (marca == null) return abajoCentro
    val centroX = (marca.center.x.toInt() - ancho / 2).coerceIn(orilla, maxX)
    val centroY = (marca.center.y.toInt() - alto / 2).coerceIn(orilla, maxY)
    val abajo = marca.bottom.toInt() + aire
    val arriba = marca.top.toInt() - aire - alto
    val derecha = marca.right.toInt() + aire
    val izquierda = marca.left.toInt() - aire - ancho
    return when {
        abajo <= maxY -> centroX to abajo
        arriba >= orilla -> centroX to arriba
        derecha <= maxX -> derecha to centroY
        izquierda >= orilla -> izquierda to centroY
        else -> abajoCentro
    }
}

/** Qué guías ya se vieron. "Ver la guía otra vez" (Ajustes) las olvida. */
object GuiasVistas {
    private fun prefs(c: Context) = c.getSharedPreferences("app", Context.MODE_PRIVATE)
    fun vista(c: Context, id: String) = prefs(c).getBoolean("guia-$id", false)
    fun marcar(c: Context, id: String) = prefs(c).edit().putBoolean("guia-$id", true).apply()
    fun olvidar(c: Context) = prefs(c).edit().remove("guia-inicio").remove("guia-pieza").apply()
}

/**
 * Guía de una pantalla (Jacobo, 2026-12-25): la primera vez va paso a paso iluminando cada botón
 * de verdad. No bloquea nada: lo que se ve debajo se puede tocar. Va encima de toda la pantalla.
 */
@Composable
fun GuiaPantalla(id: String, pasos: List<PasoGuia>, marcas: Marcas) {
    val context = LocalContext.current
    var abierta by remember(id) { mutableStateOf(!GuiasVistas.vista(context, id)) }
    var indice by rememberSaveable(id) { mutableIntStateOf(0) }
    if (!abierta || pasos.isEmpty()) return
    val cerrar = {
        GuiasVistas.marcar(context, id)
        abierta = false
    }
    BackHandler(onBack = cerrar)
    val i = indice.coerceIn(0, pasos.lastIndex)
    val paso = pasos[i]
    val ultimo = i == pasos.lastIndex
    // Una parte que quedó fuera de la pantalla mide cero: se explica sin señalar.
    val marca = marcas.lugares[paso.marca]?.takeIf { it.width > 1 && it.height > 1 }
    val x by animateFloatAsState(marca?.left ?: 0f, tween(220), label = "x")
    val y by animateFloatAsState(marca?.top ?: 0f, tween(220), label = "y")
    val w by animateFloatAsState(marca?.width ?: 0f, tween(220), label = "w")
    val h by animateFloatAsState(marca?.height ?: 0f, tween(220), label = "h")

    Box(Modifier.fillMaxSize().semantics { paneTitle = "Guía" }) {
        // Sin `pointerInput`: los toques pasan a lo de abajo.
        Canvas(Modifier.fillMaxSize()) {
            val sombra = Path().apply {
                fillType = PathFillType.EvenOdd
                addRect(Rect(Offset.Zero, size))
                if (marca != null) {
                    val aire = 4.dp.toPx()
                    addRoundRect(RoundRect(Rect(x - aire, y - aire, x + w + aire, y + h + aire), CornerRadius(6.dp.toPx())))
                }
            }
            drawPath(sombra, C3.TeclaOscuraBorde.copy(alpha = 0.66f))
            if (marca != null) {
                val aire = 4.dp.toPx()
                drawRoundRect(
                    C3.Ambar,
                    topLeft = Offset(x - aire, y - aire),
                    size = Size(w + aire * 2, h + aire * 2),
                    cornerRadius = CornerRadius(6.dp.toPx()),
                    style = Stroke(2.dp.toPx()),
                )
            }
        }
        Layout(
            content = { TarjetaGuia(paso, i, pasos.size, ultimo, { indice = i - 1 }, { if (ultimo) cerrar() else indice = i + 1 }, cerrar) },
            modifier = Modifier.fillMaxSize(),
        ) { medibles, c ->
            val orilla = 20.dp.roundToPx()
            val tarjeta = medibles.first().measure(
                Constraints(maxWidth = (c.maxWidth - orilla * 2).coerceAtLeast(0), maxHeight = (c.maxHeight - orilla * 2).coerceAtLeast(0)),
            )
            val (tx, ty) = lugarTarjeta(marca, tarjeta.width, tarjeta.height, c.maxWidth, c.maxHeight, 14.dp.roundToPx(), orilla)
            layout(c.maxWidth, c.maxHeight) { tarjeta.place(tx, ty) }
        }
    }
}

@Composable
private fun TarjetaGuia(paso: PasoGuia, i: Int, total: Int, ultimo: Boolean, atras: () -> Unit, sigue: () -> Unit, cerrar: () -> Unit) {
    Column(
        Modifier
            .widthIn(max = 340.dp)
            .clip(RoundedCornerShape(6.dp))
            .background(C3.Panel)
            .border(1.dp, C3.LcdBorde, RoundedCornerShape(6.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Etiqueta("${i + 1} de $total")
        Column(Modifier.semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite }) {
            Text(paso.titulo, style = Tipos.TituloPanel)
            Text(paso.texto, style = Tipos.Texto, modifier = Modifier.padding(top = 4.dp))
        }
        Row(
            Modifier.fillMaxWidth().padding(top = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.End),
        ) {
            if (i > 0) Tecla("Atrás", atras, altura = 44.dp) else Tecla("Saltar", cerrar, altura = 44.dp)
            Tecla(if (ultimo) "Listo" else "Siguiente", sigue, principal = true, altura = 44.dp)
        }
    }
}
