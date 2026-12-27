<img src="icones/logo.png" alt="" width="128">

# Black-Lab P.A.L.E.T.T.E.

**Photo And Layer Editing Tool for Touch-up & Export**

Un éditeur d'images et de photos léger pour Linux et Windows, dans l'esprit de Paint.NET : simple à prendre en main, assez puissant pour le quotidien.

![Maquette de l'interface](docs/apercu.png)

> Projet au tout début. L'image ci-dessus est une maquette : l'application n'est pas encore utilisable.

## Où en est le projet

- **Interface** : maquette validée, dans le dossier [maquette](maquette). Ouvrez `maquette/index.html` dans un navigateur pour l'essayer. Elle n'enregistre aucun fichier.
- **Moteur** : premières bases en Rust, dans le dossier [moteur](moteur). L'image est découpée en tuiles, avec des calques et un pinceau.
- **Essai du pinceau** : une petite application, dans le dossier [essai](essai), qui mesure la fluidité du dessin sur une grande image.

## Prévu pour la première version

- Ouvrir et enregistrer en PNG, JPEG et WebP
- Calques et annulation
- Pinceau, gomme, sélections, remplissage
- Texte et recadrage

Viendront ensuite les réglages de couleurs, les flous et les autres effets de la maquette. La lecture des fichiers PSD est à l'étude.

## Compiler l'essai du pinceau

Il faut Rust, Node.js, les [dépendances de Tauri](https://tauri.app/start/prerequisites/) et `wasm-bindgen-cli`.

```bash
rustup target add wasm32-unknown-unknown
```

```bash
./scripts/construire-page.sh
```

```bash
cd essai/app && npx @tauri-apps/cli@2 build
```

Les codes `[MOD-NN]` présents dans les sources sont expliqués dans [docs/REFERENCES.md](docs/REFERENCES.md).

## Licence

P.A.L.E.T.T.E. est sous licence [GPL-3.0](LICENSE).

La police Figtree, incluse dans la maquette et l'essai, est sous [licence OFL](docs/licences/Figtree-OFL.txt).
