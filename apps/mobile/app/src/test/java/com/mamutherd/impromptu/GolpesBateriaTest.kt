package com.mamutherd.impromptu

import com.mamutherd.impromptu.instrumentos.Bateria
import com.mamutherd.impromptu.visual.GolpesBateria
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class GolpesBateriaTest {
    @Test
    fun cadaPiezaTieneSuSilueta() {
        val s = Bateria.PIEZAS.associate { it.id to GolpesBateria.silueta(it.id) }
        assertEquals(GolpesBateria.Silueta.Bombo, s["bombo"])
        assertEquals(GolpesBateria.Silueta.Hihat, s["hihat"])
        assertEquals(GolpesBateria.Silueta.Pedal, s["hihat-pie"])
        assertEquals(GolpesBateria.Silueta.Platillo, s["ride"])
        assertEquals(GolpesBateria.Silueta.Platillo, s["crash"])
        assertEquals(GolpesBateria.Silueta.Tambor, s["caja"])
    }

    @Test
    fun soloSeEnciendenAlSonar() {
        assertEquals(1f, GolpesBateria.luz(0.0), 0.001f)
        assertEquals(0f, GolpesBateria.luz(0.5), 0.001f)
        assertEquals(0f, GolpesBateria.luz(-0.5), 0.001f)
        assertTrue(GolpesBateria.luz(0.1) in 0.3f..0.9f)
    }

    @Test
    fun laFuerzaCambiaElTamano() {
        assertTrue(GolpesBateria.talla(20) < GolpesBateria.talla(80))
        assertEquals(1f, GolpesBateria.talla(127), 0.001f)
    }

    @Test
    fun mezclaColores() {
        assertEquals(0x102030, GolpesBateria.mezclar(0x102030, 0xFFFFFF, 0f))
        assertEquals(0xFFFFFF, GolpesBateria.mezclar(0x102030, 0xFFFFFF, 1f))
        assertEquals(0x808080, GolpesBateria.mezclar(0x000000, 0xFFFFFF, 0.5f))
    }
}
