import pathlib
import subprocess
import sys
import tempfile
import time

import pyautogui
from PIL import Image, ImageGrab

RACINE = pathlib.Path(__file__).resolve().parent.parent
CAPTURES = RACINE / "captures"
CAPTURES.mkdir(exist_ok=True)
pyautogui.FAILSAFE = False


# [TES-04]
def photo(nom):
    pyautogui.screenshot().save(CAPTURES / f"{nom}.png")


image = pathlib.Path(tempfile.mkdtemp()) / "essai.png"
Image.new("RGB", (900, 600), "white").save(image)
app = subprocess.Popen([sys.argv[1], str(image)])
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
    noirs = sum(p == (0, 0, 0) for p in Image.open(image).convert("RGB").getdata())
    if noirs < 500:
        sys.exit(f"Le trait n'est pas dans le fichier enregistré ({noirs} pixels noirs).")
    print(f"Trait enregistré : {noirs} pixels noirs.")
finally:
    app.kill()
