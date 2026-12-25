package com.mamutherd.impromptu.instrumentos

import com.mamutherd.impromptu.datos.Nota
import kotlin.math.abs

/**
 * Técnicas de guitarra y bajo (pedido 56), las mismas reglas que la web
 * (packages/core/src/tecnicas.ts). En el celular la IA no entrega la curva de afinación, así que
 * aquí se reconocen las de notas ligadas en la misma cuerda: slide, hammer-on, pull-off y tapping.
 */
object Tecnicas {
    /** Dos notas están ligadas si entre el fin de una y el inicio de la otra hay menos que esto (s). */
    const val LIGADO = 0.05

    /** Una nota ligada no se vuelve a pulsar: suena más suave que la de antes, al menos esto. */
    private const val SUAVE = 0.9

    /** Trastes que la izquierda no alcanza sin moverse: solo puede ser la otra mano. */
    private const val LEJOS = 7

    /** Símbolo de cada técnica, como en la tablatura. */
    val SIMBOLO = mapOf(
        "bend" to "b",
        "slide-arriba" to "/",
        "slide-abajo" to "\\",
        "hammer" to "h",
        "pull" to "p",
        "tap" to "t",
    )

    /** Marca las técnicas que se reconocen; las notas que ya traen una se respetan. */
    fun marcar(notas: List<Nota>): List<Nota> {
        val salida = notas.toMutableList()
        val porCuerda = salida.indices.filter { salida[it].cuerda != null && salida[it].traste != null }
            .groupBy { salida[it].cuerda!! }
        for (indices in porCuerda.values) {
            val orden = indices.sortedBy { salida[it].inicio }
            for (k in 1 until orden.size) {
                val a = salida[orden[k - 1]]
                val i = orden[k]
                val b = salida[i]
                if (b.tecnica != null) continue
                val hueco = b.inicio - a.fin
                if (abs(hueco) > LIGADO) continue
                val salto = b.traste!! - a.traste!!
                if (salto == 0) continue
                val sube = salto > 0
                // Hacia o desde la cuerda al aire no se puede deslizar: no hay dedo que arrastrar.
                val alAire = a.traste == 0 || b.traste == 0
                val suave = b.fuerza < a.fuerza * SUAVE
                // Un tapping de 5 o 6 trastes se suelta enseguida hacia donde estaba la izquierda.
                val c = orden.getOrNull(k + 1)?.let { salida[it] }
                val vuelve = c != null && abs(c.inicio - b.fin) <= LIGADO &&
                    b.traste - c.traste!! >= 3 && c.fuerza <= b.fuerza
                val tecnica = when {
                    // El tapping se suelta tirando de la cuerda: suena la que ya estaba pisada.
                    a.tecnica == "tap" && !sube -> "pull"
                    // Más fuerte que la anterior: se pulsó (la octava de una línea de bajo).
                    salto >= 5 -> if (b.fuerza <= a.fuerza && (salto >= LEJOS || vuelve)) "tap" else null
                    !alAire && abs(salto) >= 3 && suave -> if (sube) "slide-arriba" else "slide-abajo"
                    suave -> if (sube) "hammer" else "pull"
                    else -> null
                }
                if (tecnica != null) salida[i] = b.copy(tecnica = tecnica)
            }
        }
        return salida
    }
}
