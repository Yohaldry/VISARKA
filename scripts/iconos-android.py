"""Genera los iconos de la app Android de VISARKA Domiciliarios a partir del logo.

Uso: python3 scripts/iconos-android.py ruta/logo.png
Escribe ic_launcher.png, ic_launcher_round.png e ic_launcher_foreground.png en cada
carpeta mipmap-* del proyecto Android (fondo blanco del icono adaptable en values) y la
pantalla de carga (splash.png) con el logo sobre fondo oscuro."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

RES = Path(__file__).resolve().parent.parent / 'android/app/src/main/res'
DENSIDADES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}

logo = Image.open(sys.argv[1]).convert('RGBA')
logo = logo.crop(logo.getbbox() or (0, 0, *logo.size))

def centrado(lado, proporcion, fondo=None, redondo=False):
    lienzo = Image.new('RGBA', (lado, lado), (0, 0, 0, 0))
    if fondo:
        mascara = Image.new('L', (lado, lado), 0)
        d = ImageDraw.Draw(mascara)
        if redondo:
            d.ellipse((0, 0, lado - 1, lado - 1), fill=255)
        else:
            d.rounded_rectangle((0, 0, lado - 1, lado - 1), radius=int(lado * 0.22), fill=255)
        lienzo.paste(Image.new('RGBA', (lado, lado), fondo), (0, 0), mascara)
    max_lado = int(lado * proporcion)
    l = logo.copy()
    l.thumbnail((max_lado, max_lado), Image.LANCZOS)
    lienzo.alpha_composite(l, ((lado - l.width) // 2, (lado - l.height) // 2))
    return lienzo

for nombre, f in DENSIDADES.items():
    carpeta = RES / f'mipmap-{nombre}'
    carpeta.mkdir(parents=True, exist_ok=True)
    base = int(48 * f)
    centrado(base, 0.72, (255, 255, 255, 255)).save(carpeta / 'ic_launcher.png')
    centrado(base, 0.66, (255, 255, 255, 255), redondo=True).save(carpeta / 'ic_launcher_round.png')
    # Icono adaptable: 108dp con zona segura de 66dp en el centro.
    centrado(int(108 * f), 0.55).save(carpeta / 'ic_launcher_foreground.png')

(RES / 'values/ic_launcher_background.xml').write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#FFFFFF</color>\n</resources>\n')
# Pantalla de carga: logo al centro sobre el fondo oscuro de la app.
for splash in RES.glob('drawable*/splash.png'):
    ancho, alto = Image.open(splash).size
    lienzo = Image.new('RGBA', (ancho, alto), (11, 15, 30, 255))
    l = logo.copy()
    l.thumbnail((int(min(ancho, alto) * 0.32),) * 2, Image.LANCZOS)
    lienzo.alpha_composite(l, ((ancho - l.width) // 2, (alto - l.height) // 2))
    lienzo.convert('RGB').save(splash)

print('Iconos y pantalla de carga generados en', RES)
