package com.mamutherd.impromptu.datos

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.time.Instant

/**
 * Cuenta y nube (pedido 69, ADR-020): la misma cuenta y la misma tabla `piezas` que la web.
 * Llamadas HTTP directas a Supabase (sin librería nueva). En la nube cada pieza se guarda en
 * el formato de la web (`Take`); aquí se traduce a [Pieza] y de vuelta con [TakeJson].
 *
 * Regla de oro, igual que `apps/web/src/cuenta/plan.ts`: nunca se pierde una pieza del
 * celular. Sin cuenta, todo sigue como antes.
 */
class Nube(context: Context, private val piezas: Piezas, private val alcance: CoroutineScope) {
    private val prefs = context.getSharedPreferences("nube", Context.MODE_PRIVATE)
    /** La Take original de la nube de cada pieza, para no perder lo que el celular no maneja. */
    private val bases = File(context.filesDir, "nube").apply { mkdirs() }
    private val candado = Mutex()

    enum class Estado { Fuera, Codigo, Dentro }

    var estado by mutableStateOf(if (prefs.getString("refresh", null) != null) Estado.Dentro else Estado.Fuera)
        private set
    var correo by mutableStateOf(prefs.getString("correo", null))
        private set
    var sincronizando by mutableStateOf(false)
        private set
    var ultima by mutableStateOf(prefs.getLong("ultima", 0L).takeIf { it > 0 })
        private set
    var resumen by mutableStateOf<String?>(null)
        private set
    var error by mutableStateOf<String?>(null)
        private set

    init {
        piezas.alCambiar = { cambio ->
            if (estado == Estado.Dentro) alcance.launch(Dispatchers.IO) {
                runCatching {
                    when (cambio) {
                        is Piezas.Cambio.Guardada -> subir(listOf(cambio.pieza))
                        is Piezas.Cambio.Borrada -> marcarBorrada(cambio.id)
                    }
                }.onFailure { error = traducir(it.message) }
            }
        }
        if (estado == Estado.Dentro) alcance.launch { sincronizar() }
    }

    suspend fun pedirCodigo(texto: String) = withContext(Dispatchers.IO) {
        error = null
        val c = texto.trim()
        runCatching { pedir("POST", "/auth/v1/otp", JSONObject().put("email", c).put("create_user", true), sesion = false) }
            .onSuccess {
                correo = c
                estado = Estado.Codigo
            }
            .onFailure { error = traducir(it.message) }
    }

    suspend fun entrar(codigo: String) = withContext(Dispatchers.IO) {
        error = null
        val c = correo ?: return@withContext
        runCatching {
            val r = pedir(
                "POST", "/auth/v1/verify",
                JSONObject().put("type", "email").put("email", c).put("token", codigo.filter { it.isDigit() }),
                sesion = false,
            )
            guardarSesion(JSONObject(r))
        }.onSuccess {
            estado = Estado.Dentro
            sincronizar()
        }.onFailure { error = traducir(it.message) }
    }

    fun usarOtroCorreo() {
        estado = Estado.Fuera
        error = null
    }

    /** Salir no borra nada: las piezas se quedan en el celular y en la nube. */
    fun salir() {
        val token = prefs.getString("acceso", null)
        if (token != null) alcance.launch(Dispatchers.IO) { runCatching { pedir("POST", "/auth/v1/logout", null) } }
        prefs.edit().remove("acceso").remove("refresh").remove("vence").apply()
        estado = Estado.Fuera
        resumen = null
    }

