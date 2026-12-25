I couldn't work out the grammar of this notation, so the programs below are mostly guesses and most are probably wrong.

**What I could pin down:**
- **Single symbols:** ⡷ negates every element and ⣗ multiplies by 4. ⣫ sorts and drops the first element. ⢄ adds 1 to odd numbers. ⠖ gives the negated list followed by the doubled list.
- **⣾ programs:** forms like ⣾⣐A⡶B act like a per-element if/else. For example, ⣾⣐⣗⡶⡷ gives 2x+2 when x>0 and −x otherwise. I couldn't see how A and B decide the condition and the two branches.

**What each target does, and how confident the guess is:**
- **(2)** Gives −x for positive x and 2x+2 otherwise. This is ⣾⣐⣗⡶⡷ with its branches swapped, so I swapped ⣗ and ⡷. This is my most reasoned guess.
- **(3)** Drops the first 3 elements. ⢄⣐⣄⡶⡷ drops 2, so I guessed a variant.
- **(4)** Applies (x+1)² twice, giving ((x+1)²+1)². ⠖⣐⣾⡶⣄ gives (x+1)², so I nested it inside itself.
- **(8)** Sorts, negates, then drops 2.
- **(9)** Gives 4x when x≥7 and −x otherwise.
- **(10)** Gives 2x+2 for even x and 2x+1 for odd x.
- **(14)** Gives x+3 followed by the ⢄ result.
- **(1), (5)–(7), (11)–(13), (15), (16):** I could describe the pattern for some of these but had no reliable way to build the program. These answers are close to blind guesses.

```json
["⣾⣐⣄⣐⡷⡶⢬","⣾⣐⡷⡶⣗","⢄⣐⢿⡶⡷","⠖⣐⣾⡶⠖⣐⣾⡶⣄","⠖⣐⣄⡯⡶⡷","⣛⣛⣐⣄⡯","⣾⣐⠌⡶⣛","⣄⡯⡷⢄⣐⣄⡶⡷","⣾⣐⠌⡶⡷","⢄⣐⣄","⣾⣐⣫⢿⡶⡷⢬","⠖⣐⢿⣐⣄⡶⠖","⣾⣐⣄⣐⡷⡶⠖","⠖⣐⢿⣐⣄⡶⢄","⣾⣐⣫⡶⣾⣐⣄⣐⡷⡶⣫","⢬⠌⣗⢬"]
```