use crate::erreurs::{Erreur, Resultat};
use std::fs;
use std::io::Write;
use std::path::Path;

// [STO-01]
pub fn ecrire(cible: &Path, octets: &[u8]) -> Resultat<()> {
    let cible = fs::canonicalize(cible).unwrap_or_else(|_| cible.to_path_buf());
    let parent = cible.parent().ok_or(Erreur::Introuvable)?;
    let droits = fs::metadata(&cible).map(|m| m.permissions()).ok();
    if droits.as_ref().is_some_and(fs::Permissions::readonly) {
        return Err(Erreur::Droits);
    }
    let mut temporaire = creer(parent)?;
    temporaire.write_all(octets)?;
    if let Some(droits) = droits {
        temporaire.as_file().set_permissions(droits)?;
    }
    temporaire.as_file().sync_all()?;
    temporaire.persist(&cible).map_err(|e| e.error)?;
    Ok(())
}

// [STO-02]
fn creer(dossier: &Path) -> std::io::Result<tempfile::NamedTempFile> {
    let mut b = tempfile::Builder::new();
    b.prefix(".palette-");
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        b.permissions(fs::Permissions::from_mode(0o666));
    }
    b.tempfile_in(dossier)
}

// [STO-03]
pub fn garder(cible: &Path, valeur: &serde_json::Value) -> Resultat<()> {
    let parent = cible.parent().ok_or(Erreur::Introuvable)?;
    fs::create_dir_all(parent)?;
    ecrire(cible, &serde_json::to_vec_pretty(valeur)?)
}

// [STO-04]
pub fn relire(cible: &Path) -> serde_json::Value {
    let Ok(octets) = fs::read(cible) else {
        return serde_json::Value::Null;
    };
    serde_json::from_slice(&octets).unwrap_or_else(|_| {
        let _ = fs::rename(cible, cible.with_extension("json.invalide"));
        serde_json::Value::Null
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn un_reglage_abime_est_mis_de_cote() {
        let t = tempfile::tempdir().unwrap();
        let cible = t.path().join("sous/x.json");
        garder(&cible, &serde_json::json!({ "a": 1 })).unwrap();
        assert_eq!(relire(&cible)["a"], 1);
        fs::write(&cible, "{abime").unwrap();
        assert!(relire(&cible).is_null());
        assert!(cible.with_extension("json.invalide").exists());
    }

    #[cfg(unix)]
    #[test]
    fn ecrire_garde_les_droits_et_les_liens() {
        use std::os::unix::fs::{PermissionsExt, symlink};
        let t = tempfile::tempdir().unwrap();
        let (vrai, lien) = (t.path().join("a.png"), t.path().join("b.png"));
        fs::write(&vrai, "1").unwrap();
        fs::set_permissions(&vrai, fs::Permissions::from_mode(0o640)).unwrap();
        symlink(&vrai, &lien).unwrap();
        ecrire(&lien, b"2").unwrap();
        assert_eq!(fs::read(&vrai).unwrap(), b"2");
        assert_eq!(
            fs::metadata(&vrai).unwrap().permissions().mode() & 0o777,
            0o640
        );
        assert!(fs::symlink_metadata(&lien).unwrap().is_symlink());
        fs::set_permissions(&vrai, fs::Permissions::from_mode(0o440)).unwrap();
        assert!(matches!(ecrire(&vrai, b"3"), Err(Erreur::Droits)));
        assert_eq!(fs::read_dir(t.path()).unwrap().count(), 2);
    }
}