    /** Junta las piezas del celular con las de la nube (ver [planear]). */
    suspend fun sincronizar() = withContext(Dispatchers.IO) {
        if (estado != Estado.Dentro) return@withContext
        if (!candado.tryLock()) return@withContext
        sincronizando = true
        error = null
        try {
            val remotas = JSONArray(pedir("GET", "/rest/v1/piezas?select=id,actualizado,borrado", null)).let { a ->
                List(a.length()) { i ->
                    val o = a.getJSONObject(i)
                    Remota(o.getString("id"), Instant.parse(normalizarFecha(o.getString("actualizado"))).toEpochMilli(), o.getBoolean("borrado"))
                }
            }
            val locales = piezas.lista.toList()
            val ya = prefs.getStringSet("sincronizadas", emptySet())!!.toMutableSet()
            val plan = planear(locales.map { Local(it.id, it.actualizada) }, remotas, ya)

            plan.subir.chunked(20).forEach { ids -> subir(ids.mapNotNull { piezas.buscar(it) }) }
            for (lote in plan.bajar.chunked(20)) {
                val filtro = URLEncoder.encode("in.(${lote.joinToString(",") { "\"$it\"" }})", "UTF-8")
                val a = JSONArray(pedir("GET", "/rest/v1/piezas?select=id,datos&id=$filtro", null))
                for (i in 0 until a.length()) {
                    val datos = a.getJSONObject(i).getJSONObject("datos")
                    val pieza = TakeJson.dePieza(datos)
                    File(bases, "${pieza.id}.json").writeText(datos.toString())
                    withContext(Dispatchers.Main) { piezas.guardarDeNube(pieza) }
                    ya.add(pieza.id)
                }
            }
            for (id in plan.quitarLocal) {
                withContext(Dispatchers.Main) { piezas.borrarDeNube(id) }
                File(bases, "$id.json").delete()
                ya.remove(id)
            }
            val ahora = System.currentTimeMillis()
            prefs.edit().putStringSet("sincronizadas", ya).putLong("ultima", ahora).apply()
            ultima = ahora
            resumen = resumir(plan)
        } catch (e: Exception) {
            error = traducir(e.message)
        } finally {
            sincronizando = false
            candado.unlock()
        }
    }

    private fun subir(lista: List<Pieza>) {
        if (lista.isEmpty()) return
        val filas = JSONArray()
        for (p in lista) {
            val base = File(bases, "${p.id}.json").takeIf { it.exists() }?.let { runCatching { JSONObject(it.readText()) }.getOrNull() }
            val take = TakeJson.deTake(p, base)
            filas.put(
                JSONObject()
                    .put("id", p.id)
                    .put("titulo", p.titulo)
                    .put("instrumento", p.instrumento)
                    .put("datos", take)
                    .put("creado", Instant.ofEpochMilli(p.creada).toString())
                    .put("actualizado", Instant.ofEpochMilli(p.actualizada).toString())
                    .put("borrado", false)
                    .put("origen", "celular"),
            )
        }
        pedir("POST", "/rest/v1/piezas?on_conflict=usuario,id", filas, prefer = "resolution=merge-duplicates,return=minimal")
        val ya = prefs.getStringSet("sincronizadas", emptySet())!!.toMutableSet()
        lista.forEach { ya.add(it.id) }
        prefs.edit().putStringSet("sincronizadas", ya).apply()
    }

    private fun marcarBorrada(id: String) {
        val filtro = URLEncoder.encode("eq.$id", "UTF-8")
        pedir(
            "PATCH", "/rest/v1/piezas?id=$filtro",
            JSONObject().put("borrado", true).put("actualizado", Instant.now().toString()),
            prefer = "return=minimal",
        )
        File(bases, "$id.json").delete()
    }

    // --- Sesión ---

    private fun guardarSesion(o: JSONObject) {
        prefs.edit()
            .putString("acceso", o.getString("access_token"))
            .putString("refresh", o.getString("refresh_token"))
            .putLong("vence", System.currentTimeMillis() + o.optLong("expires_in", 3600) * 1000)
            .putString("correo", o.optJSONObject("user")?.optString("email") ?: correo)
            .apply()
        correo = prefs.getString("correo", correo)
    }

    /** Token vigente; lo renueva si vence en menos de un minuto. */
    private fun token(): String {
        val vence = prefs.getLong("vence", 0)
        if (System.currentTimeMillis() > vence - 60_000) {
            val refresh = prefs.getString("refresh", null) ?: throw IllegalStateException("sin sesión")
            val r = pedir("POST", "/auth/v1/token?grant_type=refresh_token", JSONObject().put("refresh_token", refresh), sesion = false)
            guardarSesion(JSONObject(r))
        }
        return prefs.getString("acceso", null) ?: throw IllegalStateException("sin sesión")
    }

    private fun pedir(metodo: String, ruta: String, cuerpo: Any?, sesion: Boolean = true, prefer: String? = null): String {
        val c = URL(URL_NUBE + ruta).openConnection() as HttpURLConnection
        try {
            // En Android, HttpURLConnection (OkHttp por dentro) acepta PATCH.
            c.requestMethod = metodo
            c.connectTimeout = 15_000
            c.readTimeout = 30_000
            c.setRequestProperty("apikey", CLAVE_NUBE)
            c.setRequestProperty("Authorization", "Bearer ${if (sesion) token() else CLAVE_NUBE}")
            c.setRequestProperty("Accept", "application/json")
            prefer?.let { c.setRequestProperty("Prefer", it) }
            if (cuerpo != null) {
                c.doOutput = true
                c.setRequestProperty("Content-Type", "application/json")
                c.outputStream.use { it.write(cuerpo.toString().toByteArray()) }
            }
            val codigo = c.responseCode
            val texto = (if (codigo < 400) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
            if (codigo == 401 && sesion) {
                prefs.edit().remove("acceso").remove("refresh").apply()
                estado = Estado.Fuera
            }
            if (codigo >= 400) throw IllegalStateException(texto.ifEmpty { "HTTP $codigo" })
            return texto
        } finally {
            c.disconnect()
        }
    }

    companion object {
        const val URL_NUBE = "https://vqqivmrelxwuiajsjnrm.supabase.co"
        /** Clave pública (publishable): hecha para ir en la app; la seguridad la ponen las reglas por fila. */
        const val CLAVE_NUBE = "sb_publishable__v3_7ZuM17BOBMMSBERRBQ_T4ubxwPT"

        /** Postgres devuelve "2026-12-20T16:20:42.234845+00:00"; Instant quiere la zona como Z. */
        fun normalizarFecha(f: String) = f.replace(" ", "T").replace(Regex("\\+00(:00)?$"), "Z")

        fun traducir(m: String?): String = when {
            m == null -> "Algo falló con la nube."
            Regex("rate limit|too many|seconds", RegexOption.IGNORE_CASE).containsMatchIn(m) ->
                "Espera un momento antes de pedir otro código (hay un límite por seguridad)."
            Regex("expired|invalid", RegexOption.IGNORE_CASE).containsMatchIn(m) -> "El código no sirve o ya venció. Pide uno nuevo."
            Regex("Unable to resolve|timeout|failed to connect|ConnectException", RegexOption.IGNORE_CASE).containsMatchIn(m) ->
                "Sin conexión con la nube. Tus piezas siguen en el celular."
            m.contains("tope") -> m
            else -> "La nube respondió: ${m.take(160)}"
        }
    }
}

