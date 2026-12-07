//! Post-quantum signatures on a compiled rule bundle: ML-DSA-65 (FIPS 204, NIST security category 3).
//!
//! A bundle is every file a `no_cap` rule compiles to, named by sha256: the canonical JSON, the words, the
//! TypeScript counter and the settlement program, with the rule hash and code hash they all carry. Signing the
//! bundle says "these exact files are what this publisher compiled from this rule".
//!
//! The scheme is the one the Tickerz Oracle uses for its reports (tickerz `src/lib/oracle/pq.ts`): ML-DSA-65, the
//! key made from a 32-byte seed (FIPS 204 `ML-DSA.KeyGen_internal`, Algorithm 6), the empty context, and the signed
//! bytes are an ASCII domain prefix followed by the 32 raw bytes of a sha256. Only the prefix differs
//! (`typeshi-bundle-v1:` here, `tickerz-report-v1:` there), so a bundle signature can never pass for a report
//! signature or the other way round. Any FIPS 204 verifier checks it: `tests/pq.rs` verifies a signature made by
//! @noble/post-quantum, the library the Oracle signs with.
//!
//! Signing here is deterministic (FIPS 204 allows it; a verifier cannot tell the difference), so the compiler needs
//! no random number source and runs the same in the browser.
//!
//! The hashes stay sha256. Grover's algorithm only halves a hash's security margin, so sha256 keeps about 128 bits
//! against a quantum computer; it is the elliptic-curve signatures (Ed25519, ECDSA) that Shor's algorithm breaks.

use ml_dsa::{EncodedSignature, EncodedVerifyingKey, MlDsa65, Signature, SigningKey, VerifyingKey, B32};

use crate::rule::{self, hex, sha256, Json, Rule};

pub const SCHEME: &str = "ml-dsa-65";
/// The ASCII prefix of the signed bytes. The 32 raw bytes of the bundle hash follow it.
pub const DOMAIN: &str = "typeshi-bundle-v1:";
pub const FORMAT: &str = "typeshi-bundle/1";
/// The environment variable `typeshi sign` reads the publisher's seed from: base64 of 32 bytes. Never in git or a log.
pub const SEED_ENV: &str = "TYPESHI_MLDSA_SEED";
pub const PUBLIC_KEY_BYTES: usize = 1952;
pub const SIGNATURE_BYTES: usize = 3309;

/// The bundle of a rule, as canonical JSON: what gets hashed and signed. `from` is the path the generated files
/// name as their source, as `typeshi rule` writes them.
pub fn bundle_json(r: &Rule, source: &str, from: &str) -> String {
    let sha = |s: &str| Json::Str(hex(&sha256(s.as_bytes())));
    let mut files = vec![
        // exactly what `--emit json` writes, newline included; the rule hash stays the hash of the JSON alone
        ("rule.json".to_string(), sha(&format!("{}\n", r.json()))),
        ("RULE.md".to_string(), sha(&rule::text(r, from))),
        ("count.ts".to_string(), sha(&rule::typescript(r, from))),
    ];
    if let Some(program) = rule::anchor(r, from) {
        files.push(("program/src/lib.rs".to_string(), sha(&program)));
        files.push(("program/Cargo.toml".to_string(), sha(&rule::anchor_manifest(r))));
    }
    Json::Obj(vec![
        ("format".into(), Json::Str(FORMAT.into())),
        ("ticker".into(), Json::Str(r.ticker.clone())),
        ("version".into(), Json::Int(r.version as i64)),
        ("rule_hash".into(), Json::Str(r.hash())),
        ("code_hash".into(), Json::Str(r.code_hash())),
        ("source".into(), Json::Obj(vec![(from.to_string(), sha(source))])),
        ("files".into(), Json::Obj(files)),
    ])
    .canonical()
}

/// The bytes a signature covers: the domain prefix, then sha256 of the bundle JSON.
pub fn message(bundle_json: &str) -> Vec<u8> {
    let mut m = DOMAIN.as_bytes().to_vec();
    m.extend_from_slice(&sha256(bundle_json.as_bytes()));
    m
}

/// The public key a seed makes, encoded (1,952 bytes).
pub fn public_key(seed: &[u8; 32]) -> Vec<u8> {
    let sk = SigningKey::<MlDsa65>::from_seed(&B32::from(*seed));
    sk.expanded_key().verifying_key().encode().to_vec()
}

/// sha256 of the encoded public key, hex: the fingerprint a publisher pins and a reader checks.
pub fn fingerprint(public_key: &[u8]) -> String {
    hex(&sha256(public_key))
}

/// ML-DSA-65 over `msg` with the empty context, deterministic. Returns the encoded signature (3,309 bytes).
pub fn sign(seed: &[u8; 32], msg: &[u8]) -> Vec<u8> {
    let sk = SigningKey::<MlDsa65>::from_seed(&B32::from(*seed));
    let sig = sk
        .expanded_key()
        .sign_deterministic(msg, &[])
        .expect("the empty context is always short enough");
    sig.encode().to_vec()
}

