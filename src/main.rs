//! `typeshi`: the CLI. Exit code 0 is wagmi, 1 is ngmi.

use std::collections::BTreeMap;
use std::env;
use std::fs;
use std::io::{BufRead, BufReader, IsTerminal, Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, ExitStatus, Stdio};
use std::thread::{self, JoinHandle};
use std::time::{SystemTime, UNIX_EPOCH};

use typeshi::banter;
use typeshi::remap::{Generated, Remap};
use typeshi::rule::Vintage;

const WAGMI: i32 = 0;
const NGMI: i32 = 1;

const HELP: &str = "\
typeshi: a programming language for checkable rules.

usage:
  typeshi demo             recount archived permit filings offline, then remove one row and count again
  typeshi demo --emit lean print the standalone Lean proof for the original sample
  typeshi new <name>       a new project: a program, a LiteSVM test, Anchor.toml
  typeshi build [dir]      turn every .shi into Anchor Rust, then `anchor build`
  typeshi test [dir]       build, then `cargo test`, then a verdict
  typeshi check [dir]      typeshi's own checks only. no anchor, no writes. fast, for CI
  typeshi expand <file>    print the Rust a .shi file turns into
  typeshi plain <file>     the same program in the plain dialect: same Rust, same checks
  typeshi slang <file>     a plain program back in the slang: same Rust, same checks
  typeshi explain [code]   what a check catches, the exploit behind it, the fix (e.g. SHI001)
  typeshi allowance <file> an agent's pocket_money as wallet policy JSON: Coinbase CDP, Turnkey, Privy
  typeshi rule <file>      a no_cap counting rule in plain English, with its hash (--emit for the rest)
  typeshi count <file> <data> count a CSV or JSON source file under a no_cap rule: one line per closed period
  typeshi prove <file> <data> --day <YYYY-MM-DD>  a Linux program for one day of the rule, its Lean theorem,
                           and the count it prints for the data (research demo, needs lean/proven built)
  typeshi intent <file>    prove a rule meets its stated intent (a .intent file) in Lean, and print its receipt
  typeshi evolve [dir]     run each language proposal through its proof, differential and benchmark gates
  typeshi verify <replay>  check a sealed Lean replay's sha256 and ML-DSA-65 signature
  typeshi fud [dir]        a roast of your code (also: typeshi --fud)
  typeshi wen moon         answers the question

check flags:
  --json                   one JSON diagnostic per line on stdout, for editors and CI
  --locked                 also fail if a generated .rs is missing or stale

allowance flags:
  --to <cdp|turnkey|privy> just that wallet's policy, ready to send to its API

rule flags:
  --emit <text|json|hash|bindings|code-hash|ts|anchor|manifest>  one target: the words, the canonical
                           JSON, its sha256, the column bindings and their hash, the TypeScript
                           counter, the Anchor settlement program, its Cargo.toml

count flags:
                           a rule with a `vintage` counts a folder of dated copies: `typeshi count r.shi copies/`
  --since <YYYY-MM-DD>     periods from this day
  --today <YYYY-MM-DD>     count as if on this day: later periods are not closed yet (default: today, UTC)
  --json                   one JSON object per period
  --emit lean              a sealed Lean replay of the readings (check with `lean Replay.lean`): daily row
                           counts, sums over members, BLS monthly series. Signed ML-DSA-65 when
                           TICKERZ_MLDSA_SEED is set

prove flags:
  --day <YYYY-MM-DD>       the day to count
  --today <YYYY-MM-DD>     as for count: a day that is not over yet is refused (default: today, UTC)
  --at-least <N>           ask whether the count reaches N: the program prints 1 or 0
  --out <dir>              where the program and its certificate go (default: proven-<day>)

intent and evolve flags:
  --write                  write the Lean file and receipt (intent) or the ledger (evolve) instead of printing
  --locked                 fail if the committed receipt or ledger differs from this run

verify flags:
  --key <sha256>           the public key a signature must be by (default: the Tickerz company key)