data class Local(val id: String, val actualizado: Long)
data class Remota(val id: String, val actualizado: Long, val borrado: Boolean)
data class Plan(val subir: List<String>, val bajar: List<String>, val quitarLocal: List<String>)

/** Misma regla que `apps/web/src/cuenta/plan.ts` (con sus mismas pruebas en NubeTest). */
fun planear(locales: List<Local>, remotas: List<Remota>, yaSincronizadas: Set<String>): Plan {
    val subir = ArrayList<String>()
    val bajar = ArrayList<String>()
    val quitar = ArrayList<String>()
    val nube = remotas.associateBy { it.id }
    val aqui = locales.associateBy { it.id }
    for (l in locales) {
        val r = nube[l.id]
        if (r == null) {
            subir += l.id
            continue
        }
        val cmp = l.actualizado.compareTo(r.actualizado)
        if (r.borrado) {
            if (l.id in yaSincronizadas && cmp <= 0) quitar += l.id else subir += l.id
            continue
        }
        if (cmp > 0) subir += l.id else if (cmp < 0) bajar += l.id
    }
    for (r in remotas) if (!r.borrado && r.id !in aqui) bajar += r.id
    return Plan(subir, bajar, quitar)
}

fun resumir(p: Plan): String {
    val partes = ArrayList<String>()
    if (p.subir.isNotEmpty()) partes += "${p.subir.size} ${if (p.subir.size == 1) "subida" else "subidas"}"
    if (p.bajar.isNotEmpty()) partes += "${p.bajar.size} ${if (p.bajar.size == 1) "bajada" else "bajadas"}"
    if (p.quitarLocal.isNotEmpty()) partes += "${p.quitarLocal.size} quitadas (borradas en otro equipo)"
    return if (partes.isEmpty()) "Todo estaba al día" else partes.joinToString(", ")
}

/**
 * Traducción entre la [Pieza] del celular y la `Take` de la web (packages/core/src/model.ts).
 * Lo que el celular no maneja (dedos elegidos a mano, varias pistas, medios)
 * se conserva tomando la Take original como base mientras las notas no cambien.
 */
object TakeJson {
    private fun origenNota(o: Origen) = when (o) {
        Origen.Teclado -> "midi-live"
        Origen.Microfono, Origen.Audio -> "audio"
        Origen.Midi -> "midi-file"
    }

