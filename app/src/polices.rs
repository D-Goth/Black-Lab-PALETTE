use std::collections::BTreeSet;

// [POL-01]
#[tauri::command(async)]
pub fn polices() -> Vec<String> {
    let mut base = fontdb::Database::new();
    base.load_system_fonts();
    noms(base.faces().filter_map(|f| f.families.first()))
}

fn noms<'a>(familles: impl Iterator<Item = &'a (String, fontdb::Language)>) -> Vec<String> {
    let mut noms = familles
        .map(|(nom, _)| nom.trim())
        .filter(|n| !n.is_empty() && !n.starts_with('.') && n.len() <= 100)
        .map(str::to_owned)
        .collect::<BTreeSet<_>>()
        .into_iter()
        .collect::<Vec<_>>();
    noms.sort_by_key(|n| n.to_lowercase());
    noms
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn les_familles_sont_triees_sans_doublon() {
        let f = ["Zed", "arial", ".cachee", "Arial Black", "arial", " "]
            .map(|n| (n.to_owned(), fontdb::Language::English_UnitedStates));
        assert_eq!(noms(f.iter()), ["arial", "Arial Black", "Zed"]);
    }
}
