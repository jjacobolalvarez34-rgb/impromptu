"""
Bajo eléctrico propio de Impromptu (pedido 0l de Jacobo): cuatro clavijas, pastilla partida, puente
de cuatro silletas y escala larga. Todo se modela aquí, así que es del proyecto (GPL-3.0).

Medidas: la escena usa un mástil de 0,648 m de cejuela a puente. Un bajo de verdad mide 0,864 m, así
que todo va a 0,75 de su tamaño (`MEDIDA` en modelos.ts dice cuánto) y la mano se achica igual.
Ejes de la escena: x de la cejuela (0) al puente, y hacia la cara, z negativo del lado agudo.

Uso: blender -b --factory-startup --python scripts/guitarras3d/bajo.py -- apps/web/public/modelos3d/bajo
"""
import math
import os
import sys

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from piezas import (ESCALA, FIN, alambre, curva, exportar, hacia_adentro, mastil, placa,  # noqa: E402
                    rectangulo, torno, traste, trastes, tubo_vuelta)

CEJUELA, FINAL = 0.0305, 0.0470
FONDO_TABLA = -0.0045
CARA = -0.0095
ESPESOR = 0.0310
CUERDA_PUENTE = 0.0140  # separación entre cuerdas en las silletas


def ancho(x):
    return CEJUELA + (FINAL - CEJUELA) * max(0, min(1, x / FIN))


def cuerda_z(s, x):
    uso = ancho(x) * 0.84
    return (s - 1) * uso / 3 - uso / 2


# ------------------------------------------------------------------ cuerpo
CUERPO = [
    (0.432, 0.0238), (0.418, 0.0268), (0.398, 0.0370), (0.374, 0.0480), (0.349, 0.0560),
    (0.331, 0.0680), (0.330, 0.0840), (0.345, 0.0980), (0.382, 0.1105), (0.427, 0.1130),
    (0.472, 0.1050), (0.518, 0.0940), (0.562, 0.0925), (0.606, 0.1010), (0.652, 0.1120),
    (0.696, 0.1105), (0.728, 0.0890), (0.745, 0.0540), (0.749, 0.0130), (0.742, -0.0310),
    (0.722, -0.0710), (0.690, -0.1010), (0.648, -0.1190), (0.602, -0.1205), (0.560, -0.1085),
    (0.524, -0.0950), (0.489, -0.0900), (0.455, -0.0945), (0.424, -0.1025), (0.398, -0.1010),
    (0.383, -0.0880), (0.388, -0.0700), (0.406, -0.0540), (0.424, -0.0400), (0.432, -0.0290),
]


def rebaje(x, z, y):
    """Rebaje del antebrazo: la esquina de arriba, atrás, cae suave (solo en la cara)."""
    if y < CARA - 0.012:
        return 0
    k = max(0, min(1, (x - 0.60) / 0.10)) * max(0, min(1, (z - 0.060) / 0.05))
    return -0.007 * k * k * (3 - 2 * k)


placa('cuerpo', 'laca', curva(CUERPO), CARA, CARA - ESPESOR, 0.0085, 8, rebaje)

GOLPEADOR = [
    (0.424, 0.0280), (0.432, 0.0470), (0.462, 0.0610), (0.505, 0.0590), (0.545, 0.0490),
    (0.572, 0.0400), (0.580, 0.0200), (0.580, -0.0200), (0.588, -0.0420), (0.622, -0.0560),
    (0.668, -0.0600), (0.700, -0.0660), (0.704, -0.0800), (0.682, -0.0960), (0.645, -0.1070),
    (0.604, -0.1075), (0.566, -0.0960), (0.528, -0.0825), (0.490, -0.0775), (0.456, -0.0800),
    (0.432, -0.0760), (0.426, -0.0600), (0.434, -0.0420), (0.438, -0.0280), (0.436, 0.0),
]
borde = curva(GOLPEADOR)
placa('golpeador', 'golpeador', borde, CARA + 0.0020, CARA - 0.0002, 0.0007, 3)
for i, (x, z) in enumerate(hacia_adentro(borde, 0.0042)[8::26]):
    if x < 0.478 and abs(z) < 0.026:
        continue
    torno(f'tornillo_g{i}', 'metal', (x, CARA + 0.0019, z),
          [(0.0017, 0), (0.0016, 0.0005), (0.0009, 0.0008)], lados=14)

# ------------------------------------------------------------------ mástil
mastil(ancho, -0.004, 0.4745, FONDO_TABLA, (0.0120, 0.0142), (0.385, 0.018))

