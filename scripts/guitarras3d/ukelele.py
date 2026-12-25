"""
Ukelele de concierto propio de Impromptu: cuerpo de koa con boca, roseta y filete, puente de amarre
y clavijas a los dos lados. Todo se modela aquí, así que es del proyecto (GPL-3.0).

Un ukelele de concierto mide 0,381 m de cejuela a puente y la escena usa 0,648 m: todo va a 1,7
veces su tamaño (`medidaDe` en modelos.ts) y la mano crece igual, así que cubre más trastes.

Uso: blender -b --factory-startup --python scripts/guitarras3d/ukelele.py -- apps/web/public/modelos3d/ukelele
"""
import math
import os
import sys

from mathutils import Vector
from mathutils.geometry import tessellate_polygon

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from piezas import (ESCALA, alambre, curva, exportar, hacia_adentro, malla, mastil, placa,  # noqa: E402
                    rectangulo, torno, traste, trastes, tubo_vuelta)

CEJUELA, DOCE = 0.0595, 0.0748
FONDO_TABLA = -0.0066
CARA = FONDO_TABLA - 0.0002
FONDO = -0.112
FIN_TABLA = traste(18) + 0.012
BOCA, RADIO_BOCA = 0.512, 0.0475


def ancho(x):
    return CEJUELA + (DOCE - CEJUELA) * max(0, x) / traste(12)


def cuerda_z(s, x):
    # Igual que `cuerdaZ` de la app: el ancho deja de crecer en el traste 22.
    uso = ancho(min(x, traste(22))) * 0.84
    return (s - 1) * uso / 3 - uso / 2


def espejo(mitad):
    return mitad + [(x, -z) for x, z in reversed(mitad) if abs(z) > 1e-6]


# ------------------------------------------------------------------ cuerpo
SILUETA = curva(espejo([
    (0.3600, 0.0330), (0.3680, 0.0780), (0.3970, 0.1110), (0.4380, 0.1245), (0.4850, 0.1180),
    (0.5300, 0.1080), (0.5760, 0.1140), (0.6260, 0.1400), (0.6800, 0.1620), (0.7320, 0.1650),
    (0.7800, 0.1450), (0.8120, 0.1050), (0.8270, 0.0540), (0.8310, 0.0),
]))


def con_boca(nombre, pieza, contorno, y, r):
    """La tapa: plana, con el hueco redondo de la boca."""
    lados = 72
    hueco = [(BOCA + r * math.cos(2 * math.pi * i / lados), r * math.sin(2 * math.pi * i / lados)) for i in range(lados)]
    aros = [[Vector((x, z, 0)) for x, z in c] for c in (contorno, hueco)]
    puntos = [(x, y, z) for c in (contorno, hueco) for x, z in c]
    return malla(nombre, pieza, puntos, [tuple(t) for t in tessellate_polygon(aros)], mira='arriba')


# Aros y fondo: la tabla de siempre, con la tapa un pelo más abajo para que se vea la de la boca.
def aros(y0, y1, radio, pasos=6):
    n = len(SILUETA)
    perfil = [(0, y0), (0, y1 + radio)]
    perfil += [(radio * (1 - math.cos(a)), y1 + radio * (1 - math.sin(a))) for a in (math.pi / 2 * i / pasos for i in range(1, pasos + 1))]
    perfil.append((radio * 1.08, y1))
    verts = [(x, y, z) for d, y in perfil for x, z in hacia_adentro(SILUETA, d)]
    caras = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j)
             for i in range(len(perfil) - 1) for j in range(n)]
    caras.append(tuple(range((len(perfil) - 1) * n, len(perfil) * n)))
    return malla('aros', 'laca', verts, caras)


aros(CARA, FONDO, 0.010)
con_boca('tapa', 'laca', SILUETA, CARA, RADIO_BOCA)


def aro_plano(nombre, pieza, r0, r1, alto, lados=96):
    v = [(BOCA + r * math.cos(2 * math.pi * i / lados), CARA + alto, r * math.sin(2 * math.pi * i / lados)) for r in (r0, r1) for i in range(lados)]
    c = [(i, (i + 1) % lados, lados + (i + 1) % lados, lados + i) for i in range(lados)]
    return malla(nombre, pieza, v, c, mira='arriba')


