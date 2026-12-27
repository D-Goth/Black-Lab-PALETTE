#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use moteur::{Document, Pinceau};
use serde::Deserialize;
use std::sync::Mutex;
use std::time::Instant;
use tauri::State;
use tauri::ipc::Response;

// [APP-01]
#[derive(Default)]
struct Etat(Mutex<Option<Document>>);

const COTE_MAX: usize = 12_000;

// [APP-02]
#[derive(Deserialize)]
struct Demande {
    taille: f32,
    durete: f32,
    debut: bool,
    fin: bool,
    limite: usize,
    points: Vec<[f32; 2]>,
}

#[tauri::command(async)]
fn ouvrir(etat: State<'_, Etat>, l: usize, h: usize, calques: usize) -> Result<(), String> {
    if l == 0 || h == 0 || l > COTE_MAX || h > COTE_MAX || calques > 20 {
        return Err("Taille refusée".into());
    }
    let mut document = Document::essai(l, h, calques);
    document.tout_salir();
    *etat.0.lock().map_err(|e| e.to_string())? = Some(document);
    Ok(())
}

#[tauri::command(async)]
fn fermer(etat: State<'_, Etat>) -> Result<(), String> {
    *etat.0.lock().map_err(|e| e.to_string())? = None;
    Ok(())
}

// [APP-03]
#[tauri::command(async)]
fn peindre(etat: State<'_, Etat>, demande: Demande) -> Result<Response, String> {
    let debut = Instant::now();
    let mut garde = etat.0.lock().map_err(|e| e.to_string())?;
    let document = garde.as_mut().ok_or("Aucune image")?;
    let taille = demande.taille.clamp(1.0, 2000.0);
    let mut points = demande.points.iter();
    if demande.debut
        && let Some([x, y]) = points.next()
    {
        let pinceau = Pinceau {
            taille,
            durete: demande.durete,
            couleur: [255, 92, 103],
            opacite: 210,
        };
        document.commencer(pinceau, *x, *y);
    }
    for [x, y] in points {
        document.vers(*x, *y);
    }
    if demande.fin {
        document.finir();
    }
    let mut sortie = Vec::new();
    document.rendre(&mut sortie, demande.limite);
    let duree = debut.elapsed().as_micros() as u32;
    sortie.extend_from_slice(&duree.to_le_bytes());
    Ok(Response::new(sortie))
}

#[tauri::command]
fn systeme() -> String {
    let coeurs = std::thread::available_parallelism().map_or(0, usize::from);
    format!(
        "{} {}, {coeurs} fils d'exécution",
        std::env::consts::OS,
        std::env::consts::ARCH
    )
}

fn main() {
    let resultat = tauri::Builder::default()
        .manage(Etat::default())
        .invoke_handler(tauri::generate_handler![ouvrir, fermer, peindre, systeme])
        .run(tauri::generate_context!());
    if let Err(e) = resultat {
        eprintln!("Black-Lab, essai du pinceau : {e}");
        std::process::exit(1);
    }
}
