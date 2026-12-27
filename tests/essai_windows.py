import os
import pathlib
import subprocess
import sys
import tempfile
import time
import winreg

import pyautogui
from PIL import Image, ImageGrab

RACINE = pathlib.Path(__file__).resolve().parent.parent
CAPTURES = RACINE / "captures"
CAPTURES.mkdir(exist_ok=True)
pyautogui.FAILSAFE = False


# [TES-04]
def photo(nom):
    pyautogui.screenshot().save(CAPTURES / f"{nom}.png")


def enregistrer():
    pyautogui.hotkey("ctrl", "s")
    time.sleep(5)
    pyautogui.press("enter")
    time.sleep(4)


def lire(x):
    return Image.open(image).convert("RGB").getpixel((x, 300))


image = pathlib.Path(tempfile.mkdtemp()) / "essai.png"
Image.new("RGB", (900, 600), "white").save(image)
subprocess.run([sys.argv[1], "/S"], check=True, timeout=180)
installee = pathlib.Path(os.environ["LOCALAPPDATA"]) / "Black-Lab PALETTE" / "black-lab-palette.exe"
for fin in ("png", "ora"):
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER, rf"Software\Classes\.{fin}\OpenWithProgids") as cle:
        winreg.QueryValueEx(cle, "BlackLabPALETTE.Image")
app = subprocess.Popen([str(installee), str(image)])
try:
    time.sleep(25)
    photo("ouverture")
    if app.poll() is not None:
        sys.exit("L'application s'est fermée toute seule.")
    l, h = pyautogui.size()
    pyautogui.moveTo(l * 0.52, h * 0.5)
    pyautogui.dragRel(l * 0.1, h * 0.05, duration=1, button="left")
    time.sleep(1)
    photo("trait")
    pyautogui.press("t")
    pyautogui.click(l * 0.45, h * 0.45)
    time.sleep(1)
    pyautogui.write("Labo", interval=0.1)
    time.sleep(1)
    photo("texte")
    pyautogui.press("escape")
    time.sleep(1)
    pyautogui.press("f5")
    time.sleep(3)
    pyautogui.hotkey("ctrl", "a")
    time.sleep(1)
    photo("selection")
    pyautogui.hotkey("ctrl", "c")
    time.sleep(3)
    copie = ImageGrab.grabclipboard()
    if getattr(copie, "size", None) != (900, 600):
        sys.exit(f"La copie n'est pas dans le presse-papiers : {copie}")
    pyautogui.hotkey("ctrl", "s")
    time.sleep(5)
    photo("enregistrement")
    pyautogui.press("enter")
    time.sleep(4)
    photo("fin")
    noirs = sum(p == (0, 0, 0) for p in Image.open(image).convert("RGB").get_flattened_data())
    if noirs < 5800:
        sys.exit(f"Le trait et le texte ne sont pas dans le fichier enregistré ({noirs} pixels noirs).")
    print(f"Trait et texte enregistrés : {noirs} pixels noirs.")

    # [TES-05]
    pyautogui.hotkey("ctrl", "shift", "f")
    time.sleep(2)
    pyautogui.hotkey("ctrl", "shift", "i")
    time.sleep(3)
    photo("inverser")
    enregistrer()
    noirs = sum(p == (0, 0, 0) for p in Image.open(image).convert("RGB").get_flattened_data())
    if noirs < 400000:
        sys.exit(f"Les couleurs ne sont pas inversées ({noirs} pixels noirs).")
    pyautogui.press("g")
    pyautogui.moveTo(l * 0.47, h * 0.4)
    pyautogui.dragTo(l * 0.53, h * 0.4, duration=1, button="left")
    time.sleep(1)
    photo("degrade")
    pyautogui.press("enter")
    time.sleep(2)
    enregistrer()
    gauche, droite = lire(20), lire(880)
    if gauche != (0, 0, 0) or droite != (255, 255, 255):
        sys.exit(f"Le dégradé n'est pas dans le fichier enregistré ({gauche}, {droite}).")
    pyautogui.press("l")
    pyautogui.click(l * 0.56, h * 0.4, button="right")
    time.sleep(1)
    pyautogui.moveTo(l * 0.44, h * 0.45)
    pyautogui.dragRel(0, h * 0.05, duration=1, button="left")
    time.sleep(1)
    photo("tampon")
    enregistrer()
    blancs = sum(p == (255, 255, 255) for p in Image.open(image).convert("RGB").crop((0, 0, 400, 600)).get_flattened_data())
    if blancs < 1000:
        sys.exit(f"Le tampon n'a rien copié ({blancs} pixels blancs).")
    print(f"Inversion, dégradé et tampon enregistrés : {blancs} pixels copiés.")
finally:
    app.kill()
