#!/usr/bin/env python3
import pathlib

from PIL import Image, ImageDraw

RACINE = pathlib.Path(__file__).resolve().parent.parent
APP = RACINE / "essai" / "app" / "icons"
logo = Image.open(RACINE / "icones" / "logo.png").convert("RGBA")

# [ICO-01]
cote = 420
petit = logo.crop((97, 104, 97 + cote, 104 + cote))
fond = Image.new("RGBA", petit.size, "#262a31")
fond.alpha_composite(petit)
masque = Image.new("L", (cote * 2, cote * 2))
ImageDraw.Draw(masque).rounded_rectangle((0, 0, cote * 2 - 1, cote * 2 - 1), 170, fill=255)
fond.putalpha(masque.resize(petit.size, Image.LANCZOS))


# [ICO-02]
def taille(n):
    return (fond if n <= 48 else logo).resize((n, n), Image.LANCZOS)


for nom, n in {"32x32": 32, "128x128": 128, "128x128@2x": 256, "icon": 512}.items():
    taille(n).save(APP / f"{nom}.png")
tailles = [16, 24, 32, 48, 64, 128, 256]
images = [taille(n) for n in tailles]
images[-1].save(APP / "icon.ico", sizes=[(n, n) for n in tailles], append_images=images[:-1])
taille(48).save(RACINE / "maquette" / "logo.png")
