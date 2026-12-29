/** Deja pasar los clics y el dibujo de la ventana. Sin `setTimeout`: el navegador lo frena a uno
 * por segundo con la ventana tapada, y el video sigue en segundo plano. */
function ceder(): Promise<void> {
  return new Promise((listo) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      listo();
    };
    port2.postMessage(null);
  });
}

/**
 * Pausa para bucles largos: suelta la ventana si ya pasaron `cada` milisegundos desde la última vez,
 * y dice si lo hizo. Sin esto, en un equipo sin tarjeta gráfica la app se congela al exportar y
 * "Cancelar" no responde (BUG-019).
 */
export function crearRespiro(cada = 100, ahora = () => performance.now()): () => Promise<boolean> {
  let ultimo = ahora();
  return async () => {
    if (ahora() - ultimo < cada) return false;
    await ceder();
    ultimo = ahora();
    return true;
  };
}

/**
 * Avisos de avance que se callan al cancelar. Un aviso que llegaba justo después de "Cancelar"
 * volvía a poner la ventana en "Dibujando cuadros", y ahí se quedaba (BUG-019).
 */
export function avisosHastaCancelar<T>(
  avisar: ((avance: T) => void) | undefined,
  signal: AbortSignal | undefined,
): (avance: T) => void {
  return (avance) => {
    if (!signal?.aborted) avisar?.(avance);
  };
}
