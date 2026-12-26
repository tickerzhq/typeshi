I decoded the notation by hand from your examples; I had no tools to run anything, so these programs are untested beyond checking them against the listed pairs.

**Basic symbols**

| Symbol | Meaning |
|---|---|
| ⢓ | add 1 |
| ⢪ | double |
| ⡌ | negate |
| ⠈ | square |
| ⠊ | reverse |
| ⡲ | sort ascending |
| ⡼ | drop the first item |
| ⠯ | keep evens |
| ⡳ | keep positives |
| ⣖ | keep items greater than 5 |
| ⢔ | blank: identity, padding or "else" |

**Block symbols**

These are written in rows that each start with the block symbol, and each column is read downwards as its own program.

- **⡊** runs each column on the input and joins the results.
- **⠄** has conditions in its first row. Each item goes through the column of the first condition it meets.
- **⢯** works like ⠄ but repeats, and an item stops once it meets the first condition.

**What each numbered block does**

1. Evens are squared; odds get +1.
2. Positives are negated; the rest get +1, then doubled.
3. Drop the first three items.
4. Add 1, square, add 1, square.
5. Sorted list, then the negated list.
6. Positives, then the reversed list without its first item.
7. Add 1 until positive.
8. Sort, drop two, negate.
9. Items over 5 are multiplied by 4; the rest are negated.
10. Evens get +1 then doubled; odds are doubled then +1.
11. Positives doubled and the rest negated, then the sorted list.
12. Four copies joined: x+2, 1−x, −(x+1), x.
13. Evens get +1 until over 5; odds are negated.
14. x+3 for every item, then the list with odds raised by 1.
15. Positive evens are doubled, positive odds are negated, and the rest are squared.
16. Keep evens, then join four times those with their reverse.

```json
[
"⠄⠯⢔⠄⠈⢓",
"⠄⡳⢔⠄⡌⢓⠄⢔⢪",
"⡼⡼⡼",
"⢓⠈⢓⠈",
"⡊⡲⡌",
"⡊⡳⠊⡊⢔⡼",
"⢯⡳⢔⢯⢔⢓",
"⡲⡼⡼⡌",
"⠄⣖⢔⠄⢪⡌⠄⢪⢔",
"⠄⠯⢔⠄⢓⢪⠄⢪⢓",
"⡊⠄⡲⡊⡳⢔⡊⢔⢔⡊⠄⢔⡊⢪⢔⡊⡌⢔",
"⡊⢓⡌⢓⢔⡊⢓⢓⡌⢔",
"⠄⠯⢔⠄⢯⡌⠄⣖⢔⠄⢔⢔⠄⢯⢔⠄⢔⢔⠄⢓⢔",
"⡊⢓⠄⡊⢓⠯⡊⢓⢔⡊⢔⠄⡊⢔⢔⡊⢔⢓",
"⠄⡳⢔⠄⠄⠈⠄⠯⢔⠄⢔⢔⠄⠄⢔⠄⢪⢔⠄⡌⢔",
"⠯⡊⢪⠊⡊⢪⢔"
]
```