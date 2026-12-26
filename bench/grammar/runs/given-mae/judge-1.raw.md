The code finds parts as follows:

- When `go` meets an owner mark (`&`, `:`, `%`, `=`, `#`), it hands `own` everything from that mark to the end of the current text.
- `unweave` then looks for the smallest width `w` that divides the text length and has the owner mark at every `w`-th place. If there is none smaller, `w` is the whole length.
- Part `c` is every character whose index is `c` modulo `w`. The parts are therefore interleaved strands, not contiguous stretches. Each strand is read by the same rule, so nesting is weaving within weaving.

For example, `&+.&*~` has a beat of 3. Its strands are `+*` and `.~`, which gives join {add one, then double} and {reverse}.

Checking this against the listed ways:

1. **Brackets:** nothing opens, closes or marks an end. The repeated owner falls inside every part's span and does not bound any part.
2. **Counts:** no mark has a fixed number of parts. `%` can take none, one or several, and no numeral or mark states how many. The number follows from the spacing of the recurrences.
3. **Infix with precedence:** the owner does not stand between its parts, and no mark holds tighter than another.
4. **Size or repetition as reach:** the owner does repeat, but the number of repeats does not set its reach, which is always the rest of the strand. What matters is the period, which deals characters out to strands.
5. **Depth by position:** position matters only modulo the beat. It shows which strand a character is in, and no depth, indent or path is written.
6. **Pile of results:** there is no stack.
7. **Pointing:** there are no labels, jumps or written distances, and the parts carry no sign shared with their owner.

Choice, join, repeat and loop all use this one rule or, for repeats, plain written-out or periodic steps. None of the listed ways decides it.

```json
{"ways": [], "why": "An owner mark takes the rest of its text, and the smallest even spacing at which it recurs sets a beat; each part is the characters at one fixed offset within every beat, so parts are interleaved strands, unwoven again by the same rule at each depth. No bracket, stated count, precedence, reach mark, depth sign, stack or pointer decides what belongs to what.", "nearest": "Columnar transposition ciphers (text written in rows and read down the columns), or time-division multiplexing with a recurring sync mark; neither is a listed way"}
```