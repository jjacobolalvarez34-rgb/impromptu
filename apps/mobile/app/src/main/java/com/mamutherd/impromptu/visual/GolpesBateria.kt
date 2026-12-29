package com.mamutherd.impromptu.visual

import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Los golpes de batería que caen, como `packages/render/src/bateria-plana.ts`: cada uno con la
 * silueta de su pieza y cuerpo mate; solo se enciende cuando está por sonar.
 */
object GolpesBateria {
    enum class Silueta(val ancho: Float) { Tambor(0.6f), Platillo(0.78f), Hihat(0.68f), Bombo(0.84f), Pedal(0.38f) }

    fun silueta(id: String): Silueta = when (id) {
        "hihat-pie" -> Silueta.Pedal
        "bombo" -> Silueta.Bombo
        "hihat" -> Silueta.Hihat
        "ride", "crash" -> Silueta.Platillo
        else -> Silueta.Tambor
    }

    private const val NEGRO = 0x0F0F0E
    private const val BLANCO = 0xFFFFFF

    /** Mezcla dos colores RGB: 0 = `a`, 1 = `b`. */
    fun mezclar(a: Int, b: Int, k: Float): Int {
        fun canal(d: Int): Int {
            val x = (a shr d) and 255
            return (x + (((b shr d) and 255) - x) * k).roundToInt() shl d
        }
        return canal(16) or canal(8) or canal(0)
    }

    /** Un golpe fantasma se ve chico; un acento, entero. */
    fun talla(fuerza: Int): Float = 0.62f + 0.38f * (fuerza / 110f).coerceIn(0f, 1f)

    /** Luz según lo que falta para sonar (o lo que hace que sonó), de 0 a 1. */
    fun luz(falta: Double): Float = max(0.0, 1 - abs(falta) / 0.35).let { (it * it).toFloat() }

    private val pinta = Paint(Paint.ANTI_ALIAS_FLAG)
    private val camino = Path()

    private fun color(rgb: Int, alfa: Float) {
        pinta.style = Paint.Style.FILL
        pinta.color = 0xFF000000.toInt() or rgb
        pinta.alpha = (255 * alfa).roundToInt().coerceIn(0, 255)
    }

    private fun poligono(c: Canvas, vararg p: Float) {
        camino.rewind()
        camino.moveTo(p[0], p[1])
        for (i in 2 until p.size step 2) camino.lineTo(p[i], p[i + 1])
        camino.close()
        c.drawPath(camino, pinta)
    }

    /** `v`: fuerza de 0 a 1; `luz`: cuánto se enciende al llegar. */
    fun dibujar(
        c: Canvas, id: String, x: Float, y: Float, w: Float, h: Float, tinte: Int,
        v: Float, luz: Float, abierto: Boolean, escala: Float,
    ) {
        val cx = x + w / 2
        val cy = y + h / 2
        val alfa = 0.6f + 0.4f * v
        val base = tinte and 0xFFFFFF
        val cuerpo = mezclar(base, NEGRO, (0.38f - 0.3f * luz - 0.14f * v).coerceAtLeast(0f))
        val sombra = mezclar(base, NEGRO, 0.74f - 0.3f * luz)
        val filo = mezclar(base, BLANCO, 0.1f + 0.18f * v + 0.5f * luz)
        val fino = max(1f, 1.6f * escala)

        /** Platillo de lado: una lente con su filo y la campana arriba o abajo. */
        fun lente(cyL: Float, arriba: Boolean) {
            val s = if (arriba) -1 else 1
            val alto = h * 0.22f
            color(cuerpo, alfa)
            val cyC = cyL + s * alto * 0.7f
            c.drawOval(cx - w * 0.13f, cyC - h * 0.24f, cx + w * 0.13f, cyC + h * 0.24f, pinta)
            poligono(c, x, cyL, cx, cyL + s * alto * 1.5f, x + w, cyL, cx, cyL - s * alto * 0.7f)
            color(filo, alfa)
            c.drawRect(x, cyL - fino * 0.6f, x + w, cyL + fino * 0.6f, pinta)
        }

        when (silueta(id)) {
            Silueta.Platillo -> lente(cy + h * 0.12f, true)
            Silueta.Hihat -> {
                // Cerrado, los dos platos juntos; abierto, separados y con la varilla a la vista.
                val hueco = h * (if (abierto) 0.36f else 0.1f)
                if (abierto) {
                    color(filo, 0.8f * alfa)
                    c.drawRect(cx - fino / 2, cy - hueco, cx + fino / 2, cy + hueco, pinta)
                }
                lente(cy - hueco, true)
                lente(cy + hueco, false)
            }
            Silueta.Bombo -> {
                val k = min(h * 0.5f, w * 0.08f)
                fun barra(d: Float) = poligono(
                    c, x + k + d, y + d, x + w - k - d, y + d, x + w - d, cy,
                    x + w - k - d, y + h - d, x + k + d, y + h - d, x + d, cy,
                )
                color(sombra, alfa)
                barra(0f)
                color(cuerpo, alfa)
                barra(max(1f, h * 0.14f))
                color(filo, alfa)
                c.drawRect(x + k, y, x + w - k, y + fino, pinta)
                color(sombra, alfa)
                c.drawOval(cx - h * 0.42f, cy - h * 0.26f, cx + h * 0.42f, cy + h * 0.26f, pinta)
            }
            Silueta.Pedal -> {
                color(cuerpo, alfa)
                poligono(c, x + w * 0.14f, y, x + w * 0.86f, y, x + w, y + h, x, y + h)
                color(sombra, alfa)
                for (k in floatArrayOf(0.36f, 0.64f))
                    c.drawRect(x + w * 0.16f, y + h * k, x + w * 0.84f, y + h * k + max(1f, h * 0.08f), pinta)
                color(filo, alfa)
                c.drawRect(x + w * 0.14f, y, x + w * 0.86f, y + fino, pinta)
            }
            Silueta.Tambor -> {
                // Tambor visto de lado: casco, torres y los dos aros de metal.
                val aro = max(1.5f, h * 0.17f)
                val mete = max(1.5f, w * 0.035f)
                color(cuerpo, alfa)
                c.drawRect(x + mete, y + aro * 0.5f, x + w - mete, y + h - aro * 0.5f, pinta)
                color(sombra, 0.5f)
                c.drawRect(x + mete, cy, x + w - mete, y + h - aro * 0.5f, pinta)
                color(filo, 0.55f * alfa)
                for (k in floatArrayOf(0.22f, 0.5f, 0.78f))
                    c.drawRect(x + w * k - fino / 2, y + h * 0.28f, x + w * k + fino / 2, y + h * 0.72f, pinta)
                color(filo, alfa)
                c.drawRoundRect(x, y, x + w, y + aro, aro / 2, aro / 2, pinta)
                color(mezclar(filo, NEGRO, 0.35f), alfa)
                c.drawRoundRect(x, y + h - aro, x + w, y + h, aro / 2, aro / 2, pinta)
            }
        }
    }
}
