mod deplacement;
mod document;
mod fusion;
mod pinceau;
mod rendu;
mod selection;
mod transformation;
mod tuiles;
mod zone;

pub use document::{Calque, Document, Erreur, Pose, Vue, VueCalque};
pub use fusion::Mode;
pub use pinceau::Pinceau;
pub use selection::Combinaison;
pub use transformation::Sens;
pub use tuiles::Cadre;
pub use zone::Recherche;

pub const COTE: usize = 256;
