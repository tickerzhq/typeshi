-- Written by node compression/compose.mjs. Do not edit by hand.
-- A code that names the parts of a Tickerz reading: one Huffman code each for the index,
-- the band and the direction, from their train counts plus one. Numbers are positions in
-- the INDEXES, BANDS and DIRECTIONS lists of protocol.shi.
-- Lean checks that each part's code is prefix free, and that encoding the 494 test readings
-- (37 of them never seen in training) and decoding the stream gives every reading back,
-- in exactly 4378 bits, and that every one of the 1050 readings the parts can form, seen or
-- not, encodes and decodes back to itself: the code is lossless on its whole domain.

namespace TypeshiCompose

abbrev Code := List (Nat × List Bool)

def indexCode : Code := [(0, [true, true, true, true, true, true, false, false]), (1, [false, false, true, true, false, false]), (2, [false, false, true, true, false, true]), (3, [false, false, true, true, true, false]), (4, [false, false, true, true, true, true]), (5, [false, true, false, false, false, false]), (6, [true, true, true, true, true, true, true, true, true, true, false]), (7, [false, true, false, false, false, true]), (8, [false, true, false, false, true, false]), (9, [true, true, true, true, false, false, false]), (10, [false, true, false, false, true, true]), (11, [true, true, true, true, false, false, true]), (12, [false, true, false, true, false, false]), (13, [false, true, false, true, false, true]), (14, [true, true, true, true, true, true, true, true, true, true, true]), (15, [false, true, false, true, true, false]), (16, [false, true, false, true, true, true]), (17, [false, true, true, false, false, false]), (18, [false, true, true, false, false, true]), (19, [false, true, true, false, true, false]), (20, [false, true, true, false, true, true]), (21, [true, true, true, true, true, true, true, false, false]), (22, [false, true, true, true, false, false]), (23, [true, true, true, true, true, true, true, false, true, false]), (24, [true, true, true, true, true, true, true, false, true, true]), (25, [false, true, true, true, false, true]), (26, [false, true, true, true, true, false]), (27, [false, true, true, true, true, true]), (28, [true, false, false, false, false, false]), (29, [true, false, false, false, false, true]), (30, [true, false, false, false, true, false]), (31, [true, false, false, false, true, true]), (32, [true, false, false, true, false, false]), (33, [true, false, false, true, false, true]), (34, [true, true, true, true, true, true, true, true, false, false]), (35, [true, false, false, true, true, false]), (36, [true, false, false, true, true, true]), (37, [true, false, true, false, false, false]), (38, [true, false, true, false, false, true]), (39, [true, false, true, false, true, false]), (40, [true, false, true, false, true, true]), (41, [true, false, true, true, false, false]), (42, [true, false, true, true, false, true]), (43, [true, false, true, true, true, false]), (44, [true, false, true, true, true, true]), (45, [true, true, true, true, false, true, false]), (46, [true, true, true, true, false, true, true]), (47, [true, true, false, false, false, false]), (48, [true, true, false, false, false, true]), (49, [true, true, true, true, true, true, true, true, false, true]), (50, [true, true, false, false, true, false]), (51, [true, true, true, true, true, false, false]), (52, [true, true, false, false, true, true]), (53, [true, true, false, true, false, false]), (54, [true, true, false, true, false, true]), (55, [true, true, false, true, true, false]), (56, [true, true, false, true, true, true]), (57, [true, true, true, false, false, false]), (58, [true, true, true, false, false, true]), (59, [true, true, true, true, true, true, false, true]), (60, [true, true, true, false, true, false]), (61, [true, true, true, true, true, true, true, true, true, false]), (62, [true, true, true, false, true, true]), (63, [false, false, false, false, false]), (64, [false, false, false, false, true]), (65, [false, false, false, true, false]), (66, [false, false, false, true, true]), (67, [true, true, true, true, true, false, true]), (68, [false, false, true, false, false]), (69, [false, false, true, false, true])]
def bandCode : Code := [(0, [false]), (1, [true, false]), (2, [true, true, false]), (3, [true, true, true, false]), (4, [true, true, true, true])]
def directionCode : Code := [(0, [true, false]), (1, [true, true]), (2, [false])]

def prefixOf : List Bool → List Bool → Bool
  | [], _ => true
  | _ :: _, [] => false
  | a :: as, b :: bs => a == b && prefixOf as bs

