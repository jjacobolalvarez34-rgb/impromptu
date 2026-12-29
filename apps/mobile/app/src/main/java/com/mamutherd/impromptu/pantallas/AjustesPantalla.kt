package com.mamutherd.impromptu.pantallas

import androidx.compose.runtime.mutableStateOf
import com.mamutherd.impromptu.audio.Sintes
import android.content.Context
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.mamutherd.impromptu.BuildConfig
import com.mamutherd.impromptu.Impromptu
import com.mamutherd.impromptu.Navegador
import com.mamutherd.impromptu.Pantalla
import com.mamutherd.impromptu.datos.Actualizador
import com.mamutherd.impromptu.instrumentos.Guitarra
import com.mamutherd.impromptu.instrumentos.Instrumento
import com.mamutherd.impromptu.ui.Chip
import com.mamutherd.impromptu.ui.Etiqueta
import com.mamutherd.impromptu.ui.Lcd
import com.mamutherd.impromptu.ui.Tecla
import com.mamutherd.impromptu.ui.Tipos

@Composable
fun AjustesPantalla(nav: Navegador) {
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences("ajustes", Context.MODE_PRIVATE) }
    var sustain by remember { mutableDoubleStateOf(prefs.getFloat("panelSustain", 0f).toDouble()) }
    var timbre by remember { mutableStateOf(Sintes.Timbre.entries.firstOrNull { it.name == prefs.getString("timbre", "Acero") } ?: Sintes.Timbre.Acero) }
    var afinacion by remember { mutableStateOf(prefs.getString("afinacion", "estandar") ?: "estandar") }
    var afinacionBajo by remember { mutableStateOf(prefs.getString("afinacionBajo", "bajo") ?: "bajo") }
    var sensibilidad by remember { mutableDoubleStateOf(prefs.getFloat("sensibilidadBateria", 1f).toDouble()) }
    var vistaBateria by remember { mutableStateOf(prefs.getString("vistaBateria", "carriles") ?: "carriles") }
    var rasgueo by remember { mutableStateOf(prefs.getBoolean("rasgueo", true)) }
    var perspectiva by remember { mutableStateOf(prefs.getBoolean("perspectiva", true)) }
    var separar by remember { mutableStateOf(prefs.getBoolean("separar", true)) }

    Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing)) {
        Encabezado("Ajustes", { nav.volver() })
        Column(
            Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 8.dp).widthIn(max = 640.dp).align(Alignment.CenterHorizontally),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Panel(Modifier.fillMaxWidth()) {
                Text("Sustain sin pedal", style = Tipos.TituloPanel)
                Text(
                    "Como el botón SUSTAIN del teclado: al soltar una tecla, la nota se apaga sola en este tiempo. Para tocar sin pedal.",
                    style = Tipos.Secundario,
                    modifier = Modifier.padding(top = 6.dp, bottom = 12.dp),
                )
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    for ((texto, v) in listOf("Apagado" to 0.0, "Corto" to 1.0, "Medio" to 2.5, "Largo" to 5.0)) {
                        Chip(texto, sustain == v, {
                            sustain = v
                            prefs.edit().putFloat("panelSustain", v.toFloat()).apply()
                            Impromptu.motor?.orden { it.panelSustain = v }
                        })
                    }
                }
            }
            Panel(Modifier.fillMaxWidth()) {
                Text("Guitarra y bajo", style = Tipos.TituloPanel)
                Etiqueta("Sonido de la guitarra", Modifier.padding(top = 10.dp, bottom = 6.dp))
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    for ((texto, t) in listOf("Nylon" to Sintes.Timbre.Nylon, "Acero" to Sintes.Timbre.Acero, "Eléctrica" to Sintes.Timbre.Electrica)) {
                        Chip(texto, timbre == t, {
                            timbre = t
                            prefs.edit().putString("timbre", t.name).apply()
                            Impromptu.motor?.orden { _ -> Impromptu.motor?.sintes?.timbreGuitarra = t }
                            Impromptu.cargarBancoPara(com.mamutherd.impromptu.instrumentos.Instrumento.Guitarra, t)
                        })
                    }
                }
                Etiqueta("Flechas de rasgueo", Modifier.padding(top = 12.dp, bottom = 6.dp))
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    for ((texto, v) in listOf("Ver" to true, "Ocultar" to false)) {
                        Chip(texto, rasgueo == v, {
                            rasgueo = v
                            prefs.edit().putBoolean("rasgueo", v).apply()
                        })
                    }
                }
                // Pedido 63: guitarra y bajo con el mástil en perspectiva (como Whammy).
                Etiqueta("Mástil en perspectiva", Modifier.padding(top = 12.dp, bottom = 6.dp))
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    for ((texto, v) in listOf("Sí" to true, "No" to false)) {
                        Chip(texto, perspectiva == v, {
                            perspectiva = v
                            prefs.edit().putBoolean("perspectiva", v).apply()
                        })
                    }
                }
                Etiqueta("Separar el instrumento de la canción", Modifier.padding(top = 12.dp, bottom = 6.dp))
                Text(
                    "Al convertir una canción completa, primero se separa la guitarra, el bajo o la batería del resto (como Moises). La primera vez baja 79 MB.",
                    style = Tipos.Secundario,
                    modifier = Modifier.padding(bottom = 6.dp),
                )
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    for ((texto, v) in listOf("Sí" to true, "No" to false)) {
                        Chip(texto, separar == v, {
                            separar = v
                            prefs.edit().putBoolean("separar", v).apply()
                            Impromptu.conversiones.separar = v
                        })
                    }
                }
                Etiqueta("Afinación de la guitarra", Modifier.padding(top = 12.dp, bottom = 6.dp))
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    for ((texto, a) in Guitarra.nombresDe(Instrumento.Guitarra)) {
                        Chip(texto, afinacion == a, {
                            afinacion = a
                            prefs.edit().putString("afinacion", a).apply()
                            Impromptu.conversiones.afinacionGuitarra = a
                        })
                    }
                }
                Etiqueta("Afinación del bajo", Modifier.padding(top = 12.dp, bottom = 6.dp))
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    for ((texto, a) in Guitarra.nombresDe(Instrumento.Bajo)) {
                        Chip(texto, afinacionBajo == a, {
                            afinacionBajo = a
                            prefs.edit().putString("afinacionBajo", a).apply()
                            Impromptu.conversiones.afinacionBajo = a
                        })
                    }
                }
            }
            Panel(Modifier.fillMaxWidth()) {
                Text("Batería", style = Tipos.TituloPanel)
                Etiqueta("Vista", Modifier.padding(top = 10.dp, bottom = 6.dp))
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    for ((texto, v) in listOf("Carriles" to "carriles", "Batería real" to "kit")) {
                        Chip(texto, vistaBateria == v, {
                            vistaBateria = v
                            prefs.edit().putString("vistaBateria", v).apply()
                        })
                    }
                }
                Etiqueta("Sensibilidad del micrófono", Modifier.padding(top = 12.dp, bottom = 6.dp))
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    for ((texto, v) in listOf("Baja" to 0.6, "Media" to 1.0, "Alta" to 1.4)) {
                        Chip(texto, sensibilidad == v, {
                            sensibilidad = v
                            prefs.edit().putFloat("sensibilidadBateria", v.toFloat()).apply()
                            Impromptu.conversiones.sensibilidadBateria = 2 - v
                        })
                    }
                }
            }
            Panel(Modifier.fillMaxWidth()) {
                Text("Instrumentos", style = Tipos.TituloPanel)
                Text(
                    if (Impromptu.paquetes.pianoInstalado) "Piano instalado (${Impromptu.paquetes.megasPiano} MB)." else "El piano no está instalado: no hay sonido.",
                    style = Tipos.Secundario,
                    modifier = Modifier.padding(top = 6.dp, bottom = 12.dp),
                )
                Tecla("Ver instrumentos", { nav.ir(Pantalla.Paquetes(primeraVez = false)) })
            }
            CuentaPanel()
            Panel(Modifier.fillMaxWidth()) {
                Text("Guía", style = Tipos.TituloPanel)
                Text(
                    "Te muestra cada botón en su sitio: primero el inicio y, al abrir una pieza, sus controles.",
                    style = Tipos.Secundario,
                    modifier = Modifier.padding(top = 6.dp, bottom = 12.dp),
                )
                Tecla("Ver la guía otra vez", { com.mamutherd.impromptu.ui.GuiasVistas.olvidar(context); nav.alInicio() })
            }
            Panel(Modifier.fillMaxWidth()) {
                Text("Acerca de Impromptu", style = Tipos.TituloPanel)
                Text(
                    "Versión ${BuildConfig.VERSION_NAME}. Gratis y de código abierto. Un producto de Mamut Herd.",
                    style = Tipos.Texto,
                    modifier = Modifier.padding(top = 6.dp),
                )
                Tecla("Buscar actualizaciones", { Actualizador.buscarAMano(BuildConfig.VERSION_NAME, Impromptu.alcance) }, Modifier.padding(top = 12.dp))
                val hay = Actualizador.nueva
                (if (hay != null) "Impromptu ${hay.version} ya está disponible: actualízala desde el inicio." else Actualizador.respuesta)?.let {
                    Text(it, style = Tipos.Secundario, modifier = Modifier.padding(top = 6.dp))
                }
                Text("Contacto: mamutherdoficial@gmail.com", style = Tipos.Secundario, modifier = Modifier.padding(top = 6.dp))
                Etiqueta("Créditos", Modifier.padding(top = 16.dp, bottom = 6.dp))
                Text(
                    "Sonido: Salamander Grand Piano, de Alexander Holm (CC-BY 3.0).\n" +
                        "Audio a notas: Transkun, de Yujia Yan (MIT), con ONNX Runtime (MIT).\n" +
                        "Partitura: OpenSheetMusicDisplay (BSD-3).\n" +
                        "Letras: Archivo y Martian Mono (OFL). Íconos al estilo Lucide (ISC).",
                    style = Tipos.Secundario,
                )
            }
        }
    }
}
