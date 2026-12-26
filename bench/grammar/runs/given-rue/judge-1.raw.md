The code handles the four forms like this:

- **Finding the parts:** when `parse` meets `&`, `?` or `@`, it measures the distance to the next copy of the same mark. That distance is the stride. It then deals the characters out in turn: the character at offset v after each beat goes to voice v. For example, `?%.?*-` has stride 3, so its voices are `%*` and `.-`. The parts are interleaved, and neither one is a contiguous stretch of text.
- **Nesting:** each voice is pulled out as its own string and parsed again. An inner weave's marks are therefore spread through the outer one, as in `?=.?&+?*.?^.`, whose voices are `=&*^` and `.+..`.
- **Ending:** the weave stops when the mark fails to appear on the next beat.
- **Repeats and loops:** a repeat such as `+++` is only the steps written out again. A loop is a weave with `@`, or `?` where the steps are simply unrolled.

Checked against the listed ways:

- **1, brackets:** nothing opens or closes a voice. The repeated mark sits between rounds of all the voices, not around any one of them.
- **2, counts:** no mark has a fixed number of parts following it as whole units. The spacing does set the number of voices, but a step's owner is its place in the cycle.
- **3, holding tighter:** there is no precedence.
- **4, size or repetition as reach:** this is the closest, since the mark repeats for as long as the weave lasts. But the repetition is a regular beat. It does not rank marks by strength, and it does not say which voice a character belongs to.
- **5, depth by position:** position gives the voice (offset modulo stride), not the depth. No depth or path is written.
- **6, pile of results:** there is no stack.
- **7, pointing:** no mark names or jumps to another place. The distance is a period for dealing characters out, not a reference to a target.

Parts are decided by phase within a repeating cycle, which is none of the listed ways.

```json
{"ways": [], "why": "The parts are interleaved: the gap between the first two copies of a mark sets a stride, and each character belongs to the voice given by its offset within that repeating cycle, for as long as the mark keeps landing on the beat. Nested weaves are found by pulling out each voice and applying the same rule again, so no bracket, count, precedence, reach, depth, stack or pointer decides membership.", "nearest": "Interleaved (time-division multiplexed) streams, or a columnar transposition cipher: text laid out in rows of equal width and read down the columns"}
```