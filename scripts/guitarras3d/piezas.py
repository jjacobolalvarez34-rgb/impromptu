"""
Piezas de Blender que comparten los instrumentos de cuerda propios (`bajo.py`, `ukelele.py`).

Ejes de la escena: x de la cejuela (0) al puente (0,648), y hacia la cara, z negativo del lado agudo.
Cada malla lleva el nombre de su material y la app la viste (`pintarPorNombre` en escena.ts).
"""
import math
import os
import sys

import bmesh
import bpy

ESCALA = 0.648


def traste(f):
    return ESCALA * (1 - 2 ** (-f / 12))


FIN = traste(22)

bpy.ops.wm.read_factory_settings(use_empty=True)
materiales = {}


def material(nombre):
    if nombre not in materiales:
        materiales[nombre] = bpy.data.materials.new(nombre)
    return materiales[nombre]


def malla(nombre, pieza, verts, caras, angulo=35, mira=None):
    """
    `pieza` es el nombre del material: la app viste cada uno (modelos.ts). `mira` es para las piezas
    abiertas, que no tienen un afuera claro: 'arriba' (hacia la cara) o 'adentro' (un hueco).
    """
    m = bpy.data.meshes.new(nombre)
    m.from_pydata([(x, -z, y) for x, y, z in verts], [], caras)
    m.validate()
    b = bmesh.new()
    b.from_mesh(m)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    if mira == 'adentro' or (mira == 'arriba' and sum(c.normal.z * c.calc_area() for c in b.faces) < 0):
        bmesh.ops.reverse_faces(b, faces=b.faces)
    bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 4], ngon_method='EAR_CLIP')
    b.to_mesh(m)
    b.free()
    m.polygons.foreach_set('use_smooth', [True] * len(m.polygons))
    m.set_sharp_from_angle(angle=math.radians(angulo))
    m.materials.append(material(pieza))
    o = bpy.data.objects.new(nombre, m)
    bpy.context.scene.collection.objects.link(o)
    return o


def curva(puntos, por_tramo=10):
    """Curva cerrada suave por los puntos (Catmull-Rom centrípeta)."""
    n = len(puntos)
    salida = []
    for i in range(n):
        p = [puntos[(i + k - 1) % n] for k in range(4)]
        t = [0.0]
        for a, b in zip(p, p[1:]):
            t.append(t[-1] + max(1e-6, math.dist(a, b)) ** 0.5)
        for j in range(por_tramo):
            u = t[1] + (t[2] - t[1]) * j / por_tramo

            def mez(a, b, ta, tb):
                k = (u - ta) / (tb - ta)
                return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)

            a1, a2, a3 = (mez(p[q], p[q + 1], t[q], t[q + 1]) for q in range(3))
            b1, b2 = mez(a1, a2, t[0], t[2]), mez(a2, a3, t[1], t[3])
            salida.append(mez(b1, b2, t[1], t[2]))
    return salida


def hacia_adentro(contorno, d):
    n = len(contorno)
    area = sum(contorno[i][0] * contorno[(i + 1) % n][1] - contorno[(i + 1) % n][0] * contorno[i][1] for i in range(n))
    s = 1 if area > 0 else -1
    salida = []
    for i in range(n):
        ax, az = contorno[i - 1]
        bx, bz = contorno[(i + 1) % n]
        tx, tz = bx - ax, bz - az
        largo = math.hypot(tx, tz) or 1
        salida.append((contorno[i][0] - s * tz / largo * d, contorno[i][1] + s * tx / largo * d))
    return salida


def placa(nombre, pieza, contorno, arriba, abajo, radio, pasos=6, hunde=None):
    """Tabla con el canto redondeado: anillos hacia adentro arriba y abajo, y las dos tapas."""
    # Las tapas empiezan apenas pasado el canto: más adentro, en la punta de un cuerno se cruzarían.
    perfil = [(radio * 1.08, arriba)]
    perfil += [(radio * (1 - math.sin(a)), arriba - radio * (1 - math.cos(a)))
               for a in (math.pi / 2 * i / pasos for i in range(pasos + 1))]
    perfil += [(radio * (1 - math.cos(a)), abajo + radio * (1 - math.sin(a)))
               for a in (math.pi / 2 * i / pasos for i in range(pasos + 1))]
    perfil += [(radio * 1.08, abajo)]
    n = len(contorno)
    verts, caras = [], []
    for d, y in perfil:
        for x, z in hacia_adentro(contorno, d):
            verts.append((x, y + (hunde(x, z, y) if hunde else 0), z))
    for i in range(len(perfil) - 1):
        for j in range(n):
            a, b = i * n + j, i * n + (j + 1) % n
            caras.append((a, b, b + n, a + n))
    caras.append(tuple(range(n)))
    caras.append(tuple(range((len(perfil) - 1) * n, len(perfil) * n)))
    return malla(nombre, pieza, verts, caras)


def torno(nombre, pieza, centro, perfil, eje='y', lados=32, moleteado=0.0):
    """Pieza de revolución: `perfil` son pares (radio, alto) a lo largo del eje."""
    verts, caras = [], []
    for r, h in perfil:
        for k in range(lados):
            a = 2 * math.pi * k / lados
            rr = r * (1 - (moleteado if k % 2 else 0))
            u, v = rr * math.cos(a), rr * math.sin(a)
            p = {'y': (u, h, v), 'x': (h, u, v), 'z': (u, v, h)}[eje]
            verts.append(tuple(c + q for c, q in zip(centro, p)))
    for i in range(len(perfil) - 1):
        for k in range(lados):
            a, b = i * lados + k, i * lados + (k + 1) % lados
            caras.append((a, b, b + lados, a + lados))
    caras += [tuple(range(lados)), tuple(range((len(perfil) - 1) * lados, len(perfil) * lados))]
    return malla(nombre, pieza, verts, caras)


