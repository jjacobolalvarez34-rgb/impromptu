package com.mamutherd.impromptu.datos

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.FileProvider
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * Actualizador (Jacobo, 2026-12-20): al abrir la app mira el último release del repositorio en
 * GitHub. Si trae un APK más nuevo, el inicio ofrece "Actualizar ahora": la app lo baja con su
 * avance, comprueba su SHA-256 y abre el instalador, igual que la de PC. Android siempre pide
 * confirmar la instalación. Va firmado con la misma llave y se instala encima: las piezas quedan.
 */
object Actualizador {
    private const val ULTIMO = "https://api.github.com/repos/jjacobolalvarez34-rgb/impromptu/releases/latest"

    data class Version(val version: String, val apk: String, val pagina: String, val megas: Int, val sha256: String? = null)

    /** Cómo va la actualización, para el aviso del inicio. */
    sealed interface Estado {
        data object Quieto : Estado
        /** De 0 a 1. */
        data class Bajando(val avance: Float) : Estado
        /** Bajado y comprobado; falta que Android lo instale. */
        data class Listo(val apk: File) : Estado
        data class Fallo(val mensaje: String) : Estado
    }

    /** La versión nueva, si la hay. Compose redibuja el aviso al cambiar. */
    var nueva by mutableStateOf<Version?>(null)
        private set

    var estado by mutableStateOf<Estado>(Estado.Quieto)
        private set

    /** Resultado de "Buscar actualizaciones" en Ajustes (null mientras no se haya buscado a mano). */
    var respuesta by mutableStateOf<String?>(null)
        private set

    /** "Más tarde": no vuelve a salir hasta abrir la app otra vez. */
    fun descartar() {
        nueva = null
    }

    fun buscar(actual: String, alcance: CoroutineScope) {
        alcance.launch(Dispatchers.IO) {
            runCatching { ultimo(actual) }.getOrNull()?.let { nueva = it }
        }
    }

    /** "Buscar actualizaciones" de Ajustes: también dice si ya es la última o si no hay conexión. */
    fun buscarAMano(actual: String, alcance: CoroutineScope) {
        respuesta = "Buscando…"
        alcance.launch(Dispatchers.IO) {
            val r = runCatching { ultimo(actual) }
            r.getOrNull()?.let { nueva = it }
            respuesta = when {
                r.isFailure -> "No se pudo revisar si hay una versión nueva. Revisa tu conexión o prueba más tarde."
                r.getOrNull() == null -> "Ya tienes la última versión ($actual)."
                else -> null
            }
        }
    }

    /** Baja el APK a la caché de la app, comprueba que sea el publicado y abre el instalador. */
    fun actualizar(context: Context, alcance: CoroutineScope) {
        val v = nueva ?: return
        val app = context.applicationContext
        when (val e = estado) {
            is Estado.Bajando -> return
            is Estado.Listo -> if (e.apk.exists()) return instalar(app, e.apk)
            else -> Unit
        }
        estado = Estado.Bajando(0f)
        alcance.launch(Dispatchers.IO) {
            estado = runCatching { bajar(v, File(app.cacheDir, "actualizacion")) { estado = Estado.Bajando(it) } }
                .fold({ Estado.Listo(it) }, { Estado.Fallo(it.message ?: "Revisa tu conexión e inténtalo otra vez.") })
            (estado as? Estado.Listo)?.let { withContext(Dispatchers.Main) { instalar(app, it.apk) } }
        }
    }

    private fun bajar(v: Version, carpeta: File, avance: (Float) -> Unit): File {
        carpeta.deleteRecursively()
        carpeta.mkdirs()
        val destino = File(carpeta, "Impromptu-${v.version.filter { it.isLetterOrDigit() || it == '.' }}.apk")
        val c = URL(v.apk).openConnection() as HttpURLConnection
        c.connectTimeout = 15_000
        c.readTimeout = 30_000
        c.setRequestProperty("User-Agent", "Impromptu")
        try {
            if (c.responseCode != 200) error("La descarga respondió ${c.responseCode}.")
            val total = c.contentLengthLong.takeIf { it > 0 } ?: (v.megas * 1_000_000L)
            c.inputStream.use { entra -> destino.outputStream().use { sale -> copiar(entra, sale, total, avance) } }
                .let { suma ->
                    if (v.sha256 != null && suma != v.sha256) {
                        destino.delete()
                        error("El archivo bajado no coincide con el publicado.")
                    }
                }
            return destino
        } finally {
            c.disconnect()
        }
    }

