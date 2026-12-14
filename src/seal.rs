//! A seal on a Lean replay: the SHA-256 of the replay and an ML-DSA-65 signature (NIST FIPS 204) over
//! the same bytes, by the Tickerz company key that co-signs the Close and the Oracle reports.
//!
//! A sealed file is six Lean comment lines, then the replay. Lean reads the header as comments, so the
//! sealed file is still the file Lean checks. The hash and the signature cover every byte after the
//! header and nothing else:
//!
//! ```text
//! -- typeshi seal v1: sha256 and ML-DSA-65 (FIPS 204) over every byte after these six lines.
//! -- sha256 <hex>
//! -- context typeshi-lean-replay-v1
//! -- public_key_sha256 <hex, or none>
//! -- public_key <base64, or none>
//! -- signature <base64, or none>
//! ```
//!
//! Signing is deterministic (FIPS 204 with no added randomness), so the same replay always gets the same
//! signature, wherever it is signed: by this CLI with the seed in its environment, or by tickerz.com.
//! The seed is the 32-byte FIPS 204 KeyGen seed held as `TICKERZ_MLDSA_SEED` (name only; it never
//! enters this repository).

use crate::rule::{hex, sha256};
use fips204::ml_dsa_65;
use fips204::traits::{KeyGen, SerDes, Signer, Verifier};

/// The FIPS 204 context string for a replay signature. Changing it is a new version.
pub const CONTEXT: &str = "typeshi-lean-replay-v1";
/// The environment variable holding the signing seed, base64 of 32 bytes.
pub const SEED_ENV: &str = "TICKERZ_MLDSA_SEED";
/// sha256 of the Tickerz company ML-DSA-65 public key, as /trust and src/lib/pq.ts in tickerz publish it.
pub const COMPANY_KEY_SHA256: &str = "c215a5f13466db6c07e299bad094ddff023ec57f63da21133fc8965deeae920a";

const FIRST: &str = "-- typeshi seal v1: sha256 and ML-DSA-65 (FIPS 204) over every byte after these six lines.";
const LINES: usize = 6;

/// What a check of a sealed file found.
#[derive(Debug, PartialEq, Eq)]
pub struct Checked {
    /// sha256 of the replay, hex.
    pub sha256: String,
    /// sha256 of the signing public key, when the file is signed and the signature holds.
    pub signer: Option<String>,
}

/// Seal `replay`: hash it, and sign it when `seed` (base64 of a 32-byte seed) is given.
pub fn seal(replay: &str, seed: Option<&str>) -> Result<String, String> {
    let digest = hex(&sha256(replay.as_bytes()));
    let (key_sha, key, sig) = match seed {
        None => ("none".to_owned(), "none".to_owned(), "none".to_owned()),
        Some(seed) => {
            let seed: [u8; 32] = b64_decode(seed.trim())
                .and_then(|b| b.try_into().ok())
                .ok_or(format!("{SEED_ENV} is not base64 of 32 bytes"))?;
            let (public, secret) = ml_dsa_65::KG::keygen_from_seed(&seed);
            let sig = secret
                .try_sign_with_seed(&[0u8; 32], replay.as_bytes(), CONTEXT.as_bytes())
                .map_err(|e| format!("signing failed: {e}"))?;
            let public = public.into_bytes();
            (hex(&sha256(&public)), b64_encode(&public), b64_encode(&sig))
        }
    };
    Ok(format!(
        "{FIRST}\n-- sha256 {digest}\n-- context {CONTEXT}\n-- public_key_sha256 {key_sha}\n\
         -- public_key {key}\n-- signature {sig}\n{replay}"
    ))
}

/// The replay inside a sealed file: every byte after the six header lines.
pub fn body(sealed: &str) -> Option<&str> {
    let mut rest = sealed;
    for _ in 0..LINES {
        rest = &rest[rest.find('\n')? + 1..];
    }
    Some(rest)
}

