import json
import pathlib
import subprocess

RACINE = pathlib.Path(__file__).resolve().parent.parent
SORTIE = RACINE / "app" / "web" / "licences.txt"


# [LIC-01]
def main():
    sortie = subprocess.run(
        ["cargo", "metadata", "--format-version", "1", "--locked"],
        cwd=RACINE, check=True, capture_output=True, encoding="utf-8",
    ).stdout
    textes = {}
    for p in json.loads(sortie)["packages"]:
        if p["source"] is None:
            continue
        dossier = pathlib.Path(p["manifest_path"]).parent
        nom = f"{p['name']} {p['version']} ({p['license'] or 'voir le texte'})"
        fichiers = [
            f for f in sorted(dossier.iterdir())
            if f.is_file() and f.name.lower().startswith(("license", "licence", "copying", "notice", "unlicense"))
        ]
        corps = "\n\n".join(f.read_text("utf-8", "replace").strip() for f in fichiers)
        textes.setdefault(corps or "Texte de licence non fourni par la bibliothèque.", []).append(nom)
    police = (RACINE / "docs" / "licences" / "Figtree-OFL.txt").read_text("utf-8").strip()
    textes[police] = ["Police Figtree (OFL-1.1)"]
    blocs = sorted(textes.items(), key=lambda t: t[1][0].lower())
    trait = "\n\n" + "=" * 72 + "\n\n"
    SORTIE.write_text(
        trait.join("\n".join(noms) + "\n\n" + texte for texte, noms in blocs) + "\n", "utf-8"
    )
    print(f"{SORTIE.relative_to(RACINE)} : {sum(len(n) for _, n in blocs)} bibliothèques.")


main()