    /** Copia avisando el avance (cada 1 %) y devuelve el SHA-256 de lo copiado. */
    fun copiar(entra: java.io.InputStream, sale: java.io.OutputStream, total: Long, avance: (Float) -> Unit): String {
        val suma = MessageDigest.getInstance("SHA-256")
        val trozo = ByteArray(64 * 1024)
        var bajado = 0L
        var ultimo = -1
        while (true) {
            val n = entra.read(trozo)
            if (n < 0) break
            sale.write(trozo, 0, n)
            suma.update(trozo, 0, n)
            bajado += n
            val porciento = if (total > 0) (bajado * 100 / total).toInt().coerceAtMost(100) else 0
            if (porciento != ultimo) {
                ultimo = porciento
                avance(porciento / 100f)
            }
        }
        return suma.digest().joinToString("") { "%02x".format(it) }
    }

    /** Abre el instalador de Android; si falta el permiso, abre la pantalla donde se da. */
    private fun instalar(app: Context, apk: File) {
        val intento = if (app.packageManager.canRequestPackageInstalls()) {
            Intent(Intent.ACTION_VIEW)
                .setDataAndType(FileProvider.getUriForFile(app, "${app.packageName}.archivos", apk), "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        } else {
            Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${app.packageName}"))
        }
        runCatching { app.startActivity(intento.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
            .onFailure { estado = Estado.Fallo("Android no dejó abrir el instalador.") }
    }

    private fun ultimo(actual: String): Version? {
        val c = URL(ULTIMO).openConnection() as HttpURLConnection
        c.connectTimeout = 10_000
        c.readTimeout = 10_000
        c.setRequestProperty("Accept", "application/vnd.github+json")
        c.setRequestProperty("User-Agent", "Impromptu")
        try {
            // 404: aún no hay ningún release. Lo demás (GitHub caído o con demasiadas consultas) es un
            // fallo: antes decía "Ya tienes la última versión" sin haberlo podido mirar.
            if (c.responseCode == 404) return null
            if (c.responseCode != 200) error("GitHub respondió ${c.responseCode}.")
            return deRelease(JSONObject(c.inputStream.bufferedReader().readText()), actual)
        } finally {
            c.disconnect()
        }
    }

    /** Lee la respuesta de GitHub; null si no hay un APK más nuevo que `actual`. */
    fun deRelease(r: JSONObject, actual: String): Version? {
        if (r.optBoolean("draft") || r.optBoolean("prerelease")) return null
        val tag = r.optString("tag_name")
        if (!esMasNueva(tag, actual)) return null
        val assets = r.optJSONArray("assets") ?: return null
        for (i in 0 until assets.length()) {
            val a = assets.getJSONObject(i)
            if (a.optString("name").endsWith(".apk", ignoreCase = true)) {
                return Version(
                    version = tag.removePrefix("v").removePrefix("V"),
                    apk = a.optString("browser_download_url"),
                    pagina = r.optString("html_url"),
                    megas = (a.optLong("size") / 1_000_000).toInt(),
                    sha256 = a.optString("digest").takeIf { it.startsWith("sha256:") }?.removePrefix("sha256:"),
                )
            }
        }
        return null
    }
}

/** "v0.10.1" es más nueva que "0.9.3". Solo cuentan los tres primeros números. */
fun esMasNueva(candidata: String, actual: String): Boolean {
    fun partes(v: String) = v.trimStart('v', 'V').split('.', '-').take(3).map { it.toIntOrNull() ?: 0 }
    val a = partes(candidata)
    val b = partes(actual)
    for (i in 0 until 3) {
        val d = a.getOrElse(i) { 0 } - b.getOrElse(i) { 0 }
        if (d != 0) return d > 0
    }
    return false
}
