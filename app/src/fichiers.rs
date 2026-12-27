use crate::erreurs::{Erreur, Resultat};
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, PoisonError};

// [FIC-01]
#[derive(Default)]
pub struct Fichiers(Mutex<Vec<PathBuf>>);

// [FIC-02]
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Fiche {
    pub id: usize,
    pub nom: String,
}

pub fn nom(chemin: &Path) -> String {
    chemin
        .file_name()
        .map_or_else(String::new, |n| n.to_string_lossy().into_owned())
}

impl Fichiers {
    fn liste(&self) -> MutexGuard<'_, Vec<PathBuf>> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }

    // [FIC-03]
    pub fn autoriser(&self, chemins: &[PathBuf]) -> Vec<Fiche> {
        chemins
            .iter()
            .filter(|c| c.is_file())
            .map(|c| self.ajouter(c))
            .collect()
    }

    pub fn ajouter(&self, chemin: &Path) -> Fiche {
        let mut liste = self.liste();
        let id = liste.iter().position(|c| c == chemin).unwrap_or_else(|| {
            liste.push(chemin.to_path_buf());
            liste.len() - 1
        });
        Fiche {
            id,
            nom: nom(chemin),
        }
    }

    // [FIC-04]
    pub fn chemin(&self, id: usize) -> Resultat<PathBuf> {
        self.liste().get(id).cloned().ok_or(Erreur::AccesRefuse)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn seuls_les_fichiers_autorises_ont_un_numero() {
        let t = tempfile::tempdir().unwrap();
        let image = t.path().join("a.png");
        std::fs::write(&image, "x").unwrap();
        let f = Fichiers::default();
        let absent = t.path().join("absent.png");
        let fiches = f.autoriser(&[t.path().into(), absent, image.clone(), image.clone()]);
        assert_eq!(fiches.len(), 2);
        assert_eq!(fiches[0], fiches[1]);
        assert_eq!(f.chemin(fiches[0].id).unwrap(), image);
        assert!(matches!(f.chemin(1), Err(Erreur::AccesRefuse)));
    }
}
