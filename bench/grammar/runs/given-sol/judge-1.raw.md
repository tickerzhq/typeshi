The notation is none of the listed ways.

**How the code finds parts.** When `exec` meets an owner sign (a test, `&`, `@`, `?`, `$` or `§`), that sign owns everything to the end of the current strand. `unweave` then finds the smallest spacing p ≥ 2 at which the owner's sign recurs at every multiple of p. If it never recurs that way, p is the whole length. Part j is every p-th symbol starting from position j, so the parts are interleaved rather than contiguous. Each part is then read as a strand by the same rule.

**Check on `@=/@*.@-.`** The `@` recurs every 3 places, so the parts are `=*-` and `/..`. The first is a choice with parts `*` and `-`, and the second is a sort. This matches the description given.

**Check against the listed ways:**
1. **Brackets:** Nothing opens or closes. The repeated owner does not end a part, because every part continues past it. `.` is only padding, trimmed from the end of a strand and otherwise ignored.
2. **Counts:** No sign has a fixed number of parts, and no mark states one. `&` can take any number, and the number falls out of the spacing of the repeats.
3. **Mark between parts:** There is no infix mark and no binding strength.
4. **Size or repetition as reach:** An owner always reaches to the end of its strand. Repeating it sets the weave, not a larger or smaller reach.
5. **Depth by position:** Nothing shows depth by indentation, a number or a path. Position in the cycle picks which part a symbol belongs to, not how deep it is.
6. **Pile of results:** There is no stack of earlier results from which operators take their parts.
7. **Pointing:** There are no labels, jumps or written distances. The owner's sign recurs, but its parts do not carry it. A symbol belongs to a part by its place in the cycle.

The same rule covers choice, join, repeat and loop at every depth, so no form falls back on a listed way.

```json
{"ways": [], "why": "An owner takes the rest of its strand, and the regular spacing at which its own sign recurs gives a period p; each part is every p-th symbol, so parts are interleaved and found by position modulo the period, then unwoven again inside each part. No bracket, arity, precedence, reach mark, depth mark, stack or pointer decides this.", "nearest": "Interleaved or time-division multiplexed streams, where a recurring sync mark sets the frame length and each channel is read from its slot in every frame; also like a table written out row by row and read by columns, as in a columnar transposition cipher."}
```