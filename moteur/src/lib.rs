mod copie;
mod degrade;
mod deplacement;
mod document;
mod flous;
mod fusion;
mod pinceau;
mod rendu;
mod retouche;
mod selection;
mod tons;
mod transformation;
mod tuiles;
mod zone;

pub use copie::Copie;
pub use document::{Calque, Document, Erreur, Pose, Vue, VueCalque};
pub use fusion::Mode;
pub use pinceau::Pinceau;
pub use retouche::Effet;
pub use selection::Combinaison;
pub use tons::courbe;
pub use transformation::Sens;
pub use tuiles::Cadre;
pub use zone::Recherche;

pub const COTE: usize = 256;
