package com.mamutherd.impromptu.datos

import org.json.JSONArray
import org.json.JSONObject

/**
 * Modelo de datos de la app (docs/ARQUITECTURA.md): todo en segundos sobre un mismo reloj.
 * Mano, dedo e instrumento se guardan desde el día 1 aunque la V1 no los muestre.
 */
data class Nota(
    val tecla: Int,
    val inicio: Double,
    val fin: Double,
    val fuerza: Int,
    val mano: String? = null,
    val dedo: Int? = null,
    /** Guitarra y bajo (fase 9): cuerda (1 la más aguda) y traste. */
    val cuerda: Int? = null,
    val traste: Int? = null,
    /** Pedido 56: técnica de guitarra (hammer, pull, slide-arriba, slide-abajo, tap, bend). */
    val tecnica: String? = null,
)

enum class TipoPedal(val cc: Int, val clave: String) {
    Sustain(64, "sustain"),
    Sostenuto(66, "sostenuto"),
    UnaCorda(67, "soft");

    companion object {
        fun deCc(cc: Int) = entries.firstOrNull { it.cc == cc }
        fun deClave(c: String) = entries.firstOrNull { it.clave == c } ?: Sustain
    }
}

data class Pedal(val tipo: TipoPedal, val tiempo: Double, val valor: Int) {
    val abajo get() = valor >= 64
}

enum class Origen(val clave: String, val texto: String) {
    Teclado("teclado", "Teclado"),
    Microfono("microfono", "Micrófono"),
    Audio("audio", "Audio"),
    Midi("midi", "MIDI");

    companion object {
        fun deClave(c: String) = entries.firstOrNull { it.clave == c } ?: Midi
    }
}

/** Desde qué segundo va la pieza a qué tempo (negras por minuto). */
data class Tempo(val tiempo: Double, val bpm: Double)

