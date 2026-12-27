#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commandes;
mod erreurs;
mod fichiers;
mod images;
mod maj;
mod ora;
mod polices;
mod stockage;

use commandes::{EnAttente, Lieux};
use fichiers::Fichiers;
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::sync::PoisonError;
use tauri::{
    AppHandle, DragDropEvent, Emitter, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_window_state::StateFlags;

const FENETRE: &str = "principale";

// [APP-01]
fn arguments(liste: impl IntoIterator<Item = String>, depuis: &Path) -> Vec<PathBuf> {
    liste
        .into_iter()
        .skip(1)
        .filter(|a| !a.starts_with('-'))
        .map(|a| depuis.join(a))
        .collect()
}

// [APP-02]
fn ouvrir(app: &AppHandle, chemins: &[PathBuf]) {
    let fiches = app.state::<Fichiers>().autoriser(chemins);
    if !fiches.is_empty() {
        let _ = app.emit_to(FENETRE, "ouvrir", fiches);
    }
}

// [APP-03]
fn navigation_permise(adresse: &tauri::Url) -> bool {
    match adresse.scheme() {
        "tauri" => adresse.host_str() == Some("localhost"),
        "http" | "https" => adresse.host_str() == Some("tauri.localhost"),
        _ => false,
    }
}

// [APP-04]
fn lancer() -> tauri::Result<()> {
    let retenu = StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED;
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, dossier| {
            if let Some(f) = app.get_webview_window(FENETRE) {
                let _ = f.unminimize();
                let _ = f.set_focus();
            }
            ouvrir(app, &arguments(args, Path::new(&dossier)));
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_window_state::Builder::new()
                .with_state_flags(retenu)
                .with_filename("fenetre.json")
                .build(),
        )
        .setup(|app| {
            let config = app.path().app_config_dir()?;
            let ici = std::env::current_dir().unwrap_or_default();
            let fichiers = Fichiers::default();
            let attente = EnAttente::default();
            *attente.0.lock().unwrap_or_else(PoisonError::into_inner) =
                fichiers.autoriser(&arguments(std::env::args(), &ici));
            app.manage(fichiers);
            app.manage(attente);
            app.manage(commandes::Export::default());
            app.manage(commandes::Presse::default());
            app.manage(Lieux {
                reglages: config.join("reglages.json"),
            });
            WebviewWindowBuilder::new(app, FENETRE, WebviewUrl::default())
                .title("Black-Lab P.A.L.E.T.T.E.")
                .inner_size(1360.0, 860.0)
                .min_inner_size(560.0, 420.0)
                .decorations(false)
                .on_navigation(navigation_permise)
                .build()?;
            Ok(())
        })
        .on_window_event(|fenetre, evenement| {
            if let WindowEvent::DragDrop(DragDropEvent::Drop { paths, .. }) = evenement {
                ouvrir(fenetre.app_handle(), paths);
            }
        })
        .invoke_handler(tauri::generate_handler![
            commandes::demarrer,
            commandes::choisir_images,
            commandes::lire_pile,
            commandes::lire_calque,
            commandes::lire_image,
            commandes::preparer_export,
            commandes::ajouter_calque,
            commandes::peser,
            commandes::oublier_export,
            commandes::enregistrer,
            commandes::enregistrer_sous,
            commandes::garder_reglages,
            commandes::copier,
            commandes::coller,
            polices::polices,
            maj::verifier_maj,
            maj::installer_maj,
            maj::ouvrir_lien,
        ])
        .run(tauri::generate_context!())
}

fn main() -> ExitCode {
    match lancer() {
        Ok(()) => ExitCode::SUCCESS,
        Err(erreur) => {
            eprintln!("Black-Lab P.A.L.E.T.T.E. : {erreur}");
            ExitCode::FAILURE
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn seule_l_application_est_navigable() {
        for (adresse, attendu) in [
            ("tauri://localhost/index.html", true),
            ("http://tauri.localhost/", true),
            ("https://exemple.fr/", false),
            ("file:///etc/passwd", false),
        ] {
            assert_eq!(navigation_permise(&adresse.parse().unwrap()), attendu);
        }
    }

    #[test]
    fn les_arguments_relatifs_partent_du_dossier_courant() {
        let a = ["palette", "--x", "photo.jpg"].map(String::from);
        assert_eq!(
            arguments(a, Path::new("/srv")),
            [Path::new("/srv").join("photo.jpg")]
        );
    }
}
