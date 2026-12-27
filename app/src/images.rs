use crate::erreurs::{Erreur, Resultat};
use image::codecs::jpeg::JpegEncoder;
use image::codecs::png::{CompressionType, FilterType, PngEncoder};
use image::{
    DynamicImage, ExtendedColorType, ImageDecoder, ImageEncoder, ImageFormat, ImageReader, Limits,
    RgbaImage,
};
use moxcms::{ColorProfile, DataColorSpace, Layout, TransformOptions};
use serde::{Deserialize, Serialize};
use std::io::Cursor;

pub const COTE_MAX: u32 = 16_384;
pub const PIXELS_MAX: u64 = 120_000_000;

// [IMG-01]
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Format {
    Png,
    Jpeg,
    Webp,
    Ora,
}

impl Format {
    pub fn extensions(self) -> &'static [&'static str] {
        match self {
            Format::Png => &["png"],
            Format::Jpeg => &["jpg", "jpeg"],
            Format::Webp => &["webp"],
            Format::Ora => &["ora"],
        }
    }

    pub fn nom(self) -> &'static str {
        match self {
            Format::Png => "PNG",
            Format::Jpeg => "JPEG",
            Format::Webp => "WebP",
            Format::Ora => "OpenRaster",
        }
    }
}

// [IMG-02]
pub fn verifier(l: u32, h: u32) -> Resultat<()> {
    let trop = l > COTE_MAX || h > COTE_MAX || u64::from(l) * u64::from(h) > PIXELS_MAX;
    if trop {
        return Err(Erreur::TropGrande(COTE_MAX, PIXELS_MAX / 1_000_000));
    }
    if l == 0 || h == 0 {
        return Err(Erreur::Illisible);
    }
    Ok(())
}

// [IMG-03]
pub fn lire(octets: &[u8]) -> Resultat<(RgbaImage, Format)> {
    let illisible = |_| Erreur::Illisible;
    let mut lecteur = ImageReader::new(Cursor::new(octets)).with_guessed_format()?;
    let mut limites = Limits::default();
    limites.max_alloc = Some(PIXELS_MAX * 8);
    lecteur.limits(limites);
    let format = match lecteur.format() {
        Some(ImageFormat::Png) => Format::Png,
        Some(ImageFormat::Jpeg) => Format::Jpeg,
        Some(ImageFormat::WebP) => Format::Webp,
        _ => return Err(Erreur::Illisible),
    };
    let mut decodeur = lecteur.into_decoder().map_err(illisible)?;
    let (l, h) = decodeur.dimensions();
    verifier(l, h)?;
    let profil = decodeur.icc_profile().ok().flatten();
    let sens = decodeur.orientation().ok();
    let mut image = DynamicImage::from_decoder(decodeur).map_err(illisible)?;
    if let Some(sens) = sens {
        image.apply_orientation(sens);
    }
    let mut image = image.into_rgba8();
    if let Some(profil) = profil {
        convertir(&mut image, &profil);
    }
    Ok((image, format))
}

// [IMG-04]
fn convertir(image: &mut RgbaImage, profil: &[u8]) {
    let Ok(source) = ColorProfile::new_from_slice(profil) else {
        return;
    };
    if source.color_space != DataColorSpace::Rgb {
        return;
    }
    let srgb = ColorProfile::new_srgb();
    let options = TransformOptions::default();
    let Ok(t) = source.create_transform_8bit(Layout::Rgba, &srgb, Layout::Rgba, options) else {
        return;
    };
    let mut converti = vec![0; image.len()];
    if t.transform(image, &mut converti).is_ok() {
        image.copy_from_slice(&converti);
    }
}

// [IMG-05]
pub fn ecrire(pixels: &[u8], l: u32, h: u32, format: Format, qualite: u8) -> Resultat<Vec<u8>> {
    let systeme = |e: image::ImageError| Erreur::Systeme(e.to_string());
    let qualite = qualite.clamp(1, 100);
    let mut sortie = Vec::new();
    match format {
        Format::Png => {
            sortie = png(pixels, l, h, CompressionType::Default)?;
        }
        Format::Jpeg => JpegEncoder::new_with_quality(&mut sortie, qualite)
            .write_image(&sans_alpha(pixels), l, h, ExtendedColorType::Rgb8)
            .map_err(systeme)?,
        Format::Webp => {
            if l > 16_383 || h > 16_383 {
                return Err(Erreur::WebpTropGrand);
            }
            let encodee = webp::Encoder::from_rgba(pixels, l, h)
                .encode_simple(false, f32::from(qualite))
                .map_err(|e| Erreur::Systeme(format!("{e:?}")))?;
            sortie.extend_from_slice(&encodee);
        }
        Format::Ora => return Err(Erreur::RienAEnregistrer),
    }
    Ok(sortie)
}