def rectangulo(x0, x1, z0, z1, r, pasos=6):
    puntos = []
    for cx, cz, a0 in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
        for i in range(pasos + 1):
            a = math.radians(a0 + 90 * i / pasos)
            puntos.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return puntos


def alambre(nombre, pieza, puntos, r, lados=10):
    verts, caras = [], []
    for x, y, z in puntos:
        for k in range(lados):
            a = 2 * math.pi * k / lados
            verts.append((x, y + r * math.cos(a), z + r * math.sin(a)))
    for i in range(len(puntos) - 1):
        for k in range(lados):
            a, b = i * lados + k, i * lados + (k + 1) % lados
            caras.append((a, b, b + lados, a + lados))
    return malla(nombre, pieza, verts, caras)


def tubo_vuelta(nombre, pieza, x, y, z, r_poste, r, lados=36):
    """Una vuelta de cuerda enrollada en su poste."""
    v, c = [], []
    for i in range(lados):
        a = 2 * math.pi * i / lados
        for j in range(8):
            b = 2 * math.pi * j / 8
            rr = r_poste + r + r * math.cos(b)
            v.append((x + rr * math.cos(a), y + r * math.sin(b), z + rr * math.sin(a)))
    n = lados * 8
    for i in range(lados):
        for j in range(8):
            p, q = i * 8 + j, i * 8 + (j + 1) % 8
            c.append((p, q, (q + 8) % n, (p + 8) % n))
    return malla(nombre, pieza, v, c)


def trastes(cuantos, ancho, medio=0.00105, alto=0.00125):
    for f in range(1, cuantos + 1):
        x, w = traste(f), ancho(traste(f)) / 2 - 0.0008
        v, c = [], []
        for z in (-w, -w + 0.0008, w - 0.0008, w):
            h = alto * 0.32 if abs(z) == w else alto
            for k in range(9):
                a = math.pi * k / 8
                v.append((x + medio * math.cos(a), h * math.sin(a) - 0.0001, z))
        for i in range(3):
            for k in range(8):
                a = i * 9 + k
                c.append((a, a + 1, a + 10, a + 9))
        c += [tuple(range(9)), tuple(range(27, 36))]
        malla(f'traste_{f:02d}', 'niquel', v, c, 50)


def mastil(ancho, x0, x1, fondo_tabla, hondo, talon, pieza='mastil', lados=20, pasos=40):
    """Mango de media caña; `talon` es (dónde empieza, cuánto baja) al llegar al cuerpo."""
    verts, caras = [], []
    xs = [x0 + (x1 - x0) * i / pasos for i in range(pasos + 1)]
    for x in xs:
        w = ancho(x) / 2
        t = max(0, min(1, (x - talon[0]) / 0.035))
        h = hondo[0] + (hondo[1] - hondo[0]) * max(0, x) / FIN + talon[1] * t * t * (3 - 2 * t)
        forma = 2.3 + 6 * t
        for k in range(lados + 1):
            a = math.pi * k / lados
            c, s = math.cos(a), math.sin(a)
            verts.append((x, fondo_tabla - h * abs(s) ** (2 / forma),
                          w * math.copysign(abs(c) ** (2 / forma), c)))
    n = lados + 1
    for i in range(len(xs) - 1):
        for k in range(lados):
            a = i * n + k
            caras.append((a, a + 1, a + 1 + n, a + n))
        caras.append((i * n, (i + 1) * n, (i + 1) * n + lados, i * n + lados))
    caras += [tuple(range(n)), tuple(range((len(xs) - 1) * n, len(xs) * n))]
    return malla('mastil', pieza, verts, caras)


def punto(nombre, x, y, z):
    o = bpy.data.objects.new(nombre, None)
    o.location = (x, -z, y)
    bpy.context.scene.collection.objects.link(o)


def exportar(prefijo, ancho, cuerdas):
    """Una malla por material, los puntos de referencia y el archivo. `cuerdas`: {n: [puntos]}."""
    for nombre in list(materiales):
        grupo = [o for o in bpy.context.scene.objects if o.data and o.data.materials[0].name == nombre]
        bpy.ops.object.select_all(action='DESELECT')
        for o in grupo:
            o.select_set(True)
        bpy.context.view_layer.objects.active = grupo[0]
        if len(grupo) > 1:
            bpy.ops.object.join()
        grupo[0].name = f'{prefijo}_{nombre}'
    for f in range(23):
        punto(f'Impromptu_traste_{f:02d}', traste(f), 0.004, 0)
    for nombre, x in (('00', 0), ('12', traste(12))):
        punto(f'Impromptu_borde_{nombre}_agudo', x, 0.004, -ancho(x) / 2)
        punto(f'Impromptu_borde_{nombre}_grave', x, 0.004, ancho(x) / 2)
    for s, puntos in cuerdas.items():
        for k, p in enumerate(puntos):
            punto(f'Impromptu_cuerda_{s}_{k}', *p)
    salida = sys.argv[sys.argv.index('--') + 1]
    os.makedirs(salida, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(salida, 'guitarra.gltf'), export_format='GLTF_SEPARATE',
                              export_yup=True, export_apply=True, export_texcoords=False, export_animations=False)
    print('TRIANGULOS', sum(len(p.vertices) - 2 for o in bpy.context.scene.objects if o.type == 'MESH' for p in o.data.polygons))