PALA = [
    (0.0, 0.01525), (-0.008, 0.0180), (-0.018, 0.0280), (-0.031, 0.0345), (-0.050, 0.0335),
    (-0.078, 0.0292), (-0.106, 0.0245), (-0.130, 0.0205), (-0.146, 0.0130), (-0.1530, 0.0),
    (-0.1500, -0.0150), (-0.1390, -0.0250), (-0.1210, -0.0275), (-0.098, -0.0250),
    (-0.070, -0.0212), (-0.042, -0.0180), (-0.018, -0.0160), (0.0, -0.01525),
]
CARA_PALA = -0.0062
placa('pala', 'mastil', curva(PALA), CARA_PALA, CARA_PALA - 0.0108, 0.0016, 4)

w0, w1 = CEJUELA / 2, ancho(0.4745) / 2
tabla = [(0.0, w0), (0.4745, w1), (0.4745, -w1), (0.0, -w0)]
tabla = [(a[0] + (b[0] - a[0]) * i / 12, a[1] + (b[1] - a[1]) * i / 12)
         for a, b in zip(tabla, tabla[1:] + tabla[:1]) for i in range(12)]
placa('diapason', 'diapason', tabla, 0.0, FONDO_TABLA, 0.0006, 3)
placa('cejuela', 'hueso', rectangulo(-0.004, 0.0, -w0, w0, 0.0006, 3), 0.0040, FONDO_TABLA - 0.002, 0.0006, 3)

trastes(22, ancho)
for f in (3, 5, 7, 9, 12, 15, 17, 19, 21):
    x = (traste(f - 1) + traste(f)) / 2
    lado = ancho(x) * 0.27
    for i, z in enumerate((lado, -lado) if f == 12 else (0,)):
        torno(f'marca_{f}_{i}', 'hueso', (x, 0, z), [(0.0027, -0.0002), (0.0027, 0.00012)], lados=28)
        torno(f'marca_canto_{f}_{i}', 'hueso', (x + (0.004 * (1 if z > 0 else -1) if f == 12 else 0), -0.0026, ancho(x) / 2),
              [(0.0009, -0.0002), (0.0009, 0.00015)], eje='z', lados=14)

# ------------------------------------------------------------------ clavijas
# La más grave va en el poste más cercano a la cejuela; las cuerdas pasan por dentro de los postes.
POSTES = {4: (-0.036, 0.0175), 3: (-0.064, 0.0092), 2: (-0.092, 0.0010), 1: (-0.120, -0.0072)}
RADIO = {1: 0.00076, 2: 0.00092, 3: 0.00108, 4: 0.00124}
RADIO_POSTE = 0.0044
for s, (x, z) in POSTES.items():
    y = CARA_PALA
    torno(f'buje_{s}', 'metal', (x, y, z), [(0.0074, 0), (0.0074, 0.0007), (0.0066, 0.0013), (0.0050, 0.0014)])
    torno(f'poste_{s}', 'metal', (x, y, z),
          [(0.0046, 0.001), (0.0044, 0.0022), (0.0038, 0.0034), (0.0038, 0.0072), (0.0046, 0.0086), (0.0044, 0.0094), (0.0022, 0.0095)])
    vueltas = 3
    r = RADIO[s]
    for k in range(vueltas):
        tubo_vuelta(f'vuelta_{s}_{k}', 'niquel', x, y + 0.0070 - k * r * 2.02, z, 0.0038, r)
    # Por detrás: la placa, el engranaje y el eje que sale por el canto hasta la llave.
    atras = CARA_PALA - 0.0108
    canto = max(q[1] for q in curva(PALA) if abs(q[0] - x) < 0.004)
    placa(f'base_{s}', 'metal', rectangulo(x - 0.0095, x + 0.0095, z - 0.0085, canto - 0.002, 0.002), atras + 0.0002, atras - 0.0012, 0.0004, 3)
    torno(f'engranaje_{s}', 'metal', (x, atras - 0.0012, z), [(0.0068, 0), (0.0068, -0.0022), (0.0030, -0.0026), (0.0014, -0.0026)], lados=44, moleteado=0.09)
    eje_y = atras - 0.0030
    torno(f'eje_{s}', 'metal', (x + 0.0076, eje_y, 0),
          [(0.0017, z - 0.006), (0.0017, canto + 0.004), (0.0024, canto + 0.0045), (0.0024, canto + 0.0060), (0.0013, canto + 0.0068), (0.0013, canto + 0.0100)], eje='z', lados=20)
    # Llave de trébol: tres lóbulos planos.
    trebol = []
    for i in range(60):
        a = 2 * math.pi * i / 60
        rr = 0.0078 * (0.80 + 0.20 * math.cos(3 * a))
        trebol.append((x + 0.0076 + rr * math.sin(a) * 1.12, canto + 0.0155 + rr * math.cos(a) * -1.0))
    placa(f'llave_{s}', 'metal', trebol, eje_y + 0.0014, eje_y - 0.0014, 0.0011, 5)
torno('guia', 'metal', (-0.052, CARA_PALA, -0.0088), [(0.0016, 0), (0.0016, 0.0050), (0.0050, 0.0054), (0.0050, 0.0064), (0.0030, 0.0070)], lados=28)

