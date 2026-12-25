package com.mamutherd.impromptu

import com.mamutherd.impromptu.datos.Nota
import com.mamutherd.impromptu.instrumentos.Tecnicas
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** Pedido 56: las mismas reglas que la web para notas ligadas en la misma cuerda. */
class TecnicasTest {
    private fun n(inicio: Double, fin: Double, cuerda: Int, traste: Int, fuerza: Int = 90) =
        Nota(40 + traste, inicio, fin, fuerza, cuerda = cuerda, traste = traste)

    @Test
    fun hammerPullSlideYTapping() {
        assertEquals("hammer", Tecnicas.marcar(listOf(n(0.0, 0.3, 1, 5), n(0.3, 0.6, 1, 7, 60)))[1].tecnica)
        assertEquals("pull", Tecnicas.marcar(listOf(n(0.0, 0.3, 1, 7), n(0.31, 0.6, 1, 5, 60)))[1].tecnica)
        assertEquals("slide-abajo", Tecnicas.marcar(listOf(n(0.0, 0.5, 3, 9), n(0.52, 1.0, 3, 5, 60)))[1].tecnica)
        assertEquals("tap", Tecnicas.marcar(listOf(n(0.0, 0.2, 1, 5), n(0.2, 0.4, 1, 12)))[1].tecnica)
    }

    @Test
    fun separadasOPicadasNoSonTecnica() {
        assertNull(Tecnicas.marcar(listOf(n(0.0, 0.3, 1, 5), n(0.6, 0.9, 1, 7, 50)))[1].tecnica)
        assertNull(Tecnicas.marcar(listOf(n(0.0, 0.3, 1, 5), n(0.3, 0.6, 1, 7)))[1].tecnica)
        assertNull(Tecnicas.marcar(listOf(n(0.0, 0.3, 1, 5), n(0.3, 0.6, 2, 7, 50)))[1].tecnica)
    }

    @Test
    fun riffPulsadoNoEsTecnica() {
        val riff = listOf(2, 5, 2, 7, 5).mapIndexed { i, f -> n(i * 0.2, i * 0.2 + 0.19, 1, f) }
        assertEquals(List(5) { null }, Tecnicas.marcar(riff).map { it.tecnica })
        val tap = listOf(5, 10, 5).mapIndexed { i, f -> n(i * 0.1, i * 0.1 + 0.1, 1, f) }
        assertEquals("tap", Tecnicas.marcar(tap)[1].tecnica)
    }

    @Test
    fun haciaODesdeLaCuerdaAlAireNoHaySlide() {
        assertNull(Tecnicas.marcar(listOf(n(0.0, 0.5, 3, 4), n(0.52, 1.0, 3, 0)))[1].tecnica)
        assertNull(Tecnicas.marcar(listOf(n(0.0, 0.5, 3, 0), n(0.52, 1.0, 3, 4)))[1].tecnica)
        assertEquals("pull", Tecnicas.marcar(listOf(n(0.0, 0.5, 3, 4), n(0.52, 1.0, 3, 0, 60)))[1].tecnica)
    }
}
