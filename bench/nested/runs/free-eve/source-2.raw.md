I worked out each program by hand and checked it against at least some of its examples. I did not run any of them.

1. Keeps only odd elements.
2. Keeps only even elements, halved.
3. Repeats n times (n = list length): add 1 if the first element is odd, otherwise halve.
4. Repeats n times: reverse if first > last, otherwise add 1.
5. If the first element is odd, adds n; otherwise reverses.
6. If first > last, multiplies by 2^n; otherwise sorts.
7. If the first element is even, sums. If it is odd, reverses when first > last and otherwise drops the first element.
8. Repeats n times on each element: odd becomes 2x+1, even is halved.
9. Repeats n times: rotate, then add 1 if the first element is odd.
10. Each odd x becomes x, 2x; each even x becomes x+1.
11. If first > last, takes running sums n times; otherwise duplicates each element.
12. Repeats n times: drop the first element if first > last, otherwise rotate.
13. Sorts, expands each x to x, 2x, then removes duplicates.
14. Adds n, takes running sums, then reverses.
15. Removes duplicates, sorts in descending order, then multiplies by 2^(number of distinct values).
16. Takes running sums, adds 1, expands each x to x, 2x, then rotates.

```json
[
  "(?|_])",
  "(?_|/])",
  "{?+|/]}",
  "{!~|+]}",
  "?{+}|~]",
  "!{*}|^]",
  "?!~|_]|$]",
  "{(?*+|/])}",
  "{@?+|]}",
  "(?&#|+])",
  "!{#}|(&)]",
  "{!_|@]}",
  "^(&#)=",
  "{+}#~",
  "=^~{*}",
  "#+(&#)@"
]
```