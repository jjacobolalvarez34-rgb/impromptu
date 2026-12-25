package com.mamutherd.impromptu

import com.mamutherd.impromptu.datos.Actualizador
import com.mamutherd.impromptu.datos.esMasNueva
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Actualizador: cuándo hay versión nueva y qué APK se ofrece. */
class ActualizadorTest {
    @Test
    fun comparaVersiones() {
        assertTrue(esMasNueva("v0.3.0", "0.2.0"))
        assertTrue(esMasNueva("v0.10.0", "0.9.9"))
        assertTrue(esMasNueva("1.0.0", "0.99.1"))
        assertFalse(esMasNueva("v0.2.0", "0.2.0"))
        assertFalse(esMasNueva("v0.1.9", "0.2.0"))
        assertFalse(esMasNueva("", "0.2.0"))
    }

    private fun release(tag: String, apk: Boolean = true, pre: Boolean = false): JSONObject {
        val assets = org.json.JSONArray()
        assets.put(JSONObject().put("name", "Impromptu-0.3.0-instalador.exe").put("size", 337_000_000).put("browser_download_url", "https://e/x.exe"))
        if (apk) assets.put(JSONObject().put("name", "Impromptu-0.3.0.apk").put("size", 116_280_029).put("digest", "sha256:abc123").put("browser_download_url", "https://e/x.apk"))
        return JSONObject()
            .put("tag_name", tag)
            .put("html_url", "https://github.com/x/y/releases/tag/$tag")
            .put("draft", false)
            .put("prerelease", pre)
            .put("assets", assets)
    }

    @Test
    fun ofreceElApkDeUnaVersionMasNueva() {
        val v = Actualizador.deRelease(release("v0.3.0"), "0.2.0")!!
        assertEquals("0.3.0", v.version)
        assertEquals("https://e/x.apk", v.apk)
        assertEquals(116, v.megas)
        assertEquals("abc123", v.sha256)
    }

    @Test
    fun copiaElApkConSuAvanceYSuSuma() {
        val datos = ByteArray(300_000) { (it % 251).toByte() }
        val sale = java.io.ByteArrayOutputStream()
        val avances = mutableListOf<Float>()
        val suma = Actualizador.copiar(datos.inputStream(), sale, datos.size.toLong()) { avances += it }
        assertTrue(datos.contentEquals(sale.toByteArray()))
        val esperada = java.security.MessageDigest.getInstance("SHA-256").digest(datos).joinToString("") { "%02x".format(it) }
        assertEquals(esperada, suma)
        assertEquals(1f, avances.last())
        assertEquals(avances.sorted(), avances)
    }

    @Test
    fun nadaSiEsLaMismaSinApkOEsDePrueba() {
        assertNull(Actualizador.deRelease(release("v0.2.0"), "0.2.0"))
        assertNull(Actualizador.deRelease(release("v0.3.0", apk = false), "0.2.0"))
        assertNull(Actualizador.deRelease(release("v0.3.0", pre = true), "0.2.0"))
    }
}
