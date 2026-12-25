I couldn't work out the rules of this notation, so the 16 programs below are guesses and most are probably wrong. They are pieced together from the example programs whose behaviour looks closest to each target. I could not check any of them.

These are the patterns I found in the examples you gave:
- ⡊ adds 1 to each item, ⠾ adds 3, and ⣑ drops the first two items.
- ⠕⡍⡍⠾⡍⣵⢦⡍ maps x to 2x+2 when x>0, and to -x otherwise.
- ⠕⡍⡍⠍⡍⡊⣣⡍ maps x to max(x,6).
- ⣖⡍⢗⣑ maps x to (x+1)².
- ⠍⢗ adds 1 to odd items and leaves even items alone.

What each numbered block actually does:
1. Even items are squared; odd items get 1 added.
2. Positive items are negated; the rest become 2x+2.
3. Drop the first three items.
4. Each item becomes ((x+1)²+1)².
5. The sorted list, followed by the negated list.
6. The positive items, followed by the reversed list without its first item.
7. Positive items stay; the rest become 1.
8. Sort, negate, then drop the first two.
9. Items above 5 are multiplied by 4; the rest are negated.
10. Even items become 2x+2; odd items become 2x+1.
11. Positive items doubled and the rest negated, followed by the sorted list.
12. Apply "list+1, then the negated list" twice, giving four blocks.
13. Even items become max(x,6); odd items are negated.
14. The list plus 3, followed by ⠍⢗ of the list.
15. Negative items are squared; the rest are doubled if even and negated if odd.
16. The even items times 4, followed by the even items reversed.

```json
["⢦⣖⡊","⠕⡍⡍⣵⢦⡍⠾⡍","⣑⡊","⣖⡍⢗⣖⡍⢗⣑","⣖⡍⡍⡎⡍⣵⡍","⣖⡍⡍⠕⡍⡍⠾⡍⣵⢦⡊⡍⡍⢦⢦⡍","⠕⡍⡍⠍⡍⡊⡍","⣑⣵⢦⣵⢦⡎","⣖⡍⡵⡍⠍⣵⢦","⢦⡊","⣖⡍⡍⠕⡍⡍⠾⡍⣵⢦⡍⡍⡎⡍","⣵⡊⣵⡊","⢦⠕⡍⡍⠍⡍⡊⣣⡍","⣵⠾⠍⢗","⣖⡍⢦⣖","⣖⡍⡍⡵⡍⠍⣵⡍⢦⢗⡍"]
```