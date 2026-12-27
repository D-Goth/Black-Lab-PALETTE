mod document;
mod fusion;
mod pinceau;
mod rendu;
mod tuiles;

pub use document::{Calque, Document, Erreur, Vue, VueCalque};
pub use fusion::Mode;
pub use pinceau::Pinceau;
pub use tuiles::Cadre;

pub const COTE: usize = 256;
