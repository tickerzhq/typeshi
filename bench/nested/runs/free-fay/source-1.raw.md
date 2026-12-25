I worked these out by hand from the examples; nothing was run.

1. Odd elements are doubled and even ones get +1.
2. Each element becomes its absolute value.
3. Only positive elements are kept.
4. Only even elements are kept.
5. Each positive v becomes v·2^v, and other elements are unchanged.
6. Each v becomes v, v+1.
7. The first element is a repeat count. Each turn adds 1 if the first remaining element is odd, otherwise doubles.
8. Each v becomes the sum of the triangular numbers up to v.
9. Odd elements become triangular numbers and even ones become v, with 0 for negatives.
10. The result is the sum of the positive elements.
11. If the second element is greater than the first, each element becomes its triangular number. Otherwise the list is reversed.
12. If the first element is odd, it is used as a count of +1 steps on the rest. Otherwise the list is sorted.
13. The list is reversed and its length is added to each element.
14. The last element is dropped, and the reversed remainder is followed by the remainder in its original order.
15. The first element is a repeat count, and each turn appends a +1 copy of the list.
16. The first element is a repeat count. Each turn adds 1 to positive elements and drops the others.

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