data class Pieza(
    val id: String,
    val titulo: String,
    val creada: Long,
    val origen: Origen,
    val notas: List<Nota>,
    val pedales: List<Pedal>,
    val instrumento: String = "piano",
    /** Último cambio (ms), para la nube (pedido 69). Las piezas viejas usan la fecha de creación. */
    val actualizada: Long = creada,
    /** Compás escrito en el archivo ("6/8"); null si no se sabe. Lo usa la partitura. */
    val compas: String? = null,
    /** Tempo del archivo; vacío si no se sabe (grabaciones y audios): la partitura lo estima. */
    val tempos: List<Tempo> = emptyList(),
) {
    val instr get() = com.mamutherd.impromptu.instrumentos.Instrumento.deClave(instrumento)

    /** Fin de la última nota o pedal. */
    val duracion: Double =
        maxOf(notas.maxOfOrNull { it.fin } ?: 0.0, pedales.maxOfOrNull { it.tiempo } ?: 0.0)

    /**
     * Rango de teclas a mostrar: el piano completo de 88 teclas (La0 a Do8), como pidió Jacobo
     * (2026-11-18). Si alguna nota se sale (no pasa en un piano real), se amplía.
     */
    fun rango(): IntRange {
        val bajo = minOf(21, notas.minOfOrNull { it.tecla } ?: 21)
        val alto = maxOf(108, notas.maxOfOrNull { it.tecla } ?: 108)
        return bajo..alto
    }

    fun aJson(): JSONObject = JSONObject().apply {
        put("version", 1)
        put("id", id)
        put("titulo", titulo)
        put("creada", creada)
        put("origen", origen.clave)
        put("instrumento", instrumento)
        put("actualizada", actualizada)
        compas?.let { put("compas", it) }
        if (tempos.isNotEmpty()) put("tempos", temposJson("tiempo"))
        put("notas", JSONArray().apply {
            for (n in notas) put(JSONObject().apply {
                put("tecla", n.tecla)
                put("inicio", n.inicio)
                put("fin", n.fin)
                put("fuerza", n.fuerza)
                n.mano?.let { put("mano", it) }
                n.dedo?.let { put("dedo", it) }
                n.cuerda?.let { put("cuerda", it) }
                n.traste?.let { put("traste", it) }
                n.tecnica?.let { put("tecnica", it) }
            })
        })
        put("pedales", JSONArray().apply {
            for (p in pedales) put(JSONObject().apply {
                put("tipo", p.tipo.clave)
                put("tiempo", p.tiempo)
                put("valor", p.valor)
            })
        })
    }

    fun temposJson(claveTiempo: String = "time") = JSONArray().apply {
        for (t in tempos) put(JSONObject().put(claveTiempo, t.tiempo).put("bpm", t.bpm))
    }

    /** El compás como lo guarda la web: [6, 8]. */
    fun compasJson(): JSONArray? = compas?.split("/")?.mapNotNull { it.toIntOrNull() }
        ?.takeIf { it.size == 2 && it.all { n -> n > 0 } }?.let { JSONArray(it) }

    /** Formato que entiende el paquete de notación de la web (Take simplificada). */
    fun aJsonWeb(afinacion: IntArray? = null): JSONObject = JSONObject().apply {
        compasJson()?.let { put("timeSignature", it) }
        if (tempos.isNotEmpty()) put("tempoMap", temposJson())
        afinacion?.let { put("afinacion", JSONArray(it.toList())) }
        put("title", titulo)
        put("instrument", instrumento)
        put("duration", duracion)
        put("notes", JSONArray().apply {
            for (n in notas) put(JSONObject().apply {
                put("pitch", n.tecla)
                put("start", n.inicio)
                put("end", n.fin)
                put("velocity", n.fuerza)
                n.cuerda?.let { put("string", it) }
                n.traste?.let { put("fret", it) }
                n.tecnica?.let { put("tecnica", it) }
                n.mano?.let { put("hand", it) }
            })
        })
        put("pedals", JSONArray().apply {
            for (p in pedales) put(JSONObject().apply {
                put("kind", p.tipo.clave)
                put("time", p.tiempo)
                put("value", p.valor)
            })
        })
    }

    companion object {
        fun leerTempos(a: JSONArray?, claveTiempo: String = "time"): List<Tempo> =
            List(a?.length() ?: 0) { i -> a!!.getJSONObject(i).let { Tempo(it.getDouble(claveTiempo), it.getDouble("bpm")) } }

        fun leerCompas(a: JSONArray?): String? = a?.takeIf { it.length() == 2 }?.let { "${it.getInt(0)}/${it.getInt(1)}" }

        fun deJson(o: JSONObject): Pieza {
            val ns = o.getJSONArray("notas")
            val ps = o.getJSONArray("pedales")
            return Pieza(
                id = o.getString("id"),
                titulo = o.getString("titulo"),
                creada = o.getLong("creada"),
                origen = Origen.deClave(o.optString("origen")),
                instrumento = o.optString("instrumento", "piano"),
                actualizada = o.optLong("actualizada", o.getLong("creada")),
                compas = o.optString("compas").ifEmpty { null },
                tempos = leerTempos(o.optJSONArray("tempos"), "tiempo"),
                notas = List(ns.length()) { i ->
                    val n = ns.getJSONObject(i)
                    Nota(
                        tecla = n.getInt("tecla"),
                        inicio = n.getDouble("inicio"),
                        fin = n.getDouble("fin"),
                        fuerza = n.getInt("fuerza"),
                        mano = if (n.has("mano")) n.getString("mano") else null,
                        dedo = if (n.has("dedo")) n.getInt("dedo") else null,
                        cuerda = if (n.has("cuerda")) n.getInt("cuerda") else null,
                        traste = if (n.has("traste")) n.getInt("traste") else null,
                        tecnica = if (n.has("tecnica")) n.getString("tecnica") else null,
                    )
                },
                pedales = List(ps.length()) { i ->
                    val p = ps.getJSONObject(i)
                    Pedal(TipoPedal.deClave(p.getString("tipo")), p.getDouble("tiempo"), p.getInt("valor"))
                },
            )
        }
    }
}

private val NEGRAS = setOf(1, 3, 6, 8, 10)
fun esNegra(tecla: Int) = (tecla % 12) in NEGRAS

private val NOMBRES = arrayOf("Do", "Do♯", "Re", "Mi♭", "Mi", "Fa", "Fa♯", "Sol", "La♭", "La", "Si♭", "Si")
fun nombreTecla(tecla: Int) = "${NOMBRES[tecla % 12]}${tecla / 12 - 1}"

/** "1:05" */
fun formatoTiempo(seg: Double): String {
    val s = seg.coerceAtLeast(0.0).toInt()
    return "%d:%02d".format(s / 60, s % 60)
}
