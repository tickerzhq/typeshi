-- Written by node compression/converge.mjs. Do not edit by hand.
-- The 12 bit code by parts that lamarckian learning produced (seed 3): for each part the
-- sender's table (value to code) and the receiver's (code to value). A message is the three codes.
-- Lean checks, reading by reading, how many of the 945 readings built from values seen in
-- training come back exactly: 945.

namespace TypeshiConverge

def sendIndex : List Nat := [90, 76, 20, 66, 43, 112, 123, 78, 120, 14, 28, 9, 92, 19, 45, 113, 69, 65, 86, 105, 119, 115, 4, 2, 72, 26, 126, 30, 29, 88, 73, 121, 117, 83, 116, 98, 77, 13, 7, 107, 11, 31, 33, 58, 51, 74, 64, 101, 21, 33, 123, 85, 68, 103, 106, 91, 10, 41, 42, 87, 3, 60, 27, 124, 118, 38, 63, 35, 48, 75]
def sendBand : List Nat := [2, 3, 5, 1, 4]
def sendDirection : List Nat := [2, 3, 0]
def readIndex : List Nat := [28, 2, 29, 60, 22, 31, 42, 38, 25, 11, 56, 40, 1, 37, 9, 5, 43, 32, 32, 13, 2, 48, 62, 1, 41, 59, 25, 62, 10, 28, 27, 41, 17, 42, 66, 67, 20, 4, 65, 32, 55, 57, 58, 4, 38, 33, 44, 27, 68, 7, 68, 44, 65, 65, 44, 40, 48, 30, 43, 13, 1, 58, 54, 66, 46, 17, 3, 18, 52, 16, 0, 10, 64, 30, 45, 69, 1, 36, 7, 56, 60, 52, 59, 33, 53, 51, 18, 59, 29, 43, 0, 55, 12, 7, 42, 29, 3, 63, 35, 2, 3, 47, 3, 53, 58, 19, 54, 39, 8, 58, 31, 29, 5, 15, 65, 21, 60, 32, 64, 20, 8, 31, 16, 50, 63, 38, 26, 29]
def readBand : List Nat := [0, 3, 0, 1, 4, 2, 0, 0]
def readDirection : List Nat := [2, 2, 0, 1]

def lookup (t : List Nat) (i : Nat) : Nat := t.getD i 0

def roundTrip (r : Nat × Nat × Nat) : Nat × Nat × Nat :=
  (lookup readIndex (lookup sendIndex r.1), lookup readBand (lookup sendBand r.2.1), lookup readDirection (lookup sendDirection r.2.2))

def seenIndexes : List Nat := [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18, 19, 20, 21, 22, 25, 26, 27, 28, 29, 30, 31, 32, 33, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 62, 63, 64, 65, 66, 67, 68, 69]
def domain : List (Nat × Nat × Nat) :=
  seenIndexes.flatMap fun i => (List.range 5).flatMap fun b => (List.range 3).map fun d => (i, b, d)

set_option maxRecDepth 100000 in
theorem convergeChecks :
    sendIndex.length = 70 ∧ sendBand.length = 5 ∧ sendDirection.length = 3 ∧
    readIndex.length = 128 ∧ readBand.length = 8 ∧ readDirection.length = 4 ∧
    (sendIndex.all fun c => decide (c < 128)) = true ∧
    (sendBand.all fun c => decide (c < 8)) = true ∧
    (sendDirection.all fun c => decide (c < 4)) = true ∧
    domain.length = 945 ∧
    (domain.filter fun r => roundTrip r == r).length = 945 := by
  decide

end TypeshiConverge