# Boca: por dentro, oscura. Roseta de hueso entre dos líneas negras.
v, c, LB = [], [], 72
for r, y in ((RADIO_BOCA, CARA), (RADIO_BOCA, CARA - 0.0045), (0.0900, CARA - 0.0050), (0.0900, CARA - 0.0700)):
    v += [(BOCA + r * math.cos(2 * math.pi * i / LB), y, r * math.sin(2 * math.pi * i / LB)) for i in range(LB)]
for k in range(3):
    c += [(k * LB + i, k * LB + (i + 1) % LB, (k + 1) * LB + (i + 1) % LB, (k + 1) * LB + i) for i in range(LB)]
c.append(tuple(range(3 * LB, 4 * LB)))
malla('hueco', 'hueco', v, c, mira='adentro')
aro_plano('roseta_a', 'negro', 0.0515, 0.0528, 0.0003)
aro_plano('roseta_b', 'hueso', 0.0528, 0.0572, 0.0003)
aro_plano('roseta_c', 'negro', 0.0572, 0.0585, 0.0003)

# Filete claro en el canto de la tapa.
n = len(SILUETA)
fuera, dentro = hacia_adentro(SILUETA, -0.0006), hacia_adentro(SILUETA, 0.0028)
v = [(x, CARA - 0.0052, z) for x, z in fuera] + [(x, CARA + 0.0002, z) for x, z in fuera]
v += [(x, CARA + 0.0005, z) for x, z in hacia_adentro(SILUETA, 0.0002)] + [(x, CARA + 0.0005, z) for x, z in dentro]
malla('filete', 'hueso', v, [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(3) for i in range(n)])

# ------------------------------------------------------------------ mástil
mastil(ancho, -0.005, 0.372, FONDO_TABLA, (0.0250, 0.0290), (0.330, 0.052))
PALA = curva(espejo([
    (0.0, 0.0298), (-0.018, 0.0315), (-0.042, 0.0440), (-0.066, 0.0500), (-0.110, 0.0480),
    (-0.160, 0.0505), (-0.198, 0.0545), (-0.216, 0.0460), (-0.219, 0.0300), (-0.228, 0.0150), (-0.233, 0.0),
]))
CARA_PALA = -0.0095
placa('pala', 'mastil', PALA, CARA_PALA, CARA_PALA - 0.0200, 0.0024, 4)

w0, w1 = CEJUELA / 2, ancho(FIN_TABLA) / 2
tabla = [(0.0, w0), (FIN_TABLA, w1), (FIN_TABLA, -w1), (0.0, -w0)]
tabla = [(a[0] + (b[0] - a[0]) * i / 12, a[1] + (b[1] - a[1]) * i / 12)
         for a, b in zip(tabla, tabla[1:] + tabla[:1]) for i in range(12)]
placa('diapason', 'diapason', tabla, 0.0, FONDO_TABLA, 0.0008, 3)
placa('cejuela', 'hueso', rectangulo(-0.0055, 0.0, -w0, w0, 0.0008, 3), 0.0062, FONDO_TABLA - 0.003, 0.0010, 3)
trastes(18, ancho, 0.0014, 0.0017)
for f in (5, 7, 10, 12, 15):
    x = (traste(f - 1) + traste(f)) / 2
    for i, z in enumerate((ancho(x) * 0.27, -ancho(x) * 0.27) if f == 12 else (0,)):
        torno(f'marca_{f}_{i}', 'hueso', (x, 0, z), [(0.0040, -0.0002), (0.0040, 0.00015)], lados=30)

