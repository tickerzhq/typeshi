I could not work out how this notation encodes programs, so every entry below is null.

**What the example programs do.** I could tell what each one does:

| Program | Effect |
|---|---|
| ⡊ | keep positives |
| ⠸ | sum of the even elements |
| ⠝ | 2x+1 |
| ⡠ | sort descending |
| ⡐ | sort ascending, then drop the first element |
| ⢾ | negate |
| ⠯ | double |
| ⡊⠘ | reverse and negate |
| ⠸⡊ | sum |
| ⢾⣩ | drop the first element, then sum |
| ⣩⠝ | keep even elements |
| ⡠⢈ | (x+1)² |
| ⣌⠯ | count positives |
| ⢾⣌ | sort ascending |
| ⡐⠯ | x+1 |

**What the twelve targets need.** I could also tell what each target list does:
1. Sum of squares.
2. Negate, then sort ascending.
3. Drop the last element, then reverse.
4. Count the even elements.
5. Sum of squares of the positives.
6. Sort descending, then drop the first element.
7. Count the negatives.
8. Reverse, then 2x+1.
9. Keep evens, reverse, then 2x+1.
10. Sum of x²+1 over the odd elements.
11. Sort descending, drop the first element, then square.
12. Drop the first element, keep positives, then sum of (x+1)².

**Why I couldn't write them.** The symbols do not combine one character at a time. For example, ⡐ alone sorts and drops the first element, ⠯ alone doubles, but ⡐⠯ adds 1. Likewise ⡠ sorts descending, yet ⡠⢈ keeps the original order. So meaning seems to live below the character level, perhaps in the dot bit patterns. I tried several readings of those bits and none gave a consistent decoding. Without one, I can't build new programs that would reliably be correct.

```json
[null,null,null,null,null,null,null,null,null,null,null,null]
```