/// Check a sealed file: the hash always, the signature when there is one. With `pin`, a signature
/// must also be by the key whose sha256 is `pin`.
pub fn check(sealed: &str, pin: Option<&str>) -> Result<Checked, String> {
    let head: Vec<&str> = sealed.splitn(LINES + 1, '\n').take(LINES).collect();
    let field = |i: usize, name: &str| {
        head.get(i)
            .and_then(|l| l.strip_prefix(&format!("-- {name} ")))
            .ok_or(format!("not a sealed replay: line {} should start `-- {name} `", i + 1))
    };
    if head.first() != Some(&FIRST) {
        return Err("not a sealed replay: the first line is not the typeshi seal".into());
    }
    let (want, context, key_sha, key, sig) = (
        field(1, "sha256")?,
        field(2, "context")?,
        field(3, "public_key_sha256")?,
        field(4, "public_key")?,
        field(5, "signature")?,
    );
    let replay = body(sealed).ok_or("not a sealed replay: the header is cut short")?;
    let digest = hex(&sha256(replay.as_bytes()));
    if digest != want {
        return Err(format!(
            "the replay was changed: its sha256 is {digest}, the seal says {want}"
        ));
    }
    if context != CONTEXT {
        return Err(format!("unknown context `{context}`"));
    }
    if sig == "none" {
        return Ok(Checked {
            sha256: digest,
            signer: None,
        });
    }
    let public = b64_decode(key).ok_or("the public key is not base64")?;
    if hex(&sha256(&public)) != key_sha {
        return Err("the public key does not match its sha256".into());
    }
    if let Some(pin) = pin {
        if !pin.eq_ignore_ascii_case(key_sha) {
            return Err(format!("signed by {key_sha}, not the pinned key {pin}"));
        }
    }
    let public: [u8; ml_dsa_65::PK_LEN] = public.try_into().map_err(|_| "the public key is not ML-DSA-65")?;
    let public = ml_dsa_65::PublicKey::try_from_bytes(public).map_err(|e| format!("bad public key: {e}"))?;
    let sig: [u8; ml_dsa_65::SIG_LEN] = b64_decode(sig)
        .and_then(|s| s.try_into().ok())
        .ok_or("the signature is not an ML-DSA-65 signature")?;
    if !public.verify(replay.as_bytes(), &sig, CONTEXT.as_bytes()) {
        return Err("the signature does not hold for this replay".into());
    }
    Ok(Checked {
        sha256: digest,
        signer: Some(key_sha.to_owned()),
    })
}

const B64: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/// Standard base64 with padding.
pub fn b64_encode(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let n = chunk
            .iter()
            .enumerate()
            .fold(0u32, |n, (i, &b)| n | (b as u32) << (16 - 8 * i));
        for i in 0..4 {
            out.push(if i <= chunk.len() {
                B64[(n >> (18 - 6 * i) & 63) as usize] as char
            } else {
                '='
            });
        }
    }
    out
}

/// Standard base64 with padding; None for anything else.
pub fn b64_decode(text: &str) -> Option<Vec<u8>> {
    let bytes = text.as_bytes();
    if bytes.len() % 4 != 0 {
        return None;
    }
    let mut out = Vec::with_capacity(bytes.len() / 4 * 3);
    for (index, chunk) in bytes.chunks(4).enumerate() {
        let last = index == bytes.len() / 4 - 1;
        let pad = chunk.iter().rev().take_while(|&&c| c == b'=').count();
        if pad > 2 || (pad > 0 && !last) {
            return None;
        }
        let mut n = 0u32;
        for (i, &c) in chunk[..4 - pad].iter().enumerate() {
            n |= (B64.iter().position(|&b| b == c)? as u32) << (18 - 6 * i);
        }
        out.extend_from_slice(&n.to_be_bytes()[1..4 - pad]);
    }
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn base64_round_trips() {
        for n in 0..9 {
            let bytes: Vec<u8> = (0..n).map(|i| (i * 37 + 11) as u8).collect();
            assert_eq!(b64_decode(&b64_encode(&bytes)).as_deref(), Some(&bytes[..]));
        }
        assert_eq!(b64_encode(b"typeshi"), "dHlwZXNoaQ==");
        assert_eq!(b64_decode("dHlwZXNoaQ="), None);
    }

    /// A known answer shared with tickerz (src/lib/__tests__/typeshiReplay.test.ts), which signs with
    /// @noble/post-quantum: the same seed and bytes give the same signature in both.
    #[test]
    fn known_answer_matches_the_tickerz_signer() {
        let sealed = seal("gm\n", Some(&b64_encode(&[7u8; 32]))).unwrap();
        let line = |name: &str| {
            let prefix = format!("-- {name} ");
            sealed.lines().find_map(|l| l.strip_prefix(&prefix)).unwrap().to_owned()
        };
        let sig = b64_decode(&line("signature")).unwrap();
        assert_eq!(
            line("public_key_sha256"),
            "d3a1e51ecf491b79ca7691bd269271f8d8e8d94313a6abcc6c8ae8bc34b5f9aa"
        );
        assert_eq!(
            hex(&sha256(&sig)),
            "7db25b90583b6de60187faa884841f0676d86cb992bb27329bab15a07953f125"
        );
    }
}