build flags:
  --emit-only              write the .rs files and stop
  --tokenmaxx              build with Anchor's `no-log-ix-name` (fewer CU)
  --gigamaxx               --tokenmaxx, every log stripped, release profile pinned to opt-level 3 / fat LTO / 1 codegen unit
  --auramaxx               prettier, colored output
  --leverage <N>x          compiling Nx faster. opt-in N-in-10,000 chance of liquidation (max 125x)
  --arch <v>               SBPF version for cargo build-sbf (the example's LiteSVM test wants v1)

exit codes: 0 = wagmi, 1 = ngmi.
made by Tickerz. tickerz.com. everything gets a ticker.
";

struct Flags {
    emit_only: bool,
    tokenmaxx: bool,
    gigamaxx: bool,
    auramaxx: bool,
    leverage: Option<u64>,
    fud: bool,
    arch: Option<String>,
    json: bool,
    locked: bool,
    write: bool,
    to: Option<String>,
    emit: Option<String>,
    since: Option<String>,
    today: Option<String>,
    key: Option<String>,
    day: Option<String>,
    at_least: Option<u32>,
    out: Option<PathBuf>,
}

struct Out {
    color: bool,
    aura: bool,
}

impl Out {
    fn paint(&self, code: &str, s: &str) -> String {
        if self.color {
            format!("\x1b[{code}m{s}\x1b[0m")
        } else {
            s.to_string()
        }
    }
    fn say(&self, s: &str) {
        if self.aura {
            println!("{} {}", self.paint("1;35", "\u{2503}"), self.paint("1;36", s));
        } else {
            println!("{s}");
        }
    }
    fn header(&self, s: &str) {
        if self.aura {
            let bar = "\u{2501}".repeat(s.chars().count() + 4);
            println!("{}", self.paint("1;35", &format!("\u{250f}{bar}\u{2513}")));
            println!("{}", self.paint("1;35", &format!("\u{2503}  {s}  \u{2503}")));
            println!("{}", self.paint("1;35", &format!("\u{2517}{bar}\u{251b}")));
        }
    }
    fn verdict(&self, ok: bool) -> i32 {
        if ok {
            println!("{}", self.paint("1;32", "wagmi"));
            WAGMI
        } else {
            println!("{}", self.paint("1;31", "ngmi"));
            NGMI
        }
    }
}

fn main() {
    std::process::exit(run());
}

fn run() -> i32 {
    let mut flags = Flags {
        emit_only: false,
        tokenmaxx: false,
        gigamaxx: false,
        auramaxx: false,
        leverage: None,
        fud: false,
        arch: None,
        json: false,
        locked: false,
        write: false,
        to: None,
        emit: None,
        since: None,
        today: None,
        key: None,
        day: None,
        at_least: None,
        out: None,
    };
    let mut pos: Vec<String> = vec![];
    let mut args = env::args().skip(1).peekable();
    // The self-contained demo has a fixed input and date window. Never silently
    // accept unrelated build or count flags, especially when piping a proof.
    if args.next_if(|arg| arg == "demo").is_some() {
        return match cmd_demo(&args.collect::<Vec<_>>()) {
            Ok(()) => WAGMI,
            Err(error) => {
                eprintln!("error: {error}");
                NGMI
            }
        };
    }
    while let Some(a) = args.next() {
        match a.as_str() {
            "--emit-only" => flags.emit_only = true,
            "--tokenmaxx" => flags.tokenmaxx = true,
            "--gigamaxx" => {
                flags.gigamaxx = true;
                flags.tokenmaxx = true;
            }
            "--auramaxx" => flags.auramaxx = true,
            "--arch" => match args.next() {
                Some(a) => flags.arch = Some(a),
                None => {
                    eprintln!("error: --arch takes an SBPF version like v1");
                    return NGMI;
                }
            },
            "--fud" => flags.fud = true,
            "--json" => flags.json = true,
            "--to" => match args.next() {
                Some(t) if matches!(t.as_str(), "cdp" | "turnkey" | "privy") => flags.to = Some(t),
                _ => {
                    eprintln!("error: --to takes cdp, turnkey or privy");
                    return NGMI;
                }
            },
            "--locked" => flags.locked = true,
            "--write" => flags.write = true,
            "--key" => match args.next() {
                Some(k) if k.len() == 64 && k.bytes().all(|b| b.is_ascii_hexdigit()) => flags.key = Some(k),
                _ => {
                    eprintln!("error: --key takes the sha256 of a public key, 64 hex digits");
                    return NGMI;
                }
            },
            "--emit" => match args.next() {
                Some(t)
                    if matches!(
                        t.as_str(),
                        "text"
                            | "json"
                            | "hash"
                            | "bindings"
                            | "code-hash"
                            | "ts"
                            | "anchor"
                            | "manifest"
                            | "lean"
                            | "blood"
                            | "rows"
                    ) =>
                {
                    flags.emit = Some(t)
                }
                _ => {
                    eprintln!(
                        "error: --emit takes text, json, hash, bindings, code-hash, ts, anchor, manifest, blood, rows or lean"
                    );
                    return NGMI;
                }
            },
            "--at-least" => match args.next().and_then(|n| n.parse().ok()) {
                Some(n) => flags.at_least = Some(n),
                None => {
                    eprintln!("error: --at-least takes a whole number");
                    return NGMI;
                }
            },
            "--out" => match args.next() {
                Some(dir) => flags.out = Some(PathBuf::from(dir)),
                None => {
                    eprintln!("error: --out takes a folder");
                    return NGMI;
                }
            },
            "--day" => match args.next() {
                Some(d) if typeshi::rule::days_from_civil(&d).is_some() => flags.day = Some(d),
                _ => {
                    eprintln!("error: --day takes a date like 2026-12-07");
                    return NGMI;
                }
            },
            "--since" | "--today" => match args.next() {
                Some(d) if typeshi::rule::days_from_civil(&d).is_some() => {
                    if a == "--since" {
                        flags.since = Some(d)
                    } else {
                        flags.today = Some(d)
                    }
                }
                _ => {
                    eprintln!("error: {a} takes a date like 2026-12-07");
                    return NGMI;
                }
            },
            "--leverage" => match args.next().as_deref().and_then(banter::parse_leverage) {
                Some(n) => flags.leverage = Some(n),
                None => {
                    eprintln!("error: --leverage takes a number like 100x");
                    return NGMI;
                }
            },
            "-h" | "--help" | "help" if pos.is_empty() => {
                print!("{HELP}");
                return WAGMI;
            }
            "-V" | "--version" => {
                println!("typeshi {}", env!("CARGO_PKG_VERSION"));
                return WAGMI;
            }
            s if s.starts_with("--leverage=") => match banter::parse_leverage(&s["--leverage=".len()..]) {
                Some(n) => flags.leverage = Some(n),
                None => {
                    eprintln!("error: --leverage takes a number like 100x");
                    return NGMI;
                }
            },
            s if s.starts_with("--") => {
                eprintln!("error: unknown flag `{s}`. skill issue. try `typeshi --help`");
                return NGMI;
            }
            _ => pos.push(a),
        }
    }
    let tty = std::io::stdout().is_terminal() && env::var_os("NO_COLOR").is_none();
    let out = Out {
        color: flags.auramaxx || tty,
        aura: flags.auramaxx,
    };
    if flags.fud {
        return cmd_fud(&out, pos.get(1).or(pos.first()).map(|s| s.as_str()).unwrap_or("."));
    }
    let cmd = pos.first().map(|s| s.as_str()).unwrap_or("help");
    if flags.emit.as_deref() == Some("lean") && (cmd != "count" || flags.json) {
        eprintln!("error: use `typeshi count ... --emit lean` or `typeshi demo --emit lean` without --json");
        return NGMI;
    }
    let dir = PathBuf::from(pos.get(1).map(|s| s.as_str()).unwrap_or("."));
    match cmd {
        "build" => {
            out.header("typeshi build");
            let mut st = State::load(&dir);
            let (ok, _) = build(&out, &dir, &flags, &mut st);
            let code = after_build(&out, &dir, ok, &mut st);
            st.save(&dir);
            code
        }
        "test" => cmd_test(&out, &dir, &flags),
        "check" => cmd_check(&out, &dir, &flags),
        "new" => match pos.get(1) {
            Some(name) => cmd_new(&out, name),
            None => {
                eprintln!("error: new what, ser? `typeshi new gm_counter`");
                NGMI
            }
        },
        "expand" => match pos.get(1) {
            Some(f) => cmd_expand(&out, Path::new(f), &flags),
            None => {
                eprintln!("error: expand what, ser? `typeshi expand lib.shi`");
                NGMI
            }
        },
        "plain" => cmd_dialect(pos.get(1), "plain", typeshi::dialect::to_plain),
        "slang" => cmd_dialect(pos.get(1), "slang", typeshi::dialect::to_slang),
        "explain" => cmd_explain(pos.get(1).map(|s| s.as_str())),
        "allowance" => match pos.get(1) {
            Some(f) => cmd_allowance(Path::new(f), &flags),
            None => {
                eprintln!("error: allowance for what, ser? `typeshi allowance agent.shi --to turnkey`");
                NGMI
            }
        },
        "rule" => match pos.get(1) {
            Some(f) => cmd_rule(Path::new(f), &flags),
            None => {
                eprintln!("error: rule for what, ser? `typeshi rule rules/layoffs.shi`");
                NGMI
            }
        },
        "count" => match (pos.get(1), pos.get(2)) {
            (Some(f), Some(data)) => cmd_count(Path::new(f), Path::new(data), &flags),
            _ => {
                eprintln!("error: count what, ser? `typeshi count rules/layoffs.shi ar539.csv`");
                NGMI
            }
        },
        "prove" => match (pos.get(1), pos.get(2), flags.day.as_deref()) {
            (Some(f), Some(data), Some(day)) => match cmd_prove(Path::new(f), Path::new(data), day, &flags) {
                Ok(()) => WAGMI,
                Err(error) => {
                    eprintln!("error: {error}");
                    NGMI
                }
            },
            _ => {
                eprintln!("error: prove what, ser? `typeshi prove rules/perm.shi perm.csv --day 2026-12-07`");
                NGMI
            }
        },
        "intent" => match pos.get(1) {
            Some(f) => cmd_intent(f, &flags),
            None => {
                eprintln!("error: intent for what, ser? `typeshi intent rules/hours70.intent`");
                NGMI
            }
        },
        "evolve" => cmd_evolve(pos.get(1).map(String::as_str).unwrap_or("proposals"), &flags),
        "verify" => match pos.get(1) {
            Some(f) => cmd_verify(Path::new(f), &flags),
            None => {
                eprintln!("error: verify what, ser? `typeshi verify replays/jobs.lean`");
                NGMI
            }
        },
        "fud" => cmd_fud(&out, dir.to_str().unwrap_or(".")),
        "wen" if pos.get(1).map(|s| s == "moon").unwrap_or(false) => {
            println!("{}", typeshi::wen_moon());
            WAGMI
        }
        "wen-moon" => {
            println!("{}", typeshi::wen_moon());
            WAGMI
        }
        "wen" => {
            println!("wen what, ser? try `typeshi wen moon`.");
            NGMI
        }
        _ => {
            print!("{HELP}");
            if cmd == "help" {
                WAGMI
            } else {
                NGMI
            }
        }
    }
}

fn now() -> (u64, u64) {
    let d = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default();
    (d.as_secs(), d.as_nanos() as u64)
}

// ---------------------------------------------------------------------------
// state: target/typeshi/state

struct State {
    kv: BTreeMap<String, u64>,
}

impl State {
    fn path(dir: &Path) -> PathBuf {
        dir.join("target").join("typeshi").join("state")
    }
    fn load(dir: &Path) -> State {
        let mut kv = BTreeMap::new();
        if let Ok(s) = fs::read_to_string(Self::path(dir)) {
            for line in s.lines() {
                if let Some((k, v)) = line.split_once('=') {
                    if let Ok(n) = v.trim().parse() {
                        kv.insert(k.trim().to_string(), n);
                    }
                }
            }
        }
        State { kv }
    }
    fn save(&self, dir: &Path) {
        let p = Self::path(dir);
        if let Some(parent) = p.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let body: String = self.kv.iter().map(|(k, v)| format!("{k}={v}\n")).collect();
        let _ = fs::write(p, body);
    }
    fn get(&self, k: &str) -> u64 {
        *self.kv.get(k).unwrap_or(&0)
    }
    fn set(&mut self, k: &str, v: u64) {
        self.kv.insert(k.to_string(), v);
    }
}

// ---------------------------------------------------------------------------
// build

fn find_shi(dir: &Path, found: &mut Vec<PathBuf>) {
    if dir.is_file() {
        if dir.extension().map(|x| x == "shi").unwrap_or(false) {
            found.push(dir.to_path_buf());
        }
        return;
    }
    let rd = match fs::read_dir(dir) {
        Ok(r) => r,
        Err(_) => return,
    };
    let mut entries: Vec<_> = rd.flatten().collect();
    entries.sort_by_key(|e| e.path());
    for e in entries {
        let p = e.path();
        let name = e.file_name().to_string_lossy().to_string();
        if p.is_dir() {
            if matches!(name.as_str(), "target" | "node_modules" | ".git" | ".anchor" | "banned") {
                continue;
            }
            find_shi(&p, found);
        } else if p.extension().map(|x| x == "shi").unwrap_or(false) {
            found.push(p);
        }
    }
}

/// A file's path relative to the project; a file checked on its own shows as typed.
fn shown_path(f: &Path, dir: &Path) -> String {
    match f.strip_prefix(dir) {
        Ok(p) if !p.as_os_str().is_empty() => p.display().to_string(),
        _ => f.display().to_string(),
    }
}

fn has_rust_tests(dir: &Path) -> bool {
    let rd = match fs::read_dir(dir) {
        Ok(r) => r,
        Err(_) => return false,
    };
    for e in rd.flatten() {
        let p = e.path();
        let name = e.file_name().to_string_lossy().to_string();
        if p.is_dir() {
            if matches!(name.as_str(), "target" | "node_modules" | ".git" | ".anchor") {
                continue;
            }
            if has_rust_tests(&p) {
                return true;
            }
        } else if p.extension().map(|x| x == "rs").unwrap_or(false) {
            if let Ok(s) = fs::read_to_string(&p) {
                if s.contains("#[test]") && !s.contains("@generated by typeshi") {
                    return true;
                }
            }
        }
    }
    false
}

fn on_path(bin: &str) -> bool {
    env::var_os("PATH")
        .map(|paths| env::split_paths(&paths).any(|p| p.join(bin).is_file()))
        .unwrap_or(false)
}

struct Transpiled {
    ok: bool,
    programs: Vec<String>,
    tests: bool,
    generated: Vec<Generated>,
}

/// Transpile every .shi under `dir` and write the .rs next to each.
fn transpile_all(out: &Out, dir: &Path, flags: &Flags) -> Transpiled {
    let mut files = vec![];
    find_shi(dir, &mut files);
    let mut t = Transpiled {
        ok: true,
        programs: vec![],
        tests: false,
        generated: vec![],
    };
    if files.is_empty() {
        eprintln!("error: no .shi files under {}. nothing to lock in.", dir.display());
        t.ok = false;
        return t;
    }
    let color = stderr_color(out);
    for f in files {
        let src = match fs::read_to_string(&f) {
            Ok(s) => s,
            Err(e) => {
                eprintln!("error: can't read {}: {e}", f.display());
                t.ok = false;
                continue;
            }
        };
        let name = f
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_default();
        let opts = typeshi::Options {
            strip_logs: flags.gigamaxx,
            source_name: name,
        };
        let shown = shown_path(&f, dir);
        match typeshi::transpile(&src, &opts) {
            Ok(o) => {
                for d in &o.diags {
                    eprint!("{}", d.render(&shown, &src, color));
                }
                t.tests |= o.has_tests;
                t.programs.extend(o.program.clone());
                let target = f.with_extension("rs");
                let unchanged = fs::read_to_string(&target).map(|s| s == o.rust).unwrap_or(false);
                if !unchanged {
                    if let Err(e) = fs::write(&target, &o.rust) {
                        eprintln!("error: can't write {}: {e}", target.display());
                        t.ok = false;
                        continue;
                    }
                }
                out.say(&format!(
                    "locked in: {shown} -> {}",
                    target.strip_prefix(dir).unwrap_or(&target).display()
                ));
                t.generated.push(Generated {
                    rs: target,
                    shi: shown,
                    src,
                    map: o.map,
                });
            }
            Err(diags) => {
                t.ok = false;
                for d in &diags {
                    eprint!("{}", d.render(&shown, &src, color));
                }
            }
        }
    }
    t
}

/// Build, and hand back the generated files so test failures can be mapped too.
fn build(out: &Out, dir: &Path, flags: &Flags, st: &mut State) -> (bool, Vec<Generated>) {
    if st.get("builds") == 0 && st.get("fails_total") == 0 {
        out.say(banter::VESTING);
        out.say(banter::VESTING_ANYWAY);
    }
    if let Some(n) = flags.leverage {
        if n > banter::MAX_LEVERAGE {
            eprintln!(
                "error: max leverage is {}x. this isn't a casino. (it is.)",
                banter::MAX_LEVERAGE
            );
            return (false, vec![]);
        }
        out.say(&format!("compiling {n}x faster."));
        let (_, nanos) = now();
        if banter::liquidated(n, nanos) {
            eprintln!("liquidated. (no files were harmed. the build just didn't happen.)");
            return (false, vec![]);
        }
    }
    let t = transpile_all(out, dir, flags);
    if !t.tests && dir.is_dir() && !has_rust_tests(dir) {
        let w = typeshi::Diag::warning("no tests found. the trenches are proud of you.", 0, 0, 1, "");
        eprint!("{}", w.render("", "", out.color));
    }
    st.set("last_programs", t.programs.len() as u64);
    if !t.ok {
        return (false, t.generated);
    }
    if flags.emit_only {
        return (true, t.generated);
    }
    if dir.is_file() {
        out.say("one file, so the Rust is written next to it. build the project folder to compile it.");
        return (true, t.generated);
    }
    let mut cmd = if dir.join("Anchor.toml").is_file() && on_path("anchor") {
        let mut c = Command::new("anchor");
        c.arg("build");
        if let Some(a) = &flags.arch {
            c.args(["--arch", a]);
        }
        if flags.tokenmaxx {
            c.args(["--", "--features", "no-log-ix-name"]);
        }
        c
    } else if dir.join("Cargo.toml").is_file() {
        if on_path("cargo-build-sbf") {
            let mut c = Command::new("cargo");
            c.arg("build-sbf");
            if let Some(a) = &flags.arch {
                c.args(["--arch", a]);
            }
            if flags.tokenmaxx {
                c.args(["--features", "no-log-ix-name"]);
            }
            c
        } else {
            let mut c = Command::new("cargo");
            c.arg("check");
            c
        }
    } else {
        out.say("no Anchor.toml or Cargo.toml here. transpiled only.");
        return (true, t.generated);
    };
    if flags.gigamaxx {
        cmd.env("CARGO_PROFILE_RELEASE_OPT_LEVEL", "3")
            .env("CARGO_PROFILE_RELEASE_LTO", "fat")
            .env("CARGO_PROFILE_RELEASE_CODEGEN_UNITS", "1")
            // overflow checks stay on. we're degens, not animals.
            .env("CARGO_PROFILE_RELEASE_OVERFLOW_CHECKS", "true");
    }
    cmd.current_dir(dir);
    let ok = match run_mapped(cmd, out, dir, &t.generated) {
        Ok(s) => s.success(),
        Err(e) => {
            eprintln!("error: couldn't run the build: {e}");
            false
        }
    };
    (ok, t.generated)
}

fn stderr_color(out: &Out) -> bool {
    out.color && std::io::stderr().is_terminal() || out.aura
}

/// Run a compiler with its stderr passed through [`Remap`], so errors in generated
/// .rs files also point at the .shi they came from.
fn run_mapped(mut cmd: Command, out: &Out, dir: &Path, generated: &[Generated]) -> std::io::Result<ExitStatus> {
    let color = stderr_color(out);
    if color {
        cmd.env("CARGO_TERM_COLOR", "always");
    }
    cmd.stderr(Stdio::piped());
    let mut child = cmd.spawn()?;
    let pump = pump_stderr(child.stderr.take(), Remap::new(dir, generated.to_vec(), color));
    let status = child.wait();
    let _ = pump.join();
    status
}

fn pump_stderr<R: Read + Send + 'static>(stream: Option<R>, mut remap: Remap) -> JoinHandle<()> {
    thread::spawn(move || {
        let Some(stream) = stream else { return };
        let mut reader = BufReader::new(stream);
        let mut buf = vec![];
        let err = std::io::stderr();
        loop {
            buf.clear();
            match reader.read_until(b'\n', &mut buf) {
                Ok(0) | Err(_) => break,
                Ok(_) => {}
            }
            let line = String::from_utf8_lossy(&buf);
            let mut lock = err.lock();
            for l in remap.line(line.trim_end_matches(['\n', '\r'])) {
                let _ = writeln!(lock, "{l}");
            }
        }
        let mut lock = err.lock();
        for l in remap.finish() {
            let _ = writeln!(lock, "{l}");
        }
    })
}

