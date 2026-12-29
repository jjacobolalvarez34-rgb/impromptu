package com.mamutherd.impromptu

import androidx.compose.ui.geometry.Rect
import com.mamutherd.impromptu.datos.Nota
import com.mamutherd.impromptu.datos.Origen
import com.mamutherd.impromptu.datos.Pieza
import com.mamutherd.impromptu.datos.Smf
import com.mamutherd.impromptu.datos.TakeJson
import com.mamutherd.impromptu.datos.Tempo
import com.mamutherd.impromptu.ui.lugarTarjeta
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class GuiaYCompasTest {
    private val pieza = Pieza(
        id = "x",
        titulo = "Vals",
        creada = 0,
        origen = Origen.Midi,
        notas = listOf(Nota(60, 0.0, 0.5, 90)),
        pedales = emptyList(),
        compas = "6/8",
        tempos = listOf(Tempo(0.0, 112.0), Tempo(4.0, 90.0)),
    )

    @Test
    fun elCompasYElTempoDelMidiSeLeen() {
        // Pista con tempo 0x07A120 (120), compás 6/8 y una nota de una negra (480 ticks).
        val pista = byteArrayOf(
            0, 0xFF.toByte(), 0x51, 3, 0x07, 0xA1.toByte(), 0x20,
            0, 0xFF.toByte(), 0x58, 4, 6, 3, 36, 8,
            0, 0x90.toByte(), 60, 90,
            0x83.toByte(), 0x60, 0x80.toByte(), 60, 0,
            0, 0xFF.toByte(), 0x2F, 0,
        )
        val cabeza = "MThd".toByteArray() + byteArrayOf(0, 0, 0, 6, 0, 0, 0, 1, 1, 0xE0.toByte())
        val leido = Smf.leer(cabeza + "MTrk".toByteArray() + byteArrayOf(0, 0, 0, pista.size.toByte()) + pista)
        assertEquals("6/8", leido.compas)
        assertEquals(listOf(Tempo(0.0, 120.0)), leido.tempos)
        assertEquals(0.5, leido.notas.single().fin, 0.001)
    }

    @Test
    fun elCompasYElTempoSeGuardanYViajanALaNube() {
        assertEquals(pieza, Pieza.deJson(JSONObject(pieza.aJson().toString())))
        val take = TakeJson.deTake(pieza, null)
        assertEquals(6, take.getJSONArray("timeSignature").getInt(0))
        val vuelta = TakeJson.dePieza(JSONObject(take.toString()))
        assertEquals("6/8", vuelta.compas)
        assertEquals(pieza.tempos, vuelta.tempos)
    }

    @Test
    fun unaPiezaViejaSinCompasSigueAbriendo() {
        val vieja = pieza.copy(compas = null, tempos = emptyList())
        val json = vieja.aJson()
        assertTrue(!json.has("compas") && !json.has("tempos"))
        assertEquals(vieja, Pieza.deJson(JSONObject(json.toString())))
    }

    @Test
    fun laTarjetaDeLaGuiaNoTapaLoQueSenala() {
        val ancho = 900
        val alto = 500
        for ((w, h) in listOf(1080 to 2340, 2340 to 1080)) {
            val marcas = listOf(
                Rect(40f, 200f, w - 40f, 320f),
                Rect(40f, h - 200f, 300f, h - 80f),
                Rect(w - 200f, 40f, w - 40f, 160f),
            )
            for (m in marcas) {
                val (x, y) = lugarTarjeta(m, ancho, alto, w, h, 40, 50)
                assertTrue(x >= 0 && y >= 0 && x + ancho <= w && y + alto <= h)
                val seTapan = x < m.right && x + ancho > m.left && y < m.bottom && y + alto > m.top
                assertTrue("tapa $m en ${w}x$h", !seTapan)
            }
        }
    }
}
