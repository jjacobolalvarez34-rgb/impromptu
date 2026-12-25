import { Color } from 'three';
import type { MeshPhysicalMaterial, MeshStandardMaterial } from 'three';
import type { ConfigGuitarra } from '@impromptu/core';
import type { TablaPintada, Veta } from './madera';

/** Los materiales de un modelo sin textura (`pintarPorForma`), para cambiarles el color. */
export interface PiezasPintadas {
  laca: MeshPhysicalMaterial;
  mastil: MeshPhysicalMaterial;
  diapason: MeshPhysicalMaterial;
  metal: MeshStandardMaterial;
  plastico: MeshStandardMaterial;
}

/** Cómo es la textura de cada modelo: qué tan clara es su madera y si el cuerpo trae dibujo. */
export interface PinturaModelo {
  mastil: number;
  diapason: number;
  /** El cuerpo trae un degradado o vetas que conviene dejar ver debajo del color nuevo. */
  dibujo: boolean;
}

const HERRAJES: Readonly<Record<NonNullable<ConfigGuitarra['herrajes']>, number | null>> = {
  cromo: null,
  dorado: 0xffc661,
  negro: 0x1b1b20,
};

/**
 * Color a gusto para las guitarras 3D. Los modelos con textura son una sola malla, así que cada
 * zona se reconoce por su lugar en la guitarra (x a lo largo del mástil, cejuela en 0) y por el
 * color de la textura: la madera es anaranjada, el golpeador claro y sin color, el metal es metal.
 * La veta, los reflejos y los tornillos de la textura se conservan.
 */
export class Pintura {
  private readonly u = {
    uCuerpo: { value: new Color() },
    uGolpeador: { value: new Color() },
    uMastil: { value: new Color() },
    uDiapason: { value: new Color() },
    uMetal: { value: new Color() },
    /** Cuáles están encendidos: cuerpo, golpeador, mástil y diapasón; el metal va aparte. */
    uPintar: { value: [0, 0, 0, 0] },
    uPintarMetal: { value: 0 },
    uMedias: { value: [0.1, 0.1] },
    uDibujo: { value: 0 },
  };

  constructor(
    private readonly modelo: PinturaModelo | null,
    private readonly piezas: PiezasPintadas | null = null,
  ) {
    if (modelo) {
      this.u.uMedias.value = [modelo.mastil, modelo.diapason];
      this.u.uDibujo.value = modelo.dibujo ? 1 : 0;
    }
    if (piezas)
      for (const m of Object.values(piezas) as MeshStandardMaterial[])
        m.userData.deFabrica = m.color.getHex();
  }