fn after_build(out: &Out, dir: &Path, ok: bool, st: &mut State) -> i32 {
    if ok {
        st.set("builds", st.get("builds") + 1);
        st.set("fail_streak", 0);
        let (secs, _) = now();
        let name = dir
            .canonicalize()
            .ok()
            .and_then(|p| p.file_name().map(|n| n.to_string_lossy().to_string()))
            .unwrap_or_else(|| "your program".into());
        out.say(&banter::mcap_line(&name, secs));
        let cu = st.kv.get("cu").copied();
        out.say(&banter::cortisol_line(cu));
    } else {
        let streak = st.get("fail_streak") + 1;
        st.set("fail_streak", streak);
        st.set("fails_total", st.get("fails_total") + 1);
        eprintln!("{}", out.paint("1;31", banter::escalation(streak)));
    }
    out.verdict(ok)
}

// ---------------------------------------------------------------------------
// test

fn cmd_test(out: &Out, dir: &Path, flags: &Flags) -> i32 {
    out.header("typeshi test");
    let mut st = State::load(dir);
    let (built, generated) = build(out, dir, flags, &mut st);
    if !built {
        let code = after_build(out, dir, false, &mut st);
        st.save(dir);
        return code;
    }
    st.set("builds", st.get("builds") + 1);
    st.set("fail_streak", 0);
    let color = stderr_color(out);
    let mut cmd = Command::new("cargo");
    cmd.args(["test", "--", "--nocapture"])
        .current_dir(dir)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    if color {
        cmd.env("CARGO_TERM_COLOR", "always");
    }
    let mut child = match cmd.spawn() {
        Ok(c) => c,
        Err(e) => {
            eprintln!("error: couldn't run cargo test: {e}");
            return NGMI;
        }
    };
    let pump = pump_stderr(child.stderr.take(), Remap::new(dir, generated, color));
    let (mut passed, mut failed) = (0u64, 0u64);
    let mut cu: Option<u64> = None;
    if let Some(so) = child.stdout.take() {
        let stdout = std::io::stdout();
        for line in BufReader::new(so).lines().map_while(Result::ok) {
            {
                let mut lock = stdout.lock();
                let _ = writeln!(lock, "{line}");
            }
            if let Some(rest) = line.strip_prefix("test result: ") {
                for part in rest.split(';') {
                    let p = part
                        .trim()
                        .trim_start_matches("ok.")
                        .trim_start_matches("FAILED.")
                        .trim();
                    if let Some(n) = p.strip_suffix(" passed").and_then(|n| n.trim().parse::<u64>().ok()) {
                        passed += n;
                    }
                    if let Some(n) = p.strip_suffix(" failed").and_then(|n| n.trim().parse::<u64>().ok()) {
                        failed += n;
                    }
                }
            }
            if let Some(n) = parse_cu(&line) {
                cu = Some(cu.map_or(n, |c: u64| c.max(n)));
            }
        }
    }
    let status = child.wait().map(|s| s.success()).unwrap_or(false);
    let _ = pump.join();
    let first = st.get("test_runs") == 0;
    st.set("test_runs", st.get("test_runs") + 1);
    if let Some(c) = cu {
        st.set("cu", c);
        out.say(&banter::cortisol_line(Some(c)));
    }
    let ok = status && failed == 0;
    if passed + failed == 0 && status {
        let w = typeshi::Diag::warning("no tests found. the trenches are proud of you.", 0, 0, 1, "");
        eprint!("{}", w.render("", "", out.color));
    } else if !status && failed == 0 {
        out.say("the tests didn't even compile. it's so over.");
    } else {
        out.say(&banter::test_summary(passed, failed, first));
    }
    if !ok {
        let streak = st.get("fail_streak") + 1;
        st.set("fail_streak", streak);
        eprintln!("{}", out.paint("1;31", banter::escalation(streak)));
    }
    st.save(dir);
    out.verdict(ok)
}

