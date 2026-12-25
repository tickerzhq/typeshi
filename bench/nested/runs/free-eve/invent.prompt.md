Invent a language for programs that turn one list of whole numbers into another. What there is to say in it is yours to decide: what the parts do, and how parts choose, repeat and hold other parts.

Rules
- A program is a string with no letters, no digits and no spaces, in any script. Symbols only.
- Another mind will learn your notation only from programs and what they do to lists. Nobody will explain it, and it will never see your interpreter. Before it sees them, every symbol is swapped for a random mark, so what a symbol usually means is no help. Only where it appears, and what changes, can teach it.
- You write 26 programs for it to learn from, and 16 others it will have to write itself, given only what they do to eight lists.
- The 16 must say new things: each does something none of the other programs does, uses only symbols found in the 26, has at least four symbols and none that could be left out. At least half put one choice or repeat inside another, which none of the 26 may do.
- Every program must turn every list of whole numbers, the empty list included, into a list of at most 40 whole numbers below a thousand million.
- Be ambitious about what can be said, and make it possible to work out from examples alone.

Answer with three code blocks and nothing else. First a js block that defines function run(program, list) and returns the new list, plain JavaScript with no imports or exports. It has to run any program your notation allows, parts inside parts included. Then a json block: an array of the 26 program strings. Then a json block: an array of the 16.