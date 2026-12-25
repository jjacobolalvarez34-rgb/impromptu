import { Bone, Group, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ManoModelo } from './modelo';

/** Mano derecha de juguete con la palma hacia +z y el puño cerrado, como viene el modelo. */
function punoCerrado(): Group {
  const raiz = new Group();
  const muneca = new Bone();
  muneca.name = 'handR_0';
  raiz.add(muneca);
  // Con la palma hacia quien mira (+z) y los dedos arriba, el pulgar de una derecha queda a la derecha.
  const dedos = { index: 0.03, middle: 0.01, ring: -0.01, pinky: -0.03, thumb: 0.04 };
  for (const [nombre, x] of Object.entries(dedos)) {
    let padre: Bone = muneca;
    // Primera falange hacia la palma, la segunda baja y la tercera ya viene de vuelta.
    const tramos: [number, number, number][] = [
      [x, nombre === 'thumb' ? 0.04 : 0.1, 0],
      [0, 0.015, 0.035],
      [0, -0.02, 0.004],
      [0, 0.004, -0.02],
    ];
    tramos.forEach((p, k) => {
      const h = new Bone();
      h.name = k < 3 ? `${nombre}_0${k + 1}R_0` : `${nombre}_03R_end`;
      h.position.set(...p);
      padre.add(h);
      padre = h;
    });
  }
  const g = new Group();
  g.add(raiz);
  return g;
}

class Prueba extends ManoModelo {
  /** Hacia dónde queda en el mundo la palma del modelo (+z). */
  palmaReal(): Vector3 {
    this.poner(new Vector3());
    return new Vector3(0, 0, 1).transformDirection(this.aMundo);
  }
}

describe('modelo de la mano', () => {
  it('la palma queda del lado de los dedos aunque se mida con el puño cerrado', () => {
    // Sobre un teclado: índice a la izquierda, dedos hacia el fondo, palma hacia abajo.
    const mano = new Prueba(punoCerrado(), {
      ancho: new Vector3(1, 0, 0),
      sube: new Vector3(0, 0, -1),
      palma: new Vector3(0, -1, 0),
    });
    expect(mano.palmaReal().y).toBeLessThan(-0.99);
  });
});