  /** Suma la pintura al sombreado de un material con textura (llamar desde su onBeforeCompile). */
  sumar(sh: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }) {
    if (!this.modelo) return;
    Object.assign(sh.uniforms, this.u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPintura;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvPintura = (modelMatrix * vec4(position, 1.0)).xyz;',
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${DECLARA}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${PINTA}`);
  }

  aplicar(c: ConfigGuitarra): void {
    const metal = HERRAJES[c.herrajes ?? 'cromo'];
    const { u, piezas } = this;
    const poner = (destino: Color, hex: string | undefined) => {
      if (hex) destino.set(hex);
      return hex ? 1 : 0;
    };
    u.uPintar.value = [
      poner(u.uCuerpo.value, c.cuerpo),
      poner(u.uGolpeador.value, c.golpeador),
      poner(u.uMastil.value, c.mastil),
      poner(u.uDiapason.value, c.diapason),
    ];
    u.uPintarMetal.value = metal === null ? 0 : 1;
    if (metal !== null) u.uMetal.value.set(metal);
    if (!piezas) return;
    const cambiar = (m: MeshStandardMaterial, color: string | number | undefined | null) =>
      m.color.set(color ?? (m.userData.deFabrica as number));
    cambiar(piezas.plastico, c.golpeador);
    cambiar(piezas.metal, metal);
    // Un cuerpo de madera a la vista (el ukelele) se tiñe con su veta, como el mástil.
    for (const [m, hex] of [
      [piezas.laca, c.cuerpo],
      [piezas.mastil, c.mastil],
      [piezas.diapason, c.diapason],
    ] as const) {
      cambiar(m, hex);
      const veta = m.userData.veta as Veta | undefined;
      if (veta && hex) veta.value.set(hex).multiplyScalar(0.42);
      else veta?.value.copy(veta.deFabrica);
    }
    // En la Roja el mástil es de una sola pieza: su cara de arriba es el diapasón.
    const tabla = piezas.mastil.userData.tabla as TablaPintada | undefined;
    if (tabla) {
      tabla.pintar.value = c.diapason ? 1 : 0;
      if (c.diapason) tabla.color.value.set(c.diapason);
    }
  }
}

const DECLARA = /* glsl */ `
varying vec3 vPintura;
uniform vec3 uCuerpo;
uniform vec3 uGolpeador;
uniform vec3 uMastil;
uniform vec3 uDiapason;
uniform vec3 uMetal;
uniform float uPintar[4];
uniform float uPintarMetal;
uniform float uMedias[2];
uniform float uDibujo;`;

const PINTA = /* glsl */ `
{
  vec3 c = diffuseColor.rgb;
  vec3 g = vPintura;
  float alto = max(c.r, max(c.g, c.b));
  float luz = dot(c, vec3(0.3, 0.59, 0.11));
  float color = (alto - min(c.r, min(c.g, c.b))) / (alto + 0.002);
  float metal = smoothstep(0.35, 0.65, metalnessFactor);
  // Los cuernos empiezan antes que el cuerpo; el diapasón se mete encima de él.
  float cuerpo = max(step(0.37, g.x), step(0.27, g.x) * step(0.034, abs(g.z)));
  float tabla = step(-0.004, g.x) * step(g.x, 0.475) * step(abs(g.z), 0.0305) * step(-0.0075, g.y);
  // En la Azul el golpeador y las tapas vienen como metal: solo lo es de verdad el puente.
  metal *= 1.0 - uDibujo * cuerpo * (1.0 - step(0.605, g.x) * step(abs(g.z), 0.045));
  float madera = smoothstep(1.2, 1.5, c.r / (c.b + 0.004)) * (1.0 - metal) * max(tabla, 1.0 - cuerpo);
  float claro = cuerpo * smoothstep(0.1, 0.2, luz) * (1.0 - smoothstep(0.3, 0.5, color)) * (1.0 - metal);
  // La pastilla y el hueco del puente son negros, como el cuerpo de la Negra.
  float hueco = step(0.568, g.x) * step(g.x, 0.69) * step(abs(g.z), 0.052) * step(-0.02, g.y) * (1.0 - uDibujo);
  float laca = cuerpo * (1.0 - tabla) * (1.0 - metal) * (1.0 - claro) * (1.0 - hueco);
  vec3 lacado = uCuerpo * mix(1.0, clamp(0.1 + alto * 2.2, 0.1, 1.25), uDibujo);
  diffuseColor.rgb = mix(diffuseColor.rgb, lacado, laca * uPintar[0]);
  diffuseColor.rgb = mix(diffuseColor.rgb, uGolpeador * clamp(luz * 2.0, 0.55, 1.1), claro * uPintar[1]);
  float enTabla = madera * tabla;
  diffuseColor.rgb = mix(diffuseColor.rgb, uMastil * clamp(luz / uMedias[0], 0.35, 1.7), (madera - enTabla) * uPintar[2]);
  diffuseColor.rgb = mix(diffuseColor.rgb, uDiapason * clamp(luz / uMedias[1], 0.35, 1.7), enTabla * uPintar[3]);
  diffuseColor.rgb = mix(diffuseColor.rgb, uMetal, metal * (1.0 - tabla) * uPintarMetal);
}`;
