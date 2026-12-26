The run of `.` and `:` before each mark is a complete address.

- **Ownership:** `build` compares the length of that run with the current depth. A mark owns the following marks whose runs are longer.
- **Separating parts:** among the owned marks, the character at the current depth says which part each belongs to. A change from `.` to `:` or back starts a new part.
- **All four forms:** the choice, join, repeat and loop all get their parts from this same `build` step, so one method covers everything.

Checking the other ways:

- **Brackets (1):** nothing opens, closes or marks an end.
- **Counts (2):** no mark takes a fixed number of parts. The number of parts found decides whether a test filters, loops or chooses, not the reverse. Repeated `@` counts rounds, not parts.
- **Binding strength (3):** no mark sits between two parts and holds tighter or looser.
- **Principia dots (4):** the dots look similar, but there they show how far a connective reaches. Here they give each step's own depth and branch.
- **Pile of results (6):** there is no stack of earlier results.
- **Pointing elsewhere (7):** the shared prefix could look like a sign shared by owner and parts. However, it works only by position, depth and adjacent change, and the same prefix recurs under different owners, so it is a trail and not a label being looked up.

This is way 5: depth shown by a count beside each step, together with the trail of branches the step is inside.

```json
{"ways": [5], "why": "Each mark carries a prefix of . and : whose length gives its depth, so it belongs to the nearest earlier shallower mark; the prefix character at each level says which part it is in, with a change of character starting a new part. The prefix is thus the trail of branches the step is inside, and it is used the same way for choices, joins, repeats and loops.", "nearest": "An outline or file path with the full trail written beside each item, like Markdown or Org-mode heading levels marked by repeated signs, but with two alternating bullet characters to separate sibling parts"}
```