# ------------------------------------------------------------------ pastillas, puente y perillas
def pastilla(nombre, x0, x1, z0, z1, cuerdas):
    placa(nombre, 'negro', rectangulo(x0, x1, z0, z1, 0.0030), -0.0008, CARA - 0.001, 0.0011, 5)
    for s in cuerdas:
        x = (x0 + x1) / 2
        z = cuerda_z(s, FIN) + (-1.5 + (s - 1)) * (CUERDA_PUENTE - FINAL * 0.28) * (x - FIN) / (ESCALA - FIN)
        for d in (-0.0030, 0.0030):
            torno(f'iman_{nombre}_{s}_{d}', 'metal', (x, -0.0010, z + d), [(0.0019, 0), (0.0019, 0.0006), (0.0016, 0.0009)], lados=18)


pastilla('pastilla_graves', 0.5020, 0.5225, -0.0010, 0.0290, (3, 4))
pastilla('pastilla_agudas', 0.5245, 0.5450, -0.0290, 0.0010, (1, 2))
pastilla('pastilla_puente', 0.5890, 0.6020, -0.0315, 0.0315, (1, 2, 3, 4))

placa('puente', 'metal', rectangulo(0.6260, 0.6880, -0.0305, 0.0305, 0.0022), CARA + 0.0020, CARA - 0.0002, 0.0005, 3)
placa('puente_tope', 'metal', rectangulo(0.6845, 0.6880, -0.0305, 0.0305, 0.0010), CARA + 0.0105, CARA, 0.0006, 3)
ALTO_SILLETA = 0.0062
for s in range(1, 5):
    z = (s - 2.5) * CUERDA_PUENTE
    x = ESCALA + 0.0006 + 0.0014 * s
    torno(f'silleta_{s}', 'metal', (x, ALTO_SILLETA - 0.0048 - RADIO[s], z),
          [(0.0030, -0.0062), (0.0044, -0.0056)] + [(0.0044 - 0.0004 * (i % 2), -0.0050 + i * 0.0010) for i in range(11)] + [(0.0044, 0.0056), (0.0030, 0.0062)], eje='z', lados=26)
    torno(f'tornillo_p{s}', 'metal', (0, CARA + 0.0052, z), [(0.0011, x + 0.003), (0.0011, 0.6845), (0.0011, 0.6880), (0.0022, 0.6881), (0.0022, 0.6900), (0.0016, 0.6904)], eje='x', lados=16)
    for d in (-0.0038, 0.0038):
        torno(f'patita_{s}_{d}', 'metal', (x, CARA + 0.0018, z + d), [(0.0009, 0), (0.0009, 0.0125), (0.0005, 0.0128)], lados=10)
    # La cuerda sigue de la silleta al tope del puente.
    alambre(f'cola_{s}', 'niquel', [(ESCALA + 0.002, ALTO_SILLETA, z), (x + 0.002, ALTO_SILLETA - 0.0003, z), (0.6850, CARA + 0.0072, z)], RADIO[s])
    torno(f'bola_{s}', 'metal', (0.6880, CARA + 0.0072, z), [(0.0015, 0), (0.0026, 0.0004), (0.0026, 0.0024), (0.0015, 0.0028)], eje='x', lados=18)

for i, (x, z) in enumerate(((0.6120, -0.0790), (0.6400, -0.0835), (0.6670, -0.0815))):
    r = 0.0078 if i < 2 else 0.0066
    torno(f'perilla_{i}', 'metal', (x, CARA + 0.0020, z), [(r, 0.0006), (r, 0.0098)], lados=64, moleteado=0.045)
    torno(f'perilla_tapa_{i}', 'metal', (x, CARA + 0.0118, z), [(r * 0.97, 0), (r * 0.90, 0.0009), (r * 0.55, 0.0013), (r * 0.1, 0.0014)], lados=40)
torno('salida', 'metal', (0.6900, CARA + 0.0018, -0.0800), [(0.0062, 0), (0.0062, 0.0012), (0.0046, 0.0024), (0.0030, 0.0024), (0.0028, 0.0004)], lados=6 * 6)
for nombre, x, z, s in (('correa_a', 0.3290, 0.0760, -1), ('correa_b', 0.7490, 0.0100, 1)):
    torno(nombre, 'metal', (x, CARA - ESPESOR / 2, z), [(0.0050, -s * 0.001), (0.0032, s * 0.002), (0.0030, s * 0.0065), (0.0058, s * 0.0088), (0.0056, s * 0.0105), (0.0020, s * 0.0110)], eje='x', lados=28)

exportar('Bajo', ancho, {
    s: [(x, CARA_PALA + 0.0066, z - RADIO_POSTE - RADIO[s] * 0.5), (0, 0.0042, cuerda_z(s, 0)),
        (ESCALA + 0.002, ALTO_SILLETA, (s - 2.5) * CUERDA_PUENTE)]
    for s, (x, z) in POSTES.items()
})
