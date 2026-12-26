Only part of the notation is decoded, so many of these programs are guesses.

**What the examples settle:**
- ⢓ adds 1.
- ⢪ doubles.
- ⡌ negates.
- ⠈ squares.
- ⠊ reverses.
- ⡲ sorts.
- ⡼ drops the first item.
- ⠯ keeps evens, ⡳ keeps positives, and ⣖ keeps values above 5. The same three glyphs also act as tests.
- ⡊ joins two results.
- ⠄ and ⢔ mark if/else.
- ⢯ marks repeat-until.

**What I could not settle:** I did not find the rule for the order in which the glyphs of a longer program are read.

**How confident each answer is:**
- **Most confident:** 3. Program 3 is the same glyph repeated, so reading order does not matter.
- **Fairly likely:** 4 and 8, which rest on one four-glyph example.
- **Modelled on a similar example:** 1, 5, 7, 9 and 16. I know what each should do, but the glyph order is assumed.
- **Weak guesses:** 2, 6, 10, 11, 12, 13, 14 and 15. I know what each should do, but the arrangement of glyphs is a guess.

```json
[
"⠄⠈⢔⠯⢓⠄",
"⢪⢔⠄⡌⠄⡳⠄⢓⢔",
"⡼⡼⡼",
"⢓⠈⠈⢓",
"⡌⡊⡲",
"⢔⡼⡊⡳⠊⡊",
"⢔⢯⢔⡳⢓⢯",
"⡼⡼⡌⡲",
"⡌⢔⠄⢪⠄⣖⠄⢪⢔",
"⢓⢪⢔⠄⢓⠄⠯⠄⢪⢔",
"⡲⡊⠄⢪⢔⡳⡌⠄",
"⢔⡊⢓⡌⡊⡌⢓⡊⢓⢓",
"⠄⢯⢔⣖⢓⢯⢔⠯⡌⠄",
"⢓⢔⢔⠄⠯⠄⡊⢓⢓⢓",
"⠄⠄⢪⢔⠯⡌⠄⢔⡳⠈⠄",
"⢔⢪⡊⠊⢪⡊⠯"
]
```