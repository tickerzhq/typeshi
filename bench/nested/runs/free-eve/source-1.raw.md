I worked these out by hand and checked each one against several of its examples, but I have not run them.

1. Keeps only the odd elements.
2. Drops the odd elements and halves the even ones.
3. Repeats once per element: if the first element is odd, add 1 to all, otherwise halve all.
4. Repeats once per element: if the first element is greater than the last, reverse, otherwise add 1 to all.
5. If the first element is odd, adds the length to every element, otherwise reverses.
6. If the first element is greater than the last, doubles everything once per element, otherwise sorts.
7. If the first element is odd, reverses when first > last and drops the first element when not. If the first element is even, gives the sum.
8. Repeats once per element, on each element separately: odd becomes 2x+1, even is halved.
9. Repeats once per element: rotate, then add 1 to all if the new first element is odd.
10. Each odd x becomes x, 2x, and each even x becomes x+1.
11. If the first element is greater than the last, takes running sums once per element, otherwise duplicates each element in place.
12. Repeats once per element: drop the first element if it is greater than the last, otherwise rotate.
13. Sorts, expands each x to x, 2x, then removes duplicates across the whole list.
14. Adds the length to every element, takes running sums, then reverses.
15. Removes duplicates, doubles once per remaining element, then sorts in descending order.
16. Takes running sums, adds 1, expands each x to x, 2x, then rotates by one.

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
  "={*}^~",
  "#+(&#)@"
]
```