use serde::{Serialize, Serializer};

// [ERR-01]
#[derive(Debug, thiserror::Error)]
pub enum Erreur {
    #[error("Ce fichier n'a pas été ouvert depuis l'application.")]
    AccesRefuse,
    #[error("Ce fichier n'existe pas ou n'existe plus.")]
    Introuvable,
    #[error("Droits insuffisants pour ce fichier ou ce dossier.")]
    Droits,
    #[error("Ce fichier n'est pas une image PNG, JPEG, WebP ou OpenRaster lisible.")]
    Illisible,
    #[error("Cette image est trop grande : la limite est de {0} pixels de côté et {1} mégapixels.")]
    TropGrande(u32, u64),
    #[error("Le format WebP est limité à 16383 pixels de côté.")]
    WebpTropGrand,
    #[error("« {0} » existe déjà. Choisissez un autre nom.")]
    Existe(String),
    #[error("Aucune image à enregistrer.")]
    RienAEnregistrer,
    #[error("Le presse-papiers ne contient pas d'image.")]
    PresseVide,
    #[error("Le presse-papiers n'est pas disponible.")]
    PresseFermee,
    #[error("Mise à jour : {0}")]
    MiseAJour(String),
    #[error("Erreur système : {0}")]
    Systeme(String),
}

// [ERR-02]
impl From<std::io::Error> for Erreur {
    fn from(e: std::io::Error) -> Self {
        match e.kind() {
            std::io::ErrorKind::NotFound => Self::Introuvable,
            std::io::ErrorKind::PermissionDenied | std::io::ErrorKind::ReadOnlyFilesystem => {
                Self::Droits
            }
            _ => Self::Systeme(e.to_string()),
        }
    }
}

impl From<serde_json::Error> for Erreur {
    fn from(e: serde_json::Error) -> Self {
        Self::Systeme(e.to_string())
    }
}

impl From<arboard::Error> for Erreur {
    fn from(e: arboard::Error) -> Self {
        match e {
            arboard::Error::ContentNotAvailable | arboard::Error::ConversionFailure => {
                Self::PresseVide
            }
            _ => Self::PresseFermee,
        }
    }
}

impl From<reqwest::Error> for Erreur {
    fn from(e: reqwest::Error) -> Self {
        Self::MiseAJour(if e.is_connect() || e.is_timeout() {
            "GitHub est injoignable.".into()
        } else {
            e.to_string()
        })
    }
}

impl From<tauri_plugin_updater::Error> for Erreur {
    fn from(e: tauri_plugin_updater::Error) -> Self {
        Self::MiseAJour(match e {
            tauri_plugin_updater::Error::Minisign(_) => {
                "la signature est invalide, rien n'a été installé.".into()
            }
            autre => autre.to_string(),
        })
    }
}

// [ERR-03]
impl Serialize for Erreur {
    fn serialize<S: Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        s.serialize_str(&self.to_string())
    }
}

pub type Resultat<T> = Result<T, Erreur>;
