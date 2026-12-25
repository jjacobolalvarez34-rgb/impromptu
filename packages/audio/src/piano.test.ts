import { afterEach, describe, expect, it, vi } from 'vitest';
import { Piano } from './piano';

/** Contexto de audio de mentira: solo hace falta que los nodos se dejen conectar. */
function contextoFalso(): BaseAudioContext {
  const nodo = () => {
    const parametro = () => ({ value: 0 });
    const n = {
      gain: parametro(),
      threshold: parametro(),
      knee: parametro(),
      ratio: parametro(),
      attack: parametro(),
      release: parametro(),
      connect: (destino: unknown) => destino,
    };
    return n;
  };
  return {
    destination: {},
    createGain: nodo,
    createDynamicsCompressor: nodo,
    createWaveShaper: nodo,
    decodeAudioData: () => Promise.resolve({}),
  } as unknown as BaseAudioContext;
}

/** Descargas de mentira; `falla` dice qué archivos no bajan. */
function descargas(falla: (url: string) => boolean = () => false) {
  vi.stubGlobal('fetch', (url: string) =>
    Promise.resolve({ ok: !falla(url), arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)) }),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('Piano: saber si ya cargó (de eso depende que el video lleve sonido)', () => {
  it('el piano normal está cargado al terminar de bajar, no antes', async () => {
    descargas();
    const piano = new Piano(contextoFalso(), { layers: [8] });
    expect(piano.loaded).toBe(false);
    await piano.load();
    expect(piano.loaded).toBe(true);
  });

  it('el piano estudio, con sus ruidos de soltar, también (BUG-014: el video salía mudo)', async () => {
    descargas();
    const piano = new Piano(contextoFalso(), { layers: [8, 12], soltar: true, ext: 'flac' });
    await piano.load();
    expect(piano.loaded).toBe(true);
  });

  it('si falta un ruido de soltar, el piano sirve igual', async () => {
    descargas((url) => url.includes('rel40'));
    const piano = new Piano(contextoFalso(), { layers: [8], soltar: true });
    await piano.load();
    expect(piano.loaded).toBe(true);
  });

  it('si falta una nota, no está cargado', async () => {
    descargas((url) => url.includes('C4v8'));
    const piano = new Piano(contextoFalso(), { layers: [8], soltar: true });
    await expect(piano.load()).rejects.toThrow();
    expect(piano.loaded).toBe(false);
  });
});
