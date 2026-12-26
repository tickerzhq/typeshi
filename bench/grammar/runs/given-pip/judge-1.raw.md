The code deals marks out one at a time around a growing circle of parts.

- **Who gets a mark:** each mark belongs to whichever part's turn it is. An owner mark (`: ? @ $`) seats a new part at the end of the circle, and that part joins the same round.
- **What `_` does:** it is a pass. If the player's latest step is an owner, the pass also seats another part for that owner. Any ordinary step by that player ends the hold.

Tracing `?&_*-` shows this:

1. Top plays `?`, which seats part A.
2. A plays `&`.
3. Top plays `_`, which seats part B.
4. A plays `*`.
5. B plays `-`.

This gives A = `&*` and B = `-`, matching the description "if even double else negate". The parts are interleaved, not contiguous.

Checking the listed ways:

1. **Brackets:** nothing opens, closes or ends a part. `_` adds a part or passes, and earlier parts keep receiving marks afterwards.
2. **Counts:** no mark takes or states a fixed number of parts.
3. **Binding strength:** no mark sits between two parts with a tighter or looser hold.
4. **Size or repetition:** no mark's size, weight or repetition sets its reach. Repeated `_` marks are separate turns by different players.
5. **Depth by position:** nothing shows depth. A mark's place in the deal gives a turn in the circle, not a nesting level, and parts at any depth sit in one flat circle.
6. **Pile of results:** the circle holds open parts that receive marks in rotation. It is not a stack of results that operators consume.
7. **Pointing:** there are no labels, jumps, written distances or shared signs. The link comes only from whose turn it is.

All four forms (choice, join, repeat, loop) use this same turn-taking, so none of the listed ways decides it.

```json
{"ways": [], "why": "Marks are dealt one at a time in rotation to a growing circle of parts, so a mark belongs to the part whose turn it is. An owner mark seats a new part, and a rest on that owner's later turn seats another, with no closing marks, counts, precedence, depth signs, stack or labels.", "nearest": "Round-robin interleaving, as in time-division multiplexing or dealing cards round a table, with some likeness to writing a tree in level order using a queue"}
```