/// "cortisol: 4,210 CU" or Solana's "consumed 4210 of 200000 compute units".
fn parse_cu(line: &str) -> Option<u64> {
    let digits = |s: &str| -> Option<u64> {
        let d: String = s
            .chars()
            .take_while(|c| c.is_ascii_digit() || *c == ',')
            .filter(|c| *c != ',')
            .collect();
        d.parse().ok()
    };
    if let Some(i) = line.find("cortisol: ") {
        return digits(&line[i + "cortisol: ".len()..]);
    }
    if let Some(i) = line.find(" consumed ") {
        if line.contains("compute units") {
            return digits(&line[i + " consumed ".len()..]);
        }
    }
    None
}

// ---------------------------------------------------------------------------
// check, new

fn cmd_check(out: &Out, dir: &Path, flags: &Flags) -> i32 {
    let color = stderr_color(out);
    let (mut errors, mut warnings) = (0usize, 0usize);
    let mut codes: Vec<&'static str> = vec![];
    let mut report = |file: &str, src: &str, d: &typeshi::Diag| {
        if d.is_error() {
            errors += 1;
        } else {
            warnings += 1;
        }
        if let Some(c) = d.code {
            if !codes.contains(&c) {
                codes.push(c);
            }
        }
        if flags.json {
            println!("{}", d.to_json(file));
        } else {
            eprint!("{}", d.render(file, src, color));
        }
    };
    let mut files = vec![];
    find_shi(dir, &mut files);
    if files.is_empty() {
        let msg = format!("no .shi files under {}. nothing to check.", dir.display());
        report("", "", &typeshi::Diag::error(msg, 0, 0, 1, ""));
    }
    let mut tests = false;
    for f in &files {
        let shown = shown_path(f, dir);
        let src = match fs::read_to_string(f) {
            Ok(s) => s,
            Err(e) => {
                report(
                    &shown,
                    "",
                    &typeshi::Diag::error(format!("can't read it: {e}"), 0, 0, 1, ""),
                );
                continue;
            }
        };
        let opts = typeshi::Options {
            strip_logs: flags.gigamaxx,
            source_name: f
                .file_name()
                .map(|n| n.to_string_lossy().to_string())
                .unwrap_or_default(),
        };
        match typeshi::transpile(&src, &opts) {
            Ok(o) => {
                tests |= o.has_tests;
                for d in &o.diags {
                    report(&shown, &src, d);
                }
                if flags.locked {
                    let target = f.with_extension("rs");
                    let rs = target.strip_prefix(dir).unwrap_or(&target).display().to_string();
                    let stale = match fs::read_to_string(&target) {
                        Ok(s) if s == o.rust => None,
                        Ok(_) => Some(typeshi::Diag::error(
                            format!("`{rs}` is stale. run `typeshi build --emit-only` and commit it."),
                            0,
                            0,
                            1,
                            "or someone edited it. nobody can edit it.",
                        )),
                        Err(_) => Some(typeshi::Diag::error(
                            format!("`{rs}` is missing. run `typeshi build --emit-only` and commit it."),
                            0,
                            0,
                            1,
                            "--locked wants the generated rust checked in",
                        )),
                    };
                    if let Some(d) = stale {
                        report(&rs, "", &d);
                    }
                }
            }
            Err(diags) => {
                for d in &diags {
                    report(&shown, &src, d);
                }
            }
        }
    }
    if !files.is_empty() && !tests && dir.is_dir() && !has_rust_tests(dir) {
        report(
            "",
            "",
            &typeshi::Diag::warning("no tests found. the trenches are proud of you.", 0, 0, 1, ""),
        );
    }
    if flags.json {
        return if errors == 0 { WAGMI } else { NGMI };
    }
    let n = |k: usize, what: &str| {
        if k == 1 {
            format!("1 {what}")
        } else {
            format!("{k} {what}s")
        }
    };
    out.say(&format!(
        "checked {}. {}, {}.",
        n(files.len(), "file"),
        n(errors, "error"),
        n(warnings, "warning")
    ));
    if !codes.is_empty() {
        let list: Vec<String> = codes.iter().map(|c| format!("`typeshi explain {c}`")).collect();
        eprintln!(
            "these guard real money. what each one catches and why: {}",
            list.join(", ")
        );
    }
    if errors > 0 {
        eprintln!("{}", out.paint("1;31", banter::escalation(1)));
    }
    out.verdict(errors == 0)
}