/// Whether `sig` is a valid ML-DSA-65 signature over `msg` (empty context) by `public_key`. Never panics.
pub fn verify(public_key: &[u8], sig: &[u8], msg: &[u8]) -> bool {
    let (Ok(pk), Ok(sig)) = (
        EncodedVerifyingKey::<MlDsa65>::try_from(public_key),
        EncodedSignature::<MlDsa65>::try_from(sig),
    ) else {
        return false;
    };
    let Some(sig) = Signature::<MlDsa65>::decode(&sig) else {
        return false;
    };
    VerifyingKey::<MlDsa65>::decode(&pk).verify_with_context(msg, &[], &sig)
}

/// A signed bundle as JSON: the bundle, its hash, and the post-quantum signature in the shape the Tickerz Oracle's
/// envelopes carry (`scheme`, `public_key`, `signature`, both base64).
pub fn envelope(bundle_json: &str, public_key: &[u8], sig: &[u8]) -> String {
    format!(
        "{{\"bundle\":{bundle_json},\"bundle_hash\":\"{}\",\"signature_pq\":{{\"scheme\":\"{SCHEME}\",\"public_key\":\"{}\",\"signature\":\"{}\",\"key_fingerprint\":\"{}\"}}}}\n",
        hex(&sha256(bundle_json.as_bytes())),
        b64encode(public_key),
        b64encode(sig),
        fingerprint(public_key),
    )
}

/// What `verify_envelope` found.
#[derive(Debug, PartialEq, Eq)]
pub struct Verified {
    pub key_fingerprint: String,
    pub bundle_hash: String,
}

/// Check a signed bundle against the bundle the compiler makes now. Fails when the files differ from what was
/// signed, when the signature is bad, or when `pinned` is given and the key is not one of them.
pub fn verify_envelope(envelope: &str, bundle_now: &str, pinned: &[String]) -> Result<Verified, String> {
    let field = |name: &str| -> Result<String, String> {
        let key = format!("\"{name}\":\"");
        let at = envelope
            .find(&key)
            .ok_or_else(|| format!("the envelope has no `{name}`"))?
            + key.len();
        let end = envelope[at..].find('"').ok_or_else(|| format!("`{name}` never ends"))?;
        Ok(envelope[at..at + end].to_string())
    };
    if field("scheme")? != SCHEME {
        return Err(format!("the signature is not {SCHEME}"));
    }
    let signed = envelope
        .strip_prefix("{\"bundle\":")
        .and_then(|rest| rest.find(",\"bundle_hash\":").map(|end| &rest[..end]))
        .ok_or("the envelope has no bundle")?;
    let pk = b64decode(&field("public_key")?).ok_or("`public_key` is not base64")?;
    let sig = b64decode(&field("signature")?).ok_or("`signature` is not base64")?;
    if pk.len() != PUBLIC_KEY_BYTES || sig.len() != SIGNATURE_BYTES {
        return Err("the key or signature is the wrong size for ML-DSA-65".into());
    }
    if !verify(&pk, &sig, &message(signed)) {
        return Err("the ML-DSA-65 signature does not verify".into());
    }
    let fp = fingerprint(&pk);
    if !pinned.is_empty() && !pinned.iter().any(|p| p.eq_ignore_ascii_case(&fp)) {
        return Err(format!("the signature is good, but key {fp} is not a key you trust"));
    }
    if signed != bundle_now {
        return Err("the signature is good, but the files it signed are not what this rule compiles to now".into());
    }
    Ok(Verified {
        key_fingerprint: fp,
        bundle_hash: hex(&sha256(signed.as_bytes())),
    })
}

/// A seed from base64 of exactly 32 bytes.
pub fn seed_from_base64(text: &str) -> Option<[u8; 32]> {
    b64decode(text.trim())?.try_into().ok()
}

const B64: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/// Standard base64 with padding, as JavaScript's `btoa` writes it.
pub fn b64encode(bytes: &[u8]) -> String {
    let mut s = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for c in bytes.chunks(3) {
        let n = (c[0] as u32) << 16 | (*c.get(1).unwrap_or(&0) as u32) << 8 | *c.get(2).unwrap_or(&0) as u32;
        for i in 0..4 {
            if i <= c.len() {
                s.push(B64[(n >> (18 - 6 * i) & 63) as usize] as char);
            } else {
                s.push('=');
            }
        }
    }
    s
}

/// Standard base64 with padding. `None` on anything else.
pub fn b64decode(text: &str) -> Option<Vec<u8>> {
    let t = text.as_bytes();
    if t.len() % 4 != 0 {
        return None;
    }
    let mut out = Vec::with_capacity(t.len() / 4 * 3);
    for (i, q) in t.chunks(4).enumerate() {
        let last = i + 1 == t.len() / 4;
        let pad = q.iter().rev().take_while(|&&b| b == b'=').count();
        if pad > 2 || (pad > 0 && !last) {
            return None;
        }
        let mut n = 0u32;
        for &b in &q[..4 - pad] {
            let v = B64.iter().position(|&x| x == b)? as u32;
            n = n << 6 | v;
        }
        n <<= 6 * pad as u32;
        let bytes = [(n >> 16) as u8, (n >> 8) as u8, n as u8];
        out.extend_from_slice(&bytes[..3 - pad]);
    }
    Some(out)
}