    fun deTake(p: Pieza, base: JSONObject?): JSONObject {
        if (base != null) {
            val previa = runCatching { dePieza(base) }.getOrNull()
            if (previa != null && previa.notas == p.notas && previa.pedales == p.pedales) {
                return JSONObject(base.toString())
                    .put("title", p.titulo)
                    .put("updatedAt", Instant.ofEpochMilli(p.actualizada).toString())
            }
        }
        val origen = origenNota(p.origen)
        val notas = JSONArray()
        p.notas.forEachIndexed { i, n ->
            notas.put(JSONObject().apply {
                put("id", "${p.id}-n$i")
                put("pitch", n.tecla)
                put("start", n.inicio)
                put("end", n.fin)
                put("velocity", n.fuerza.coerceIn(1, 127))
                put("hand", n.mano ?: JSONObject.NULL)
                put("handSource", if (n.mano != null) "auto" else JSONObject.NULL)
                put("finger", n.dedo ?: JSONObject.NULL)
                put("fingerSource", if (n.dedo != null) "auto" else JSONObject.NULL)
                n.cuerda?.let { put("string", it) }
                n.traste?.let { put("fret", it) }
                n.tecnica?.let { put("tecnica", it) }
                put("origin", origen)
            })
        }
        val pedales = JSONArray()
        for (d in p.pedales) pedales.put(JSONObject().put("kind", d.tipo.clave).put("time", d.tiempo).put("value", d.valor))
        val pista = JSONObject()
            .put("id", "${p.id}-pista")
            .put("instrument", p.instrumento)
            .put("name", p.instr.texto)
            .put("notes", notas)
            .put("pedals", pedales)
        val rango = p.rango()
        return (base?.let { JSONObject(it.toString()) } ?: JSONObject().put("tempoMap", JSONArray()).put("media", JSONArray()))
            .put("id", p.id)
            .put("title", p.titulo)
            .put("createdAt", Instant.ofEpochMilli(p.creada).toString())
            .put("updatedAt", Instant.ofEpochMilli(p.actualizada).toString())
            .put("duration", p.duracion)
            .put("tracks", JSONArray().put(pista))
            .apply {
                // Sin compás o tempo propios se deja lo que traiga la original.
                if (p.tempos.isNotEmpty()) put("tempoMap", p.temposJson())
                p.compasJson()?.let { put("timeSignature", it) }
            }
            .put("keyboardRange", JSONObject().put("low", rango.first).put("high", rango.last))
    }

    fun dePieza(t: JSONObject): Pieza {
        val pistas = t.getJSONArray("tracks")
        val notas = ArrayList<Nota>()
        val pedales = ArrayList<Pedal>()
        val origenes = HashSet<String>()
        var primera: String? = null
        for (i in 0 until pistas.length()) {
            val pista = pistas.getJSONObject(i)
            val ns = pista.getJSONArray("notes")
            if (ns.length() > 0 && primera == null) primera = pista.optString("instrument", "piano")
            for (k in 0 until ns.length()) {
                val n = ns.getJSONObject(k)
                origenes += n.optString("origin")
                notas += Nota(
                    tecla = n.getInt("pitch"),
                    inicio = n.getDouble("start"),
                    fin = n.getDouble("end"),
                    fuerza = n.optInt("velocity", 80),
                    mano = n.optString("hand").takeIf { it == "L" || it == "R" },
                    dedo = if (n.isNull("finger") || !n.has("finger")) null else n.getInt("finger"),
                    cuerda = if (n.has("string")) n.getInt("string") else null,
                    traste = if (n.has("fret")) n.getInt("fret") else null,
                    tecnica = if (n.has("tecnica")) n.getString("tecnica") else null,
                )
            }
            val ps = pista.optJSONArray("pedals") ?: JSONArray()
            for (k in 0 until ps.length()) {
                val d = ps.getJSONObject(k)
                pedales += Pedal(TipoPedal.deClave(d.getString("kind")), d.getDouble("time"), d.getInt("value"))
            }
        }
        val hayPiano = (0 until pistas.length()).any {
            val p = pistas.getJSONObject(it)
            p.optString("instrument") == "piano" && p.getJSONArray("notes").length() > 0
        }
        val instrumento = if (hayPiano || primera == null) "piano" else primera
        val creada = runCatching { Instant.parse(Nube.normalizarFecha(t.getString("createdAt"))).toEpochMilli() }.getOrDefault(System.currentTimeMillis())
        val actualizada = t.optString("updatedAt").takeIf { it.isNotEmpty() }
            ?.let { runCatching { Instant.parse(Nube.normalizarFecha(it)).toEpochMilli() }.getOrNull() } ?: creada
        val origen = when {
            "midi-live" in origenes -> Origen.Teclado
            "audio" in origenes -> Origen.Audio
            else -> Origen.Midi
        }
        return Pieza(
            id = t.getString("id"),
            titulo = t.optString("title", "Pieza"),
            creada = creada,
            compas = Pieza.leerCompas(t.optJSONArray("timeSignature")),
            tempos = Pieza.leerTempos(t.optJSONArray("tempoMap")),
            origen = origen,
            notas = notas.sortedWith(compareBy({ it.inicio }, { it.tecla })),
            pedales = pedales.sortedBy { it.tiempo },
            instrumento = instrumento,
            actualizada = actualizada,
        )
    }
}