/// `typeshi explain SHI001`: the check's page, as text. With no code, every check.
fn cmd_explain(code: Option<&str>) -> i32 {
    match code {
        None => {
            println!("the checks that guard money. `typeshi explain <code>` for one.\n");
            for c in typeshi::guard::CHECKS {
                println!("  {}  {}", c.code, c.title);
            }
            WAGMI
        }
        Some(code) => match typeshi::guard::explain(code) {
            Some(c) => {
                print!("{}", c.doc);
                WAGMI
            }
            None => {
                eprintln!("error: no check `{code}`. `typeshi explain` lists them.");
                NGMI
            }
        },
    }
}

fn cmd_new(out: &Out, name: &str) -> i32 {
    use typeshi::scaffold;
    if let Some(why) = scaffold::check_name(name) {
        eprintln!("error: {why}");
        return NGMI;
    }
    let root = Path::new(name);
    let taken = root.exists() && fs::read_dir(root).map(|mut d| d.next().is_some()).unwrap_or(true);
    if taken {
        eprintln!("error: `{name}` already exists and isn't empty. not rugging your files.");
        return NGMI;
    }
    let id = scaffold::new_program_id();
    for (rel, body) in scaffold::files(name, &id) {
        let p = root.join(&rel);
        let written = p
            .parent()
            .map(fs::create_dir_all)
            .unwrap_or(Ok(()))
            .and_then(|_| fs::write(&p, body));
        if let Err(e) = written {
            eprintln!("error: can't write {}: {e}", p.display());
            return NGMI;
        }
    }
    // write lib.rs now, so the Rust you're getting is right there to read
    let program = scaffold::program_name(name);
    let shi = root.join("programs").join(&program).join("src").join("lib.shi");
    let src = fs::read_to_string(&shi).unwrap_or_default();
    match typeshi::transpile(&src, &typeshi::Options::default()) {
        Ok(o) => {
            if let Err(e) = fs::write(shi.with_extension("rs"), o.rust) {
                eprintln!("error: can't write lib.rs: {e}");
                return NGMI;
            }
        }
        Err(diags) => {
            for d in &diags {
                eprint!("{}", d.render(&shi.display().to_string(), &src, stderr_color(out)));
            }
            eprintln!("error: the template doesn't compile. that one's on us. open an issue.");
            return NGMI;
        }
    }
    out.header("typeshi new");
    out.say(&format!("stealth launched {name}/"));
    let made = [
        (format!("programs/{program}/src/lib.shi"), "your program"),
        (
            format!("programs/{program}/src/lib.rs"),
            "the rust it turns into. nobody can edit it",
        ),
        (format!("programs/{program}/tests/{program}.rs"), "a LiteSVM test"),
    ];
    let w = made.iter().map(|(p, _)| p.len()).max().unwrap_or(0);
    for (p, what) in &made {
        out.say(&format!("  {p:<w$}  {what}"));
    }
    out.say("next:");
    out.say(&format!("  cd {name}"));
    out.say("  typeshi check            typeshi's checks. needs nothing else");
    out.say("  typeshi test --arch v1   build and test. needs the Solana CLI and Anchor 1.2");
    out.say(&format!(
        "program id {id} is fine for localnet. to deploy, put the address from `anchor keys list` in gm!() and Anchor.toml."
    ));
    out.verdict(true)
}

// ---------------------------------------------------------------------------
// expand, fud

fn cmd_expand(out: &Out, file: &Path, flags: &Flags) -> i32 {
    let src = match fs::read_to_string(file) {
        Ok(s) => s,
        Err(e) => {
            eprintln!("error: can't read {}: {e}", file.display());
            return NGMI;
        }
    };
    let name = file
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();
    let opts = typeshi::Options {
        strip_logs: flags.gigamaxx,
        source_name: name,
    };
    let shown = file.display().to_string();
    let color = stderr_color(out);
    match typeshi::transpile(&src, &opts) {
        Ok(o) => {
            for d in &o.diags {
                eprint!("{}", d.render(&shown, &src, color));
            }
            print!("{}", o.rust);
            WAGMI
        }
        Err(diags) => {
            for d in &diags {
                eprint!("{}", d.render(&shown, &src, color));
            }
            NGMI
        }
    }
}

fn cmd_fud(out: &Out, dir: &str) -> i32 {
    let mut files = vec![];
    find_shi(Path::new(dir), &mut files);
    let mut longest: Option<(String, usize)> = None;
    for f in files {
        if let Ok(src) = fs::read_to_string(&f) {
            if let Ok(o) = typeshi::transpile(&src, &typeshi::Options::default()) {
                for (n, l) in o.fns {
                    if longest.as_ref().map(|(_, m)| l > *m).unwrap_or(true) {
                        longest = Some((n, l));
                    }
                }
            }
        }
    }
    let (_, nanos) = now();
    out.say(&banter::fud(nanos, longest.as_ref().map(|(n, l)| (n.as_str(), *l))));
    WAGMI
}

/// `typeshi allowance <file>`: every pocket_money in a file, as the policy JSON each wallet takes.
/// JSON goes to stdout, so it can be piped into a wallet's API; notes and errors go to stderr.
/// The one rule in a file, or the diagnostics that refuse it.
fn load_rule(file: &Path) -> Result<typeshi::rule::Rule, i32> {
    let src = match fs::read_to_string(file) {
        Ok(s) => s,
        Err(e) => {
            eprintln!("error: can't read {}: {e}", file.display());
            return Err(NGMI);
        }
    };
    let shown = file.display().to_string();
    let color = std::io::stderr().is_terminal() && env::var_os("NO_COLOR").is_none();
    match typeshi::rule::from_source(&src) {
        Ok(mut rules) if rules.len() == 1 => Ok(rules.remove(0)),
        Ok(_) => {
            eprintln!("error: one no_cap rule per file, ser: {shown} has more");
            Err(NGMI)
        }
        Err(diags) => {
            for d in &diags {
                eprint!("{}", d.render(&shown, &src, color));
            }
            eprintln!("ngmi");
            Err(NGMI)
        }
    }
}

/// The path a generated file names as its source: relative, with forward slashes.
fn rule_path(file: &Path) -> String {
    file.to_string_lossy().replace('\\', "/")
}

fn cmd_rule(file: &Path, flags: &Flags) -> i32 {
    let r = match load_rule(file) {
        Ok(r) => r,
        Err(c) => return c,
    };
    let from = rule_path(file);
    if typeshi::rule::vintage_unstated(&r) {
        let then = if typeshi::rule::settleable(&r) {
            "A new version of the rule must"
        } else {
            "No market may settle on it until it does"
        };
        eprintln!("note: {from} never says which version of a revised number counts. {then}: `typeshi explain SHI010`");
    }
    match flags.emit.as_deref().unwrap_or("text") {
        "json" => println!("{}", r.json()),
        "hash" => println!("{}", r.hash()),
        "bindings" => println!("{}", r.bindings_json()),
        "code-hash" => println!("{}", r.code_hash()),
        "ts" => print!("{}", typeshi::rule::typescript(&r, &from)),
        "blood" => match typeshi::rule::blood(&r, &from) {
            Ok(b) => print!("{b}"),
            Err(e) => {
                eprintln!("error: {e}");
                return NGMI;
            }
        },
        "anchor" | "manifest" => {
            if !typeshi::rule::settleable(&r) {
                eprintln!("error: settlement requires `rights clean`, `grade reference` and a `vintage` that becomes final (`first_published` or `as_of`) in {from}");
                return NGMI;
            }
            let out = if flags.emit.as_deref() == Some("anchor") {
                typeshi::rule::anchor(&r, &from)
            } else {
                r.settle_on.as_ref().map(|_| typeshi::rule::anchor_manifest(&r))
            };
            match out {
                Some(s) => print!("{s}"),
                None => {
                    eprintln!(
                        "error: {from} doesn't say how a market settles: add `settle on solana \"...\" when final;`"
                    );
                    return NGMI;
                }
            }
        }
        _ => print!("{}", typeshi::rule::text(&r, &from)),
    }
    WAGMI
}

/// Embed the same New Orleans sample as /play/lean so an installed binary works offline.
fn cmd_demo(args: &[String]) -> Result<(), String> {
    const USAGE: &str = "usage: typeshi demo [--emit lean]";
    const SRC: &str = include_str!("../site/fixtures/lean/perm.shi");
    const CSV: &str = include_str!("../site/fixtures/lean/perm.csv");
    let emit = match args {
        [] => false,
        [flag, value] if flag == "--emit" && value == "lean" => true,
        [flag] if flag == "-h" || flag == "--help" => {
            println!("{USAGE}");
            return Ok(());
        }
        _ => return Err(USAGE.into()),
    };

    let rules = typeshi::rule::from_source(SRC).map_err(|_| "the bundled permit rule failed to compile")?;
    let [rule] = rules.as_slice() else {
        return Err("expected one bundled permit rule".into());
    };
    let replay = |csv: &str| typeshi::proof::daily_rows(rule, csv.as_bytes(), "2026-12-05", "2026-12-08");
    let original = replay(CSV)?;
    if emit {
        let seed = env::var(typeshi::seal::SEED_ENV).ok();
        print!("{}", typeshi::seal::seal(&original.proof, seed.as_deref())?);
        return Ok(());
    }

    // Keep the header and remove the first filing from the in-memory copy.
    let mut lines = CSV.splitn(3, '\n');
    let (Some(header), Some(removed), Some(rest)) = (lines.next(), lines.next(), lines.next()) else {
        return Err("expected dated rows in the bundled CSV".into());
    };
    let changed = replay(&format!("{header}\n{rest}"))?;
    let date = removed.get(..10).ok_or("missing filing date")?;
    let before = original.readings.get(date).ok_or("missing daily count")?;
    let after = changed.readings.get(date).ok_or("missing revised count")?;

    println!("${} · New Orleans permit filings · archived sample", rule.ticker);
    println!("Count each row once on its filing date.\n");
    println!("  period day = {};", rule.period.name);
    println!("  count rows;\n");
    for (day, total) in &original.readings {
        println!("  {day}  {total:>3} filings");
    }
    println!("\nRemove one row in memory and run the same rule again.");
    println!("  {date}   {before} -> {after} filings\n");
    println!("Rule hash (SHA-256)\n{}\n", original.rule_hash);
    println!("Check the original counts with Lean 4.36.0");
    println!("  typeshi demo --emit lean > Replay.lean");
    println!("  lean Replay.lean\n");
    println!("Lean checks the totals over the supplied dates.");
    println!("CSV parsing and source authenticity are outside the proof.\n");
    println!("Try your own CSV at https://typeshi.tickerz.com/play/lean");
    Ok(())
}

/// The day it is now, in UTC.
fn today() -> String {
    typeshi::rule::civil_from_days((now().0 / 86_400) as i64)
}

/// A Lean replay, sealed with its sha256 always, and signed when the seed is in this environment.
fn print_sealed(proof: Result<String, String>) -> i32 {
    let seed = env::var(typeshi::seal::SEED_ENV).ok();
    match proof.and_then(|proof| typeshi::seal::seal(&proof, seed.as_deref())) {
        Ok(sealed) => {
            print!("{sealed}");
            WAGMI
        }
        Err(error) => {
            eprintln!("error: {error}");
            NGMI
        }
    }
}

