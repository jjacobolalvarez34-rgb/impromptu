import { Color, MeshPhysicalMaterial } from 'three';

/** El color oscuro de la veta, y el de fábrica para volver a él. */
export interface Veta {
  value: Color;
  deFabrica: Color;
}

/** Color aparte para la cara del diapasón cuando el mástil es una sola pieza. */
export interface TablaPintada {
  pintar: { value: number };
  color: { value: Color };
}

const RUIDO = /* glsl */ `
varying vec3 vMadera;
float azarM(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ruidoM(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(azarM(i), azarM(i + vec3(1, 0, 0)), f.x), mix(azarM(i + vec3(0, 1, 0)), azarM(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(azarM(i + vec3(0, 0, 1)), azarM(i + vec3(1, 0, 1)), f.x), mix(azarM(i + vec3(0, 1, 1)), azarM(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float vetaM;
float poroM;`;

const COLOR = /* glsl */ `
#include <color_fragment>
{
  float enTabla = uTabla * step(-0.001, vMadera.x) * step(-0.004, vMadera.y) * step(abs(vMadera.z), 0.031);
  vec3 oscura = mix(uOscura, uColorTabla * 0.42, enTabla);
  diffuseColor.rgb = mix(diffuseColor.rgb, uColorTabla, enTabla);
  vec3 p = vMadera + 3.0;
  float ondula = ruidoM(p * vec3(7.0, 40.0, 40.0)) * 0.9 + ruidoM(p * vec3(18.0, 110.0, 110.0)) * 0.35;
  float bandas = 0.5 + 0.5 * sin((p.z * 330.0 + p.y * 210.0) + ondula * 7.0);
  float huella = max(fwidth(p.z), fwidth(p.y));
  float fino = 1.0 - smoothstep(0.25, 0.9, huella * 1500.0);
  vetaM = mix(bandas, ruidoM(p * vec3(26.0, 700.0, 700.0)), 0.45);
  poroM = smoothstep(0.66, 0.86, ruidoM(p * vec3(70.0, 1500.0, 1500.0))) * fino;
  diffuseColor.rgb = mix(oscura, diffuseColor.rgb, 0.3 + 0.7 * vetaM);
  diffuseColor.rgb *= 1.0 - 0.45 * poroM;
}`;

/**
 * Madera hecha por código para las guitarras que vienen sin textura (la Roja y la Sencilla): veta
 * larga a lo largo del mástil, bandas de crecimiento y poros finos. La veta sigue la posición en la
 * escena (x = mástil), así no hacen falta coordenadas de textura. Lo fino se apaga cuando no cabe
 * en un pixel, para que no titile de lejos.
 */
export function madera(clara: number, oscura: number, barniz = 0.5): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({
    color: clara,
    roughness: 0.52,
    clearcoat: barniz,
    clearcoatRoughness: 0.22,
  });
  const uOscura = { value: new Color(oscura) };
  // La veta oscura, para poder pintar la madera de otro color (`pintura.ts`).
  m.userData.veta = Object.assign(uOscura, { deFabrica: new Color(oscura) });
  const tabla: TablaPintada = { pintar: { value: 0 }, color: { value: new Color() } };
  m.userData.tabla = tabla;
  m.onBeforeCompile = (s) => {
    s.uniforms.uOscura = uOscura;
    s.uniforms.uTabla = tabla.pintar;
    s.uniforms.uColorTabla = tabla.color;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMadera;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvMadera = (modelMatrix * vec4(position, 1.0)).xyz;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform vec3 uOscura;\nuniform float uTabla;\nuniform vec3 uColorTabla;${RUIDO}`,
      )
      .replace('#include <color_fragment>', COLOR)
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (0.5 - vetaM) * 0.18 + poroM * 0.25, 0.2, 1.0);',
      );
  };
  m.customProgramCacheKey = () => 'impromptu-madera';
  return m;
}
