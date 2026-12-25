I worked these out by hand from the examples and did not run any code.

1. Odd values are doubled and even values get +1, applied to each element.
2. Absolute value of each element.
3. Keep only the positive values.
4. Keep only the even values.
5. Each v becomes v·2^v when positive, otherwise it is unchanged.
6. Each v is followed by v+1.
7. The first element is a repeat count. Each turn adds 1 if the first remaining value is odd, otherwise it doubles everything.
8. Each v becomes the v-th tetrahedral number, or 0 if v is not positive.
9. Odd values become triangular numbers, even values stay as they are, and negatives become 0.
10. Sum of the positive values.
11. If the second element is larger than the first, map each value to its triangular number. Otherwise reverse the list.
12. If the first element is odd, add it to the rest (negatives add nothing). Otherwise sort the list.
13. Reverse the list and add its length to every element.
14. Drop the last element, then output the reversed list followed by the list itself.
15. The first element is a repeat count. Each turn appends a copy of the list with 1 added.
16. The first element is a repeat count. Each turn drops non-positive values and adds 1 to the others. The examples never show a 0 after the first element, so how 0 is treated there is a guess.

```json
[
  "[(%?*:+)]",
  "[(?:-)]",
  "[(?:/)]",
  "[(%?/:)]",
  "[{}<*>]",
  "[{+}]",
  "<(%?+:*)>",
  "[@@$]",
  "[(%?@$:@#)]",
  "[(?:/)]$",
  "('?[@$]:~)",
  "(%?<+>:^)",
  "{#}~<+>",
  "~/{~}",
  "<{+}>",
  "<[(?+:/)]>"
]
```