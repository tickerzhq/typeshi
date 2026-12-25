Each rule below was worked out by hand from the examples; I had no tools to run the programs.

1. Even items are squared, odd items get +1.
2. Positive items are negated, the rest become (x+1)*2.
3. The first three items are dropped.
4. "Add 1, then square" is done twice.
5. The sorted list is followed by the negated list.
6. The positive items are followed by the reversed list without its first item.
7. Positive items are kept, the rest become 1 (built as 6, negated, +6, +1).
8. The list is sorted, negated, and loses its first two items.
9. Items above 5 are multiplied by 4, the rest are negated.
10. Even items become (x+1)*2, odd items become 2x+1.
11. Positive items are doubled and the rest negated, followed by the sorted list.
12. Four lists are joined: x+2, 1-x, -(x+1), and the original.
13. Odd items are negated. Even items above 5 are kept, and other even items become 6.
14. The list with 3 added is followed by the list with odd items +1 and even items kept.
15. Positive even items are doubled, positive odd items are negated, and the rest are squared.
16. Only even items are kept, then the list times 4 is followed by the list reversed.

In block 9 no example contains a 6, and in block 11 none contains a 0, so those cases are assumed.

```json
[
  "?=^+",
  "?$-&+*",
  "∴!",
  ":&+^",
  "@%-",
  "@$&~!",
  "?$_&#&-&:∴++",
  "&%&-:!",
  "?£:*-",
  "?=&+*&*+",
  "@?$*-%",
  "@:+@&-+@&+-_",
  "?=?£_#-",
  "@∴+?=_+",
  "?$?=*-^",
  "&=@:*~"
]
```