/// The files the rule reads in a folder of dated copies: a name starts with the UTC day the copy was recorded,
/// `2026-12-13.json`. A file the vintage does not read is never opened, so nothing in it can stop the count.
/// `latest` counts one copy, so an older one is listed with no text, for its day alone, unless `every` asks for
/// them all, as a proof does.
fn dated_copies(v: &Vintage, dir: &Path, today: &str, every: bool) -> Result<Vec<typeshi::rule::Copy>, String> {
    if !dir.is_dir() {
        return Err(format!(
            "this rule names a vintage, so it needs to know when each copy of the source was recorded. Pass a folder of copies named by the day, like 2026-12-13.json, not {}",
            dir.display()
        ));
    }
    let mut files = vec![];
    for entry in fs::read_dir(dir).map_err(|e| format!("can't read {}: {e}", dir.display()))? {
        let path = entry.map_err(|e| e.to_string())?.path();
        let name = path.file_name().unwrap_or_default().to_string_lossy().into_owned();
        if name.starts_with('.') {
            continue;
        }
        let day = name.get(..10).filter(|d| typeshi::rule::days_from_civil(d).is_some());
        let day = match (day, v) {
            (Some(day), _) => day,
            (None, Vintage::AsOf(_)) => continue,
            (None, _) => {
                return Err(format!(
                    "{} doesn't start with the day it was recorded, like 2026-12-13.json",
                    path.display()
                ))
            }
        };
        if !v.reads(day, today) {
            continue;
        }
        files.push((day.to_string(), path));
    }
    let newest = files.iter().map(|(day, _)| day.clone()).max();
    let one = !every && matches!(v, Vintage::Latest);
    files
        .into_iter()
        .map(|(recorded, path)| {
            if one && Some(&recorded) != newest.as_ref() {
                let text = String::new();
                return Ok(typeshi::rule::Copy { recorded, text });
            }
            let bytes = fs::read(&path).map_err(|e| format!("can't read {}: {e}", path.display()))?;
            let text = String::from_utf8_lossy(&bytes).into_owned();
            Ok(typeshi::rule::Copy { recorded, text })
        })
        .collect()
}

/// `typeshi count` for a rule with a vintage: every line names the day of the copy it was read from.
fn count_dated(r: &typeshi::rule::Rule, v: &Vintage, dir: &Path, since: &str, today: &str, flags: &Flags) -> i32 {
    let lean = flags.emit.as_deref() == Some("lean");
    let copies = match dated_copies(v, dir, today, lean) {
        Ok(c) => c,
        Err(e) => {
            eprintln!("error: {e}");
            return NGMI;
        }
    };
    if lean {
        return print_sealed(typeshi::proof::vintage(r, &copies, since, today));
    }
    match typeshi::rule::count_copies(r, &copies, since, today) {
        Ok(periods) => {
            for (p, x) in &periods {
                if flags.json {
                    println!(
                        "{{\"ticker\":\"{}\",\"period\":\"{p}\",\"value\":\"{}\",\"recorded\":\"{}\",\"rule_hash\":\"{}\"}}",
                        r.ticker,
                        x.value,
                        x.recorded,
                        r.hash()
                    );
                } else {
                    println!("{p} {} recorded {}", x.value, x.recorded);
                }
            }
            WAGMI
        }
        Err(e) if e == "no_copy_on_as_of_day" => {
            eprintln!(
                "error: {e}: the rule counts the copy of the source recorded on its `as_of` day, and {} has none. An older copy can't show what the source said that day",
                dir.display()
            );
            NGMI
        }
        Err(e) => {
            eprintln!("error: {e}");
            NGMI
        }
    }
}

fn cmd_count(file: &Path, data: &Path, flags: &Flags) -> i32 {
    let r = match load_rule(file) {
        Ok(r) => r,
        Err(c) => return c,
    };
    let today = flags.today.clone().unwrap_or_else(today);
    let since = flags.since.as_deref().unwrap_or("0000-01-01");
    if let Some(v) = &r.vintage {
        return count_dated(&r, v, data, since, &today, flags);
    }
    let bytes = match fs::read(data) {
        Ok(b) => b,
        Err(e) => {
            eprintln!("error: can't read {}: {e}", data.display());
            return NGMI;
        }
    };
    if flags.emit.as_deref() == Some("lean") {
        return print_sealed(typeshi::proof::replay(&r, &bytes, since, &today).map(|replay| replay.proof));
    }
    let text = String::from_utf8_lossy(&bytes);
    if flags.emit.as_deref() == Some("rows") {
        return match typeshi::rule::blood_rows(&r, &text) {
            Ok(rows) => {
                print!("{rows}");
                WAGMI
            }
            Err(e) => {
                eprintln!("error: {e}");
                NGMI
            }
        };
    }
    match typeshi::rule::count(&r, &text, since, &today) {
        Ok(periods) => {
            for (p, v) in &periods {
                if flags.json {
                    println!(
                        "{{\"ticker\":\"{}\",\"period\":\"{p}\",\"value\":\"{v}\",\"rule_hash\":\"{}\"}}",
                        r.ticker,
                        r.hash()
                    );
                } else {
                    println!("{p} {v}");
                }
            }
            WAGMI
        }
        Err(e) => {
            eprintln!("error: {e}");
            NGMI
        }
    }
}

/// One day of a rule as a Linux program. The compiler in `lean/proven` writes the program and its
/// certificate, Lean's kernel checks the certificate, and only then the program runs on the data.
fn cmd_prove(file: &Path, data: &Path, day: &str, flags: &Flags) -> Result<(), String> {
    let r = load_rule(file).map_err(|_| "the rule does not compile".to_string())?;
    let sentence = typeshi::prove::sentence(&r, day, flags.at_least)?;
    let rows = fs::read(data).map_err(|e| format!("can't read {}: {e}", data.display()))?;
    let today = flags.today.clone().unwrap_or_else(today);
    typeshi::prove::reported(&r, day, &String::from_utf8_lossy(&rows), &today)?;
    let home = env::var_os("TYPESHI_PROVEN")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("lean/proven"));
    let tool = home.join(".lake/build/bin/proven");
    if !tool.is_file() {
        return Err(format!(
            "no proven compiler at {}. Build it with `sh lean/proven/build.sh`, or set TYPESHI_PROVEN to its folder",
            tool.display()
        ));
    }
    let bytes = fs::File::open(data).map_err(|e| format!("can't read {}: {e}", data.display()))?;
    let out = flags
        .out
        .clone()
        .unwrap_or_else(|| PathBuf::from(format!("proven-{day}")));
    fs::create_dir_all(&out).map_err(|e| format!("can't make {}: {e}", out.display()))?;
    let out = fs::canonicalize(&out).map_err(|e| e.to_string())?;
    let (program, certificate) = (out.join("count"), out.join("Certificate.lean"));
    let run = |what: &str, command: &mut Command| -> Result<String, String> {
        let done = command.output().map_err(|e| format!("can't start {what}: {e}"))?;
        if !done.status.success() {
            return Err(format!(
                "{what} failed\n{}{}",
                String::from_utf8_lossy(&done.stdout),
                String::from_utf8_lossy(&done.stderr)
            ));
        }
        Ok(String::from_utf8_lossy(&done.stdout).into_owned())
    };
    run(
        "the compiler",
        Command::new(&tool)
            .arg("build")
            .arg(&sentence)
            .arg(&program)
            .arg(&certificate),
    )?;
    let about = fs::read_to_string(&certificate).map_err(|e| e.to_string())?;
    if typeshi::prove::certified(&about) != fs::read(&program).ok() {
        return Err("the certificate is about another program".into());
    }
    println!("rule        {sentence}");
    println!(
        "program     {} ({} bytes)",
        program.display(),
        fs::metadata(&program).map_err(|e| e.to_string())?.len()
    );
    println!("certificate {}", certificate.display());
    let said = run(
        "Lean",
        Command::new("lake")
            .args(["env", "lean"])
            .arg(&certificate)
            .current_dir(&home),
    )?;
    if said.trim() != typeshi::prove::ACCEPTED {
        return Err(format!("Lean did not accept the certificate as expected:\n{said}"));
    }
    println!("checked     by Lean's kernel, for every file under 2^61 bytes: this count, or none if a read fails");
    let printed = run("the program", Command::new(&program).stdin(bytes))
        .map_err(|e| format!("{e}It gives no count when the file can't be read to its end."))?;
    println!("printed     {}", typeshi::prove::meaning(&printed)?);
    Ok(())
}