# ------------------------------------------------------------------ clavijas: dos por lado
POSTES = {4: (-0.068, 0.0330), 3: (-0.158, 0.0300), 2: (-0.158, -0.0300), 1: (-0.068, -0.0330)}
RADIO = {1: 0.00060, 2: 0.00072, 3: 0.00086, 4: 0.00064}
R_POSTE = 0.0050
for s, (x, z) in POSTES.items():
    lado = 1 if z > 0 else -1
    y = CARA_PALA
    torno(f'buje_{s}', 'metal', (x, y, z), [(0.0095, 0), (0.0095, 0.0010), (0.0080, 0.0018), (0.0062, 0.0019)])
    torno(f'poste_{s}', 'metal', (x, y, z), [(0.0056, 0.0015), (0.0054, 0.0030), (R_POSTE, 0.0040), (R_POSTE, 0.0115), (0.0056, 0.0130), (0.0052, 0.0138), (0.0022, 0.0140)])
    for k in range(4):
        tubo_vuelta(f'vuelta_{s}_{k}', 'nylon', x, y + 0.0098 - k * RADIO[s] * 2.05, z, R_POSTE, RADIO[s])
    canto = max(abs(q[1]) for q in PALA if abs(q[0] - x) < 0.006 and q[1] * lado > 0)
    atras = CARA_PALA - 0.0200
    placa(f'base_{s}', 'metal', rectangulo(x - 0.0120, x + 0.0120, *sorted((lado * (abs(z) - 0.011), lado * (canto - 0.003))), 0.0025), atras + 0.0002, atras - 0.0016, 0.0005, 3)
    torno(f'engranaje_{s}', 'metal', (x, atras - 0.0016, z), [(0.0085, 0), (0.0085, -0.0030), (0.0040, -0.0036), (0.0016, -0.0036)], lados=44, moleteado=0.09)
    eje_y = atras - 0.0042
    torno(f'eje_{s}', 'metal', (x + 0.0095, eje_y, 0),
          [(0.0021, lado * (abs(z) - 0.006)), (0.0021, lado * (canto + 0.006)), (0.0032, lado * (canto + 0.0066)), (0.0032, lado * (canto + 0.0085)), (0.0018, lado * (canto + 0.0095)), (0.0018, lado * (canto + 0.0140))], eje='z', lados=20)
    boton = [(x + 0.0095 + 0.0125 * math.cos(a), lado * (canto + 0.0215 + 0.0095 * math.sin(a))) for a in (2 * math.pi * i / 40 for i in range(40))]
    placa(f'llave_{s}', 'hueso', boton, eje_y + 0.0038, eje_y - 0.0038, 0.0034, 6)

# ------------------------------------------------------------------ puente
ALTO = 0.0086
placa('puente', 'diapason', curva([(0.6300, 0.0), (0.6310, 0.040), (0.6350, 0.0600), (0.6500, 0.0670), (0.6660, 0.0600), (0.6730, 0.040), (0.6740, 0.0),
                                   (0.6730, -0.040), (0.6660, -0.0600), (0.6500, -0.0670), (0.6350, -0.0600), (0.6310, -0.040)]), 0.0005, CARA - 0.0005, 0.0024, 4)
placa('hueso_puente', 'hueso', rectangulo(ESCALA, ESCALA + 0.0044, -0.0420, 0.0420, 0.0010, 3), ALTO - 0.0002, -0.001, 0.0012, 4)
placa('amarre', 'diapason', rectangulo(0.6600, 0.6705, -0.0430, 0.0430, 0.0014, 3), 0.0042, -0.001, 0.0012, 4)
cuerdas = {}
for s, (x, z) in POSTES.items():
    zp = cuerda_z(s, ESCALA)
    r = RADIO[s]
    alambre(f'cola_{s}', 'nylon', [(ESCALA + 0.0022, ALTO + r, zp), (ESCALA + 0.0044, ALTO - 0.0002 + r, zp), (0.6605, 0.0034, zp)], r)
    alambre(f'nudo_{s}', 'nylon', [(0.6598, 0.0044, zp + 0.0016), (0.6640, 0.0048, zp - 0.0012), (0.6690, 0.0047, zp + 0.0014), (0.6712, 0.0034, zp)], r)
    lado = 1 if z > 0 else -1
    cuerdas[s] = [(x, CARA_PALA + 0.0092, z - lado * (R_POSTE + r)), (0, 0.0062 + r, cuerda_z(s, 0)), (ESCALA + 0.0022, ALTO + r, zp)]
torno('boton', 'hueso', (0.8300, -0.060, 0), [(0.0060, 0), (0.0045, 0.0030), (0.0042, 0.0090), (0.0085, 0.0120), (0.0080, 0.0150), (0.0030, 0.0160)], eje='x', lados=28)

exportar('Ukelele', ancho, cuerdas)
