import { describe, expect, it } from 'vitest';
import {
  KIT_TRAE,
  PIEZAS_BATERIA,
  PIEZAS_EXTRA,
  PIEZAS_KIT,
  alternarPieza,
  piezaEnKit,
  piezaExacta,
  tienePieza,
} from '@impromptu/core';
import type { BombosBateria, ConfigBateria, KitBateria } from '@impromptu/core';
import { armarKit, puntoGolpe } from './kit';
import type { Pieza3D } from './kit';
import { pies } from './golpes3d';

const KITS: KitBateria[] = ['rock', 'jazz', 'metal', 'fusion'];
const choques = (piezas: readonly Pieza3D[]) => {
  const cuerpos = piezas.filter((p) => p.tipo === 'tambor' || p.tipo === 'platillo');
  return cuerpos.flatMap((a, i) =>
    cuerpos.slice(i + 1).flatMap((b) => {
      const plano = Math.hypot(a.centro.x - b.centro.x, a.centro.z - b.centro.z);
      const alto = Math.abs(a.centro.y - b.centro.y);
      return plano > a.r + b.r || alto > 0.12 ? [] : [`${a.id} y ${b.id}`];
    }),
  );
};

describe('batería 3D: kits', () => {
  it('el de rock trae las piezas básicas y el de fusión, todas', () => {
    const ids = (c: ConfigBateria) => armarKit(c).map((p) => p.id);
    expect(ids({}).sort()).toEqual(PIEZAS_BATERIA.map((p) => p.id).sort());
    expect(ids({ kit: 'fusion' }).sort()).toEqual(
      [...PIEZAS_BATERIA, ...PIEZAS_EXTRA].map((p) => p.id).sort(),
    );
    expect([...PIEZAS_KIT, 'hihat-pie', 'bombo-2'].sort()).toEqual(ids({ kit: 'fusion' }).sort());
  });

  it('va como para un diestro: hi-hat y crash a la izquierda, ride y piso a la derecha', () => {
    for (const kit of KITS) {
      const piezas = armarKit({ kit });
      const x = (id: string) => piezas.find((p) => p.id === id)!.centro.x;
      expect(x('hihat'), kit).toBeLessThan(x('caja'));
      expect(x('tom-agudo'), kit).toBeLessThan(x('tom-piso'));
      expect(x('crash'), kit).toBeLessThan(0);
      expect(x('ride'), kit).toBeGreaterThan(0.4);
    }
  });

  it('ninguna pieza se mete dentro de otra, con uno o dos bombos', () => {
    for (const kit of KITS)
      for (const bombos of ['uno', 'pedal', 'dos'] as BombosBateria[])
        expect(choques(armarKit({ kit, bombos })), `${kit} ${bombos}`).toEqual([]);
  });

  it('en cualquier kit cabe cualquier pieza extra', () => {
    for (const kit of KITS)
      for (const id of PIEZAS_KIT)
        expect(choques(armarKit({ kit, poner: [id] })), `${kit} + ${id}`).toEqual([]);
  });

  it('el editor sabe qué trae cada kit, y quitar y poner vuelve a lo mismo', () => {
    for (const kit of KITS) {
      const hay = armarKit({ kit, bombos: 'uno' }).map((p) => p.id);
      expect([...KIT_TRAE[kit], 'bombo', 'hihat-pie'].sort(), kit).toEqual(hay.sort());
      for (const id of PIEZAS_KIT) {
        const c = alternarPieza({ kit, bombos: 'uno' }, id);
        expect(
          armarKit(c).some((p) => p.id === id),
          `${kit} ${id}`,
        ).toBe(tienePieza(c, id));
        expect(tienePieza(alternarPieza(c, id), id)).toBe(tienePieza({ kit }, id));
      }
    }
  });

  it('cada golpe cae sobre su pieza', () => {
    for (const p of armarKit({ kit: 'fusion' }))
      if (p.tipo !== 'bombo')
        expect(puntoGolpe(p).distanceTo(p.centro), p.id).toBeLessThan(p.r + 0.01);
  });

  it('se quita, se pone, se mueve y se agranda; la caja y el bombo no se pueden quitar', () => {
    const fabrica = armarKit();
    const kit = armarKit({
      quitar: ['crash', 'caja', 'bombo'],
      poner: ['china'],
      ajustes: { ride: { x: 0.1, y: -0.05, talla: 1.2 }, bombo: { talla: 1.2 } },
    });
    const de = (piezas: readonly Pieza3D[], id: string) => piezas.find((p) => p.id === id);
    expect(de(kit, 'crash')).toBeUndefined();
    expect(de(kit, 'china')).toBeDefined();
    expect(de(kit, 'caja')).toBeDefined();
    expect(de(kit, 'ride')!.centro.x).toBeCloseTo(de(fabrica, 'ride')!.centro.x + 0.1);
    expect(de(kit, 'ride')!.r).toBeCloseTo(de(fabrica, 'ride')!.r * 1.2);
    // El bombo grande sigue apoyado en el piso.
    const b = de(kit, 'bombo')!;
    const f = de(fabrica, 'bombo')!;
    expect(b.centro.y - b.r).toBeCloseTo((f.centro.y - f.r) * 1.2);
  });

  it('un golpe siempre cae en algo, aunque el kit no tenga esa pieza', () => {
    expect(piezaExacta(52)).toBe('china');
    expect(piezaExacta(49)).toBe('crash');
    expect(piezaExacta(60)).toBeNull();
    const rock = new Set(armarKit().map((p) => p.id));
    expect(piezaEnKit('china', rock)).toBe('crash');
    expect(piezaEnKit('tom-piso-2', rock)).toBe('tom-piso');
    const minimo = new Set(['bombo', 'caja', 'hihat']);
    for (const p of [...PIEZAS_BATERIA, ...PIEZAS_EXTRA])
      expect(piezaEnKit(p.id, minimo), p.id).not.toBeNull();
  });

  it('el doble bombo alterna los pies en lo rápido y lo lento lo hace el derecho', () => {
    const rapido = [0, 0.1, 0.2, 0.3, 1, 1.5];
    expect(pies(rapido, true)).toEqual([false, true, false, true, false, false]);
    expect(pies(rapido, false)).toEqual(rapido.map(() => false));
  });
});