/// Check a sealed Lean replay: its sha256, and its ML-DSA-65 signature by the Tickerz key (or `--key`).
fn cmd_verify(file: &Path, flags: &Flags) -> i32 {
    let text = match fs::read_to_string(file) {
        Ok(s) => s,
        Err(e) => {
            eprintln!("error: can't read {}: {e}", file.display());
            return NGMI;
        }
    };
    let pin = flags.key.as_deref().unwrap_or(typeshi::seal::COMPANY_KEY_SHA256);
    match typeshi::seal::check(&text, Some(pin)) {
        Ok(typeshi::seal::Checked {
            sha256,
            signer: Some(key),
        }) => {
            println!("sha256 {sha256}");
            println!("ML-DSA-65 signature holds, key {key}");
            println!("now check the replay itself: lean {}", file.display());
            WAGMI
        }
        Ok(typeshi::seal::Checked { sha256, signer: None }) => {
            println!("sha256 {sha256}");
            eprintln!("unsigned: the hash holds, but no key signed this replay");
            NGMI
        }
        Err(error) => {
            eprintln!("error: {error}");
            NGMI
        }
    }
}

fn cmd_allowance(file: &Path, flags: &Flags) -> i32 {
    let src = match fs::read_to_string(file) {
        Ok(s) => s,
        Err(e) => {
            eprintln!("error: can't read {}: {e}", file.display());
            return NGMI;
        }
    };
    let shown = file.display().to_string();
    let color = std::io::stderr().is_terminal() && env::var_os("NO_COLOR").is_none();
    let all = match typeshi::policy::from_source(&src) {
        Ok(a) => a,
        Err(diags) => {
            for d in &diags {
                eprint!("{}", d.render(&shown, &src, color));
            }
            eprintln!("ngmi");
            return NGMI;
        }
    };
    let formats: Vec<&str> = match flags.to.as_deref() {
        Some(f) => vec![f],
        None => vec!["cdp", "turnkey", "privy"],
    };
    let one = |a: &typeshi::policy::Allowance, f: &str| match f {
        "cdp" => typeshi::policy::cdp(a),
        "turnkey" => typeshi::policy::turnkey(a),
        _ => typeshi::policy::privy(a),
    };
    let indent = |s: &str| s.trim_end().replace('\n', "\n  ");
    if all.len() == 1 && formats.len() == 1 {
        print!("{}", one(&all[0], formats[0]));
    } else {
        let per = |a: &typeshi::policy::Allowance| {
            if formats.len() == 1 {
                indent(&one(a, formats[0]))
            } else {
                let parts: Vec<String> = formats
                    .iter()
                    .map(|f| format!("  \"{f}\": {}", indent(&indent(&one(a, f)))))
                    .collect();
                format!("{{\n{}\n}}", parts.join(",\n"))
            }
        };
        if all.len() == 1 {
            println!("{}", per(&all[0]));
        } else {
            let parts: Vec<String> = all
                .iter()
                .map(|a| format!("  \"{}\": {}", a.name, indent(&per(a))))
                .collect();
            println!("{{\n{}\n}}", parts.join(",\n"));
        }
    }
    for f in &formats {
        if let Some(n) = typeshi::policy::notes(f) {
            eprintln!("note ({f}): {n}");
        }
    }
    WAGMI
}

/// `typeshi plain` and `typeshi slang`: print the file rewritten in the other dialect.
fn cmd_dialect(file: Option<&String>, what: &str, rewrite: fn(&str) -> Result<String, String>) -> i32 {
    let Some(file) = file else {
        eprintln!("error: {what} what? `typeshi {what} lib.shi`");
        return NGMI;
    };
    match std::fs::read_to_string(file)
        .map_err(|e| e.to_string())
        .and_then(|src| rewrite(&src))
    {
        Ok(out) => {
            print!("{out}");
            0
        }
        Err(e) => {
            eprintln!("error: {e}");
            NGMI
        }
    }
}

fn lean_bin() -> String {
    std::env::var("LEAN")
        .or_else(|_| std::env::var("TYPESHI_LEAN"))
        .unwrap_or_else(|_| "lean".into())
}

/// `typeshi intent rules/x.intent`: prove the rule meets its intent and print the receipt; `--write` keeps
/// `rules/x/Intent.lean` and `rules/x/receipt.json`, `--locked` fails when they differ from this run.
fn cmd_intent(path: &str, flags: &Flags) -> i32 {
    let out = match typeshi::intent::run(Path::new("."), path, &lean_bin()) {
        Ok(o) => o,
        Err(e) => {
            eprintln!("error: {e}");
            return NGMI;
        }
    };
    for v in &out.verdicts {
        eprintln!("{:<10} {}  ({}: {})", v.status, v.claim, v.theorem, v.by);
    }
    let dir = typeshi::intent::out_dir(path);
    let (lean, receipt) = (dir.join("Intent.lean"), dir.join("receipt.json"));
    if flags.locked {
        let same = std::fs::read_to_string(&lean).ok().as_deref() == Some(out.lean.as_str())
            && std::fs::read_to_string(&receipt).ok().as_deref() == Some(out.receipt.as_str());
        if !same {
            eprintln!(
                "error: {} or {} is stale: run `typeshi intent {path} --write`",
                lean.display(),
                receipt.display()
            );
            return NGMI;
        }
    } else if flags.write {
        if let Err(e) = std::fs::create_dir_all(&dir)
            .and_then(|_| std::fs::write(&lean, &out.lean))
            .and_then(|_| std::fs::write(&receipt, &out.receipt))
        {
            eprintln!("error: {e}");
            return NGMI;
        }
        eprintln!("wrote {} and {}", lean.display(), receipt.display());
    } else {
        print!("{}", out.receipt);
    }
    if out.meets() {
        WAGMI
    } else {
        NGMI
    }
}

/// `typeshi evolve proposals`: every proposal through its gates. `--write` keeps proposals/ledger.json,
/// `--locked` fails when a verdict differs from the committed ledger.
fn cmd_evolve(dir: &str, flags: &Flags) -> i32 {
    let ledger = match typeshi::evolve::run(Path::new("."), dir, &lean_bin()) {
        Ok(l) => l,
        Err(e) => {
            eprintln!("error: {e}");
            return NGMI;
        }
    };
    for e in &ledger.entries {
        eprintln!("{:<9} {}  {}", e.status, e.id, e.reason);
    }
    let file = Path::new(dir).join("ledger.json");
    if flags.locked {
        let old = std::fs::read_to_string(&file).unwrap_or_default();
        match typeshi::evolve::same_verdicts(&old, &ledger) {
            Ok(notes) => notes.iter().for_each(|n| eprintln!("note: {n}")),
            Err(e) => {
                eprintln!("error: {e}: run `typeshi evolve {dir} --write`");
                return NGMI;
            }
        }
        WAGMI
    } else if flags.write {
        match std::fs::write(&file, ledger.json()) {
            Ok(()) => {
                eprintln!("wrote {}", file.display());
                WAGMI
            }
            Err(e) => {
                eprintln!("error: {e}");
                NGMI
            }
        }
    } else {
        print!("{}", ledger.json());
        WAGMI
    }
}
