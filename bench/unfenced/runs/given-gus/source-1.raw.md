I worked out each rule by hand from the examples; I did not run the programs.

1. Even numbers are squared, odd numbers get +1: `?=^+`
2. Positive numbers are negated, the rest become (x+1)·2: `?$-.+*`
3. The first three items are dropped: `&&&!`
4. Add 1 then square, done twice: `&&.+^`
5. The sorted list, followed by the negated original: `_%-`
6. The positives, followed by the reversed list without its first item: `_$.~!`
7. Add 1 until the number is positive: `@$+`
8. Sort, drop two, negate: `.%.&&!-`
9. Numbers above 5 are multiplied by 4, the rest are negated: `?#&&*-`
10. Even numbers become (x+1)·2, odd numbers become 2x+1: `?=.+*.*+`
11. Positives are doubled and the rest negated, followed by the sorted list: `_?$*-%`
12. "Add 1, joined with negated", applied twice: `&&_+-`
13. Even numbers go up by 1 until above 5, odd numbers are negated: `?=@#+-`
14. Every item +3, followed by every item raised to the next even number: `_&&&+@=+`
15. Positive evens are doubled, positive odds are negated, the rest are squared: `?$?=*-^`
16. Keep the evens, then join them times 4 with them reversed: `.=_&&*~`

```json
["?=^+", "?$-.+*", "&&&!", "&&.+^", "_%-", "_$.~!", "@$+", ".%.&&!-", "?#&&*-", "?=.+*.*+", "_?$*-%", "&&_+-", "?=@#+-", "_&&&+@=+", "?$?=*-^", ".=_&&*~"]
```