/-- No word is a prefix of another, so a stream decodes one way. -/
def prefixFree (c : Code) : Bool :=
  c.all fun a => c.all fun b => a.1 == b.1 || !prefixOf a.2 b.2

def word (c : Code) (v : Nat) : List Bool := ((c.find? fun e => e.1 == v).map (·.2)).getD []

def encode (r : Nat × Nat × Nat) : List Bool :=
  word indexCode r.1 ++ word bandCode r.2.1 ++ word directionCode r.2.2

def readPart (c : Code) (bits : List Bool) : Option (Nat × List Bool) :=
  (c.find? fun e => prefixOf e.2 bits).map fun e => (e.1, bits.drop e.2.length)

def decode : Nat → List Bool → Option (List (Nat × Nat × Nat))
  | _, [] => some []
  | 0, _ => none
  | fuel + 1, bits => do
    let (i, rest) ← readPart indexCode bits
    let (b, rest) ← readPart bandCode rest
    let (d, rest) ← readPart directionCode rest
    let more ← decode fuel rest
    pure ((i, b, d) :: more)

def testReadings : List (Nat × Nat × Nat) := [(22, 0, 0), (22, 0, 2), (22, 0, 2), (22, 2, 2), (22, 1, 2), (22, 2, 2), (22, 1, 2), (22, 1, 0), (22, 1, 0), (63, 0, 0), (63, 1, 2), (63, 1, 2), (63, 1, 2), (63, 1, 2), (63, 1, 0), (63, 0, 0), (63, 1, 2), (63, 0, 0), (5, 0, 2), (5, 0, 2), (5, 0, 0), (5, 0, 2), (5, 0, 2), (5, 0, 0), (5, 0, 2), (5, 0, 0), (5, 0, 0), (56, 0, 2), (56, 0, 0), (56, 0, 0), (56, 0, 2), (56, 1, 2), (56, 0, 0), (56, 0, 0), (56, 0, 2), (56, 2, 2), (30, 0, 2), (30, 1, 2), (30, 0, 0), (30, 1, 2), (30, 0, 0), (30, 0, 0), (30, 0, 0), (30, 0, 2), (30, 2, 2), (39, 0, 0), (39, 0, 0), (39, 0, 0), (39, 0, 0), (39, 0, 0), (39, 0, 0), (39, 0, 0), (39, 0, 0), (39, 0, 0), (1, 1, 1), (1, 1, 1), (1, 1, 1), (1, 1, 1), (1, 1, 1), (1, 1, 1), (1, 1, 1), (1, 0, 1), (1, 0, 1), (54, 0, 2), (54, 0, 2), (54, 0, 0), (54, 0, 0), (54, 0, 0), (54, 1, 0), (54, 0, 2), (54, 0, 0), (54, 0, 2), (53, 0, 2), (53, 0, 2), (53, 1, 2), (53, 1, 0), (53, 1, 2), (53, 1, 0), (53, 0, 0), (53, 0, 0), (53, 0, 0), (59, 0, 2), (59, 0, 0), (12, 0, 2), (12, 0, 2), (12, 0, 0), (12, 0, 0), (12, 0, 2), (12, 0, 0), (12, 0, 0), (12, 0, 2), (12, 0, 2), (44, 0, 0), (44, 0, 2), (44, 0, 2), (44, 0, 2), (44, 0, 2), (44, 0, 0), (44, 0, 2), (44, 0, 0), (44, 0, 2), (69, 0, 0), (69, 1, 2), (69, 0, 0), (69, 0, 2), (69, 0, 2), (69, 1, 2), (69, 2, 2), (69, 1, 0), (69, 1, 2), (4, 2, 2), (4, 0, 0), (4, 0, 2), (4, 0, 2), (4, 0, 2), (4, 0, 0), (4, 0, 0), (4, 0, 0), (4, 4, 2), (8, 1, 2), (8, 2, 2), (8, 1, 2), (8, 1, 0), (8, 1, 2), (8, 1, 2), (8, 1, 2), (8, 1, 2), (8, 1, 0), (50, 0, 2), (50, 2, 2), (50, 0, 2), (50, 0, 0), (50, 1, 2), (50, 0, 0), (50, 0, 2), (50, 1, 0), (50, 1, 0), (42, 1, 2), (42, 4, 2), (42, 1, 0), (42, 0, 0), (42, 0, 2), (42, 1, 0), (42, 1, 0), (42, 1, 0), (42, 0, 0), (27, 3, 2), (27, 0, 0), (27, 0, 0), (27, 0, 0), (27, 0, 2), (27, 0, 0), (27, 0, 0), (27, 0, 2), (27, 0, 0), (32, 0, 0), (32, 0, 0), (32, 0, 2), (32, 1, 2), (32, 1, 2), (32, 1, 2), (32, 1, 0), (32, 1, 2), (32, 0, 0), (25, 1, 2), (25, 1, 0), (25, 1, 2), (25, 1, 2), (25, 3, 2), (25, 1, 0), (25, 1, 2), (25, 1, 2), (25, 2, 2), (18, 0, 0), (18, 3, 2), (18, 0, 0), (18, 0, 0), (18, 1, 2), (18, 0, 0), (18, 0, 0), (18, 0, 2), (18, 1, 2), (62, 0, 0), (62, 2, 2), (62, 1, 2), (62, 1, 0), (62, 0, 0), (16, 0, 0), (16, 0, 0), (16, 0, 2), (16, 0, 0), (16, 0, 0), (16, 1, 0), (16, 2, 0), (16, 0, 0), (16, 0, 0), (10, 1, 0), (10, 2, 2), (10, 0, 2), (10, 0, 0), (10, 0, 0), (10, 3, 2), (10, 1, 2), (10, 2, 2), (10, 1, 2), (66, 0, 0), (66, 0, 0), (66, 0, 0), (66, 1, 2), (66, 0, 2), (66, 0, 0), (66, 0, 2), (66, 1, 2), (66, 0, 0), (60, 0, 0), (60, 0, 0), (60, 0, 0), (60, 0, 0), (60, 0, 0), (55, 0, 0), (55, 1, 2), (55, 0, 0), (55, 0, 2), (55, 0, 2), (55, 0, 2), (55, 0, 0), (55, 1, 2), (55, 1, 2), (40, 0, 0), (40, 0, 2), (40, 0, 0), (40, 1, 2), (40, 4, 2), (40, 3, 0), (40, 1, 0), (40, 0, 2), (40, 0, 2), (28, 1, 2), (28, 0, 0), (28, 0, 2), (28, 0, 2), (28, 0, 0), (28, 0, 2), (28, 0, 0), (3, 0, 2), (3, 0, 0), (3, 0, 2), (3, 0, 0), (3, 0, 2), (3, 0, 0), (3, 0, 2), (3, 0, 0), (3, 0, 0), (15, 3, 2), (15, 0, 0), (15, 0, 0), (15, 0, 2), (15, 0, 2), (15, 0, 0), (15, 0, 0), (15, 0, 0), (15, 0, 0), (51, 0, 1), (51, 0, 2), (57, 1, 2), (57, 0, 2), (57, 1, 2), (57, 1, 0), (57, 0, 0), (57, 0, 2), (57, 0, 2), (57, 0, 0), (57, 0, 0), (52, 0, 2), (52, 0, 0), (52, 0, 0), (52, 0, 0), (52, 0, 0), (52, 0, 2), (52, 1, 2), (52, 0, 0), (52, 1, 2), (19, 1, 2), (19, 0, 0), (19, 0, 2), (19, 0, 0), (19, 0, 0), (19, 0, 2), (19, 1, 2), (19, 0, 0), (19, 0, 2), (2, 0, 2), (2, 0, 2), (2, 0, 0), (2, 0, 2), (2, 0, 2), (2, 0, 0), (2, 0, 0), (2, 0, 2), (2, 0, 0), (43, 1, 2), (43, 1, 2), (43, 1, 2), (43, 1, 2), (43, 1, 0), (43, 1, 0), (43, 0, 0), (43, 0, 0), (43, 0, 2), (29, 1, 2), (29, 0, 0), (29, 0, 0), (29, 0, 0), (29, 0, 1), (29, 0, 2), (29, 0, 0), (29, 0, 2), (29, 0, 0), (65, 0, 2), (65, 0, 0), (65, 1, 0), (65, 0, 2), (65, 0, 0), (65, 0, 2), (65, 0, 2), (65, 1, 0), (65, 0, 0), (17, 1, 2), (17, 0, 0), (17, 0, 1), (17, 0, 2), (17, 0, 0), (17, 0, 1), (17, 0, 1), (17, 0, 2), (17, 0, 0), (20, 1, 2), (20, 0, 0), (20, 0, 0), (20, 0, 0), (20, 0, 2), (20, 0, 0), (20, 0, 2), (20, 1, 0), (20, 2, 2), (38, 0, 2), (38, 0, 0), (38, 0, 0), (38, 0, 2), (38, 0, 0), (38, 0, 0), (38, 1, 2), (38, 1, 0), (38, 0, 2), (13, 1, 2), (13, 1, 2), (13, 0, 0), (13, 0, 0), (13, 3, 2), (13, 0, 0), (13, 0, 0), (13, 0, 0), (13, 0, 2), (33, 0, 0), (33, 1, 2), (33, 0, 0), (33, 0, 2), (33, 0, 0), (33, 0, 2), (33, 0, 0), (33, 0, 2), (33, 1, 2), (48, 0, 0), (48, 4, 2), (48, 0, 0), (48, 0, 2), (48, 1, 2), (48, 0, 0), (48, 0, 0), (48, 0, 0), (48, 0, 0), (7, 0, 0), (7, 2, 2), (7, 1, 2), (7, 0, 0), (7, 1, 2), (7, 0, 0), (7, 0, 0), (7, 1, 2), (7, 0, 0), (36, 1, 2), (36, 0, 2), (36, 0, 0), (36, 0, 0), (36, 0, 0), (36, 0, 2), (36, 0, 2), (46, 2, 2), (46, 1, 2), (46, 2, 2), (41, 0, 2), (41, 0, 2), (41, 0, 2), (41, 0, 0), (41, 0, 0), (41, 0, 0), (41, 0, 2), (41, 0, 1), (41, 0, 0), (58, 0, 0), (58, 2, 2), (58, 0, 2), (58, 0, 0), (58, 0, 0), (58, 0, 1), (58, 2, 2), (58, 0, 2), (58, 0, 0), (45, 0, 0), (45, 0, 2), (45, 0, 0), (0, 0, 0), (0, 0, 2), (21, 0, 2), (37, 0, 2), (37, 1, 2), (37, 1, 2), (37, 1, 2), (37, 1, 2), (37, 2, 2), (37, 2, 2), (37, 1, 2), (37, 1, 0), (47, 1, 2), (47, 0, 2), (47, 0, 0), (47, 0, 0), (47, 0, 0), (47, 0, 2), (47, 0, 2), (47, 0, 2), (47, 0, 0), (31, 0, 2), (31, 0, 0), (31, 0, 2), (31, 0, 0), (31, 1, 2), (31, 0, 0), (31, 0, 2), (31, 0, 0), (31, 4, 2), (68, 0, 0), (68, 0, 2), (68, 1, 2), (68, 0, 0), (68, 0, 0), (68, 0, 0), (68, 0, 0), (68, 0, 2), (68, 0, 2), (64, 0, 0), (64, 0, 2), (64, 0, 2), (64, 0, 2), (64, 0, 0), (64, 0, 2), (64, 0, 0), (64, 0, 0), (64, 0, 0), (35, 0, 0), (35, 0, 2), (35, 1, 2), (35, 0, 2), (35, 0, 0), (35, 0, 2), (35, 1, 2), (35, 1, 2), (35, 0, 0), (26, 1, 2), (26, 0, 0), (26, 0, 2), (26, 0, 0), (67, 0, 1), (67, 0, 2), (67, 0, 0), (67, 0, 0), (11, 0, 2), (11, 1, 2), (11, 0, 0), (11, 0, 0), (9, 0, 2), (9, 0, 1), (9, 0, 1), (9, 0, 0)]

def stream : List Bool := (testReadings.map encode).flatten

/-- Every reading the three parts can form: 70 indexes, 5 bands, 3 directions. -/
def allReadings : List (Nat × Nat × Nat) :=
  (List.range 70).flatMap fun i => (List.range 5).flatMap fun b => (List.range 3).map fun d => (i, b, d)

set_option maxRecDepth 100000 in
set_option maxHeartbeats 0 in
theorem partCodeChecks :
    prefixFree indexCode = true ∧ prefixFree bandCode = true ∧ prefixFree directionCode = true ∧
    stream.length = 4378 ∧
    decode 494 stream = some testReadings ∧
    allReadings.length = 1050 ∧
    (allReadings.all fun r => decode 1 (encode r) == some [r]) = true := by
  decide

end TypeshiCompose
