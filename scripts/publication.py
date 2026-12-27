import base64
import datetime
import json
import pathlib
import re
import shutil
import sys
import tomllib

RACINE = pathlib.Path(__file__).resolve().parent.parent
PAQUETS = RACINE / "target" / "release" / "bundle"
SORTIE = RACINE / "publication"
DEPOT = "https://github.com/D-Goth/Black-Lab-PALETTE"
FICHIERS = {
    "nsis/*-setup.exe": ("windows-x86_64-nsis", "windows-x64-setup.exe"),
    "deb/*.deb": ("linux-x86_64-deb", "linux-amd64.deb"),
    "appimage/*.AppImage": ("linux-x86_64-appimage", "linux-x86_64.AppImage"),
}


# [PUB-01]
def version():
    texte = (RACINE / "Cargo.toml").read_text("utf-8")
    return tomllib.loads(texte)["workspace"]["package"]["version"]


def notes(v):
    journal = (RACINE / "CHANGELOG.md").read_text("utf-8")
    m = re.search(rf"^## {re.escape(v)} — [^\n]+\n(.*?)(?=^## |\Z)", journal, re.M | re.S)
    if not m or not m[1].strip():
        sys.exit(f"Ajoutez une section « ## {v} — date » dans CHANGELOG.md")
    return m[1].strip() + "\n"


# [PUB-02]
def verifier(tag):
    if tag != f"v{version()}":
        sys.exit(f"Le tag {tag} ne correspond pas à la version {version()} de Cargo.toml")
    config = json.loads((RACINE / "app" / "tauri.conf.json").read_text("utf-8"))
    if not config["plugins"]["updater"]["pubkey"]:
        sys.exit("La clé publique manque dans app/tauri.conf.json")
    print(notes(version()), end="")


# [PUB-05]
def numero(texte):
    return base64.b64decode(base64.b64decode(texte).decode().splitlines()[1])[2:10]


def controler(signature):
    config = json.loads((RACINE / "app" / "tauri.conf.json").read_text("utf-8"))
    if numero(signature) != numero(config["plugins"]["updater"]["pubkey"]):
        sys.exit("La clé privée des secrets ne correspond pas à la clé publique de l'application.")


# [PUB-03]
def ranger():
    SORTIE.mkdir(exist_ok=True)
    trouves = 0
    for motif, (cible, fin) in FICHIERS.items():
        for f in PAQUETS.glob(motif):
            if f"_{version()}_" not in f.name:
                continue
            signature = f.with_name(f.name + ".sig")
            if not signature.is_file():
                sys.exit(f"Signature absente : {signature.name}")
            controler(signature.read_text("utf-8"))
            nom = f"Black-Lab-PALETTE-{version()}-{fin}"
            shutil.copy2(f, SORTIE / nom)
            (SORTIE / f"{cible}.json").write_text(
                json.dumps({"url": f"{DEPOT}/releases/download/v{version()}/{nom}",
                            "signature": signature.read_text("utf-8").strip()}), "utf-8")
            trouves += 1
    if not trouves:
        sys.exit("Aucun paquet à publier.")


# [PUB-04]
def assembler():
    cibles = {c: json.loads((SORTIE / f"{c}.json").read_text("utf-8")) for c, _ in FICHIERS.values()}
    cibles["windows-x86_64"] = cibles["windows-x86_64-nsis"]
    date = datetime.datetime.now(datetime.UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
    contenu = {"version": version(), "notes": notes(version()), "pub_date": date, "platforms": cibles}
    (SORTIE / "latest.json").write_text(json.dumps(contenu, ensure_ascii=False, indent=2), "utf-8")


match sys.argv[1:]:
    case ["verifier", tag]:
        verifier(tag)
    case ["ranger"]:
        ranger()
    case ["assembler"]:
        assembler()
    case _:
        sys.exit("Usage : publication.py verifier TAG | ranger | assembler")
