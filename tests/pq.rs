//! ML-DSA-65 (FIPS 204) signatures on compiled rule bundles. The scheme has to interoperate with the Tickerz
//! Oracle's: a signature made by @noble/post-quantum, the library the Oracle signs reports with, verifies here,
//! and a key made from the same seed is the same key.

mod common;

use common::{fixture, root};
use typeshi::pq;
use typeshi::rule;

/// The test seed: bytes 0..31. Public on purpose; nothing real is ever signed with it.
const TEST_SEED: [u8; 32] = {
    let mut s = [0u8; 32];
    let mut i = 0;
    while i < 32 {
        s[i] = i as u8;
        i += 1;
    }
    s
};

fn layoffs_bundle() -> String {
    let src = std::fs::read_to_string(root().join("rules/layoffs.shi")).unwrap();
    let r = rule::from_source(&src).unwrap_or_else(|d| panic!("{d:?}")).remove(0);
    pq::bundle_json(&r, &src, "rules/layoffs.shi")
}

#[test]
fn a_noble_signature_verifies_here() {
    let f: serde_json::Value = serde_json::from_str(&fixture("pq/noble-ml-dsa-65.json")).unwrap();
    let bundle = f["signed_bundle"].as_str().unwrap();
    let pk = pq::b64decode(f["public_key"].as_str().unwrap()).unwrap();
    let sig = pq::b64decode(f["signature"].as_str().unwrap()).unwrap();
    assert_eq!(pk.len(), pq::PUBLIC_KEY_BYTES);
    assert_eq!(sig.len(), pq::SIGNATURE_BYTES);
    // The same seed makes the same key in both libraries (FIPS 204 KeyGen_internal).
    assert_eq!(pq::public_key(&TEST_SEED), pk);
    assert!(pq::verify(&pk, &sig, &pq::message(bundle)));
    // One byte changed anywhere and it fails.
    let mut other = bundle.to_string();
    other.push(' ');
    assert!(!pq::verify(&pk, &sig, &pq::message(&other)));
    let mut bad = sig.clone();
    bad[100] ^= 1;
    assert!(!pq::verify(&pk, &bad, &pq::message(bundle)));
    // A report signature's domain is not a bundle signature's domain.
    let mut report = b"tickerz-report-v1:".to_vec();
    report.extend_from_slice(&rule::sha256(bundle.as_bytes()));
    assert!(!pq::verify(&pk, &sig, &report));
}

#[test]
fn sign_then_verify_the_live_rule() {
    let bundle = layoffs_bundle();
    let pk = pq::public_key(&TEST_SEED);
    let sig = pq::sign(&TEST_SEED, &pq::message(&bundle));
    let env = pq::envelope(&bundle, &pk, &sig);
    let fp = pq::fingerprint(&pk);

    let v = pq::verify_envelope(env.trim(), &bundle, &[]).unwrap();
    assert_eq!(v.key_fingerprint, fp);
    assert_eq!(v.bundle_hash, rule::hex(&rule::sha256(bundle.as_bytes())));
    assert!(pq::verify_envelope(env.trim(), &bundle, std::slice::from_ref(&fp)).is_ok());

    // a key nobody pinned
    let other = "0".repeat(64);
    let e = pq::verify_envelope(env.trim(), &bundle, &[other]).unwrap_err();
    assert!(e.contains("not a key you trust"), "{e}");

    // the rule changed since it was signed
    let changed = bundle.replace("LAYOFFS", "LAYOFFZ");
    let e = pq::verify_envelope(env.trim(), &changed, &[]).unwrap_err();
    assert!(e.contains("not what this rule compiles to now"), "{e}");

    // the signed bundle was edited in the envelope
    let edited = env.replacen("\"version\":1", "\"version\":2", 1);
    let e = pq::verify_envelope(edited.trim(), &bundle, &[]).unwrap_err();
    assert!(e.contains("does not verify"), "{e}");
}

#[test]
fn the_bundle_names_every_file_the_rule_compiles_to() {
    let b: serde_json::Value = serde_json::from_str(&layoffs_bundle()).unwrap();
    assert_eq!(b["format"], "typeshi-bundle/1");
    assert_eq!(b["ticker"], "LAYOFFS");
    assert_eq!(
        b["rule_hash"],
        "366fbd018f1631f043a6a21e4145e4ec60296b35de6c89c6f43bbf34f429018f"
    );
    let files = b["files"].as_object().unwrap();
    // Each file's hash is the hash of the committed file.
    for (name, path) in [
        ("rule.json", "rules/layoffs/rule.json"),
        ("RULE.md", "rules/layoffs/RULE.md"),
        ("count.ts", "rules/layoffs/count.ts"),
        (
            "program/src/lib.rs",
            "examples/trenches/programs/layoffs_settle/src/lib.rs",
        ),
    ] {
        let on_disk = std::fs::read_to_string(root().join(path)).unwrap();
        let want = rule::hex(&rule::sha256(on_disk.trim_end_matches('\n').as_bytes()));
        let want_nl = rule::hex(&rule::sha256(on_disk.as_bytes()));
        let got = files[name].as_str().unwrap();
        assert!(
            got == want || got == want_nl,
            "{name} in the bundle is not the committed {path}"
        );
    }
}

#[test]
fn base64_round_trips_like_btoa() {
    for n in 0..70usize {
        let bytes: Vec<u8> = (0..n).map(|i| (i * 37 + 11) as u8).collect();
        assert_eq!(pq::b64decode(&pq::b64encode(&bytes)).unwrap(), bytes);
    }
    assert_eq!(pq::b64encode(b"typeshi"), "dHlwZXNoaQ==");
    assert!(pq::b64decode("dHlwZXNoaQ=").is_none());
    assert!(pq::b64decode("dH=wZXNoaQ==").is_none());
    assert_eq!(pq::seed_from_base64(&pq::b64encode(&TEST_SEED)), Some(TEST_SEED));
    assert_eq!(pq::seed_from_base64("dHlwZXNoaQ=="), None);
}