// [IMG-07]
pub fn png_rapide(pixels: &[u8], l: u32, h: u32) -> Resultat<Vec<u8>> {
    png(pixels, l, h, CompressionType::Fast)
}

fn png(pixels: &[u8], l: u32, h: u32, compression: CompressionType) -> Resultat<Vec<u8>> {
    let mut sortie = Vec::new();
    let e = PngEncoder::new_with_quality(&mut sortie, compression, FilterType::Adaptive);
    if pixels.as_chunks::<4>().0.iter().all(|p| p[3] == 255) {
        e.write_image(&sans_alpha(pixels), l, h, ExtendedColorType::Rgb8)
    } else {
        e.write_image(pixels, l, h, ExtendedColorType::Rgba8)
    }
    .map_err(|e| Erreur::Systeme(e.to_string()))?;
    Ok(sortie)
}

// [IMG-06]
fn sans_alpha(pixels: &[u8]) -> Vec<u8> {
    let mut sortie = Vec::with_capacity(pixels.len() / 4 * 3);
    for p in pixels.as_chunks::<4>().0 {
        let a = u32::from(p[3]);
        sortie
            .extend([0, 1, 2].map(|i| ((u32::from(p[i]) * a + 255 * (255 - a) + 127) / 255) as u8));
    }
    sortie
}

#[cfg(test)]
mod tests {
    use super::*;

    fn exemple() -> Vec<u8> {
        (0..64 * 40)
            .flat_map(|i| [(i % 64 * 3) as u8, 90, (i / 64 * 5) as u8, 255])
            .collect()
    }

    #[test]
    fn aller_retour_dans_chaque_format() {
        let pixels = exemple();
        for (format, ecart) in [(Format::Png, 0), (Format::Jpeg, 24), (Format::Webp, 24)] {
            let octets = ecrire(&pixels, 64, 40, format, 95).unwrap();
            let (image, lu) = lire(&octets).unwrap();
            assert_eq!((lu, image.dimensions()), (format, (64, 40)));
            let max = image.iter().zip(&pixels).map(|(a, b)| a.abs_diff(*b)).max();
            assert!(max <= Some(ecart), "{format:?} {max:?}");
        }
    }

    #[test]
    fn la_transparence_survit_sauf_en_jpeg() {
        let pixels = [10, 20, 30, 0].repeat(16 * 16);
        for (format, alpha) in [(Format::Png, 0), (Format::Webp, 0), (Format::Jpeg, 255)] {
            let octets = ecrire(&pixels, 16, 16, format, 90).unwrap();
            let p = lire(&octets).unwrap().0.get_pixel(3, 3).0;
            assert_eq!(p[3], alpha, "{format:?}");
            if format == Format::Jpeg {
                assert_eq!(p[..3], [255; 3]);
            }
        }
    }

    #[test]
    fn un_fichier_quelconque_est_refuse() {
        assert!(matches!(lire(b"bonjour"), Err(Erreur::Illisible)));
        let octets = ecrire(&exemple(), 64, 40, Format::Png, 90).unwrap();
        assert!(matches!(lire(&octets[..60]), Err(Erreur::Illisible)));
        assert!(matches!(verifier(20_000, 10), Err(Erreur::TropGrande(..))));
        assert!(verifier(12_000, 10_000).is_ok());
    }

    #[test]
    fn un_profil_large_est_ramene_en_srgb() {
        let mut image = RgbaImage::from_pixel(2, 2, image::Rgba([200, 60, 60, 128]));
        let profil = ColorProfile::new_display_p3().encode().unwrap();
        convertir(&mut image, &profil);
        let p = image.get_pixel(0, 0).0;
        assert!(p[0] > 205 && p[1] < 60 && p[3] == 128, "{p:?}");
    }
}
