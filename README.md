<img src="icones/logo.png" alt="" width="128">

# Black-Lab P.A.L.E.T.T.E.

**Photo And Layer Editing Tool for Touch-up & Export**

Un éditeur d'images et de photos léger pour Linux et Windows : simple à prendre en main, assez puissant pour le quotidien.

![Interface de P.A.L.E.T.T.E.](docs/apercu.png)

## Télécharger

Les fichiers sont sur la [page des versions](https://github.com/D-Goth/Black-Lab-PALETTE/releases/latest).

- **Windows 10 et 11** : `windows-x64-setup.exe`. L'installateur n'a pas de certificat payant : Windows peut afficher un avertissement au premier lancement.
- **Ubuntu 22.04, Debian 12 et plus récents** : `linux-amd64.deb`.
- **Autres distributions** : `linux-x86_64.AppImage`, à rendre exécutable.

> Première version. Gardez une copie de vos images importantes.

## Ce qui fonctionne

- **Fichiers** : ouvrir et enregistrer en PNG, JPEG et WebP, ou en OpenRaster (`.ora`) pour garder les calques, avec le poids du fichier affiché avant d'enregistrer. L'orientation des photos et leur profil de couleurs sont respectés à l'ouverture.
- **Sélection** : rectangle, ellipse, lasso et baguette magique, à combiner entre eux ; déplacement des pixels ou du contour.
- **Dessin** : pinceau, gomme, crayon, pot de peinture et pipette, à la souris ou au stylet, avec la pression.
- **Dégradés** : linéaire, miroir, rond, losange ou cône, entre deux couleurs, vers la transparence ou pour estomper l'image, à ajuster avant de valider.
- **Tampon** : recopie une partie de l'image sur une autre, pour effacer un détail gênant.
- **Image** : recadrer, redimensionner, pivoter, retourner, changer la zone de dessin.
- **Presse-papiers** : copier et coller, y compris avec les autres applications.
- **Texte** : polices du système, gras, italique, souligné, barré, alignement et contour.
- **Couleurs** : luminosité, contraste, ombres, hautes lumières, teinte, saturation, température, niveaux, courbes, noir et blanc, sépia, inversion et postérisation, avec aperçu en direct.
- **Effets** : flou gaussien, flou de mouvement, pixelisation et netteté.
- **Calques** : opacité, 17 modes de fusion, ordre, fusion et aplatissement.
- **Historique** : jusqu'à 200 étapes, avec retour direct à l'une d'elles.
- **Grandes images** : jusqu'à 120 mégapixels, selon la carte graphique.
- **Interface** : fenêtres flottantes ou ancrées, 4 thèmes, fonds d'écran et effet de verre désactivable.

Les métadonnées des photos (date, lieu, appareil) ne sont pas recopiées dans le fichier enregistré.

## Prévu

- Autres effets (vignettage, contours, bruit…), déjà présents dans la [maquette](maquette)
- Lecture des fichiers PSD, à l'étude

## Mises à jour

L'application demande à GitHub, au démarrage, le numéro de la dernière version. Cette vérification se désactive dans les options. Une mise à jour ne s'installe qu'à votre demande, et seulement si sa signature est valide. Vos réglages ne sont jamais modifiés.

## Compiler

Il faut Rust, Python 3, Node.js, les [dépendances de Tauri](https://tauri.app/start/prerequisites/) et `wasm-bindgen-cli` 0.2.131.

```bash
rustup target add wasm32-unknown-unknown
```

```bash
./scripts/construire-page.sh
```

```bash
cd app && npx @tauri-apps/cli@2 build
```

## Organisation

- [moteur](moteur) : calques, pinceau, fusion et historique, en Rust.
- [page](page) : le moteur compilé en WebAssembly pour l'interface.
- [app](app) : l'application Tauri, avec l'interface dans `app/web`.
- [tests](tests) : scénarios de l'interface et essai sous Windows.

Les codes `[MOD-NN]` présents dans les sources sont expliqués dans [docs/REFERENCES.md](docs/REFERENCES.md).

## Licence

P.A.L.E.T.T.E. est sous licence [GPL-3.0](LICENSE).

La police Figtree, incluse dans l'application et la maquette, est sous [licence OFL](docs/licences/Figtree-OFL.txt).
