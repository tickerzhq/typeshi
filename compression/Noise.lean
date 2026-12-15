-- Written by node compression/noise.mjs. Do not edit by hand.
-- The field code for a Tickerz reading (7 bits index, 3 band, 2 direction) and its protection by
-- three Hamming(7,4) blocks. Lean checks, for every case, the facts noise.json's exact success
-- rates rest on: a Hamming block decodes right exactly when at most one of its 7 bits flipped,
-- and how many single flips of the unprotected field code turn one valid reading into another.

namespace TypeshiNoise

def bit (w pos : Nat) : Nat := (w >>> (pos - 1)) % 2

def encode (n : Nat) : Nat :=
  let d1 := n % 2; let d2 := (n >>> 1) % 2; let d3 := (n >>> 2) % 2; let d4 := (n >>> 3) % 2
  let p1 := (d1 + d2 + d4) % 2; let p2 := (d1 + d3 + d4) % 2; let p3 := (d2 + d3 + d4) % 2
  p1 + 2 * p2 + 4 * d1 + 8 * p3 + 16 * d2 + 32 * d3 + 64 * d4

def decode (w : Nat) : Nat :=
  let s := (bit w 1 + bit w 3 + bit w 5 + bit w 7) % 2
    + 2 * ((bit w 2 + bit w 3 + bit w 6 + bit w 7) % 2)
    + 4 * ((bit w 4 + bit w 5 + bit w 6 + bit w 7) % 2)
  let c := if s = 0 then w else w ^^^ (1 <<< (s - 1))
  bit c 3 + 2 * bit c 5 + 4 * bit c 6 + 8 * bit c 7

/-- How many of the 7 bits of a pattern are set. -/
def weight (m : Nat) : Nat := bit m 1 + bit m 2 + bit m 3 + bit m 4 + bit m 5 + bit m 6 + bit m 7

/-- The 16 codewords noise.mjs computes, so the JavaScript and this file use the same code. -/
def codewords : List Nat := [0, 7, 25, 30, 42, 45, 51, 52, 75, 76, 82, 85, 97, 102, 120, 127]

def indexes : Nat := 70
def valid (v : Nat) : Bool := decide (v % 128 < indexes) && decide ((v >>> 7) % 8 < 5) && decide ((v >>> 10) % 4 < 3)
def readings : List Nat :=
  (List.range indexes).flatMap fun i => (List.range 5).flatMap fun b => (List.range 3).map fun d => i + 128 * b + 1024 * d

/-- Single flips of the unprotected field code that land on another valid reading: the receiver
    names the wrong reading and cannot tell. Every other single flip gives an invalid code. -/
def silentFlips : Nat :=
  (readings.map fun v => ((List.range 12).filter fun i => valid (v ^^^ (1 <<< i))).length).foldl (· + ·) 0

set_option maxRecDepth 100000 in
set_option maxHeartbeats 0 in
theorem noiseChecks :
    (List.range 16).map encode = codewords ∧
    ((List.range 16).all fun n => (List.range 128).all fun m => (decode (encode n ^^^ m) == n) == decide (weight m ≤ 1)) = true ∧
    readings.length = 1050 ∧
    (readings.all valid) = true ∧
    silentFlips = 9650 := by
  decide

end TypeshiNoise
