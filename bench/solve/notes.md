## Layout of a program

Write every program as notes first and code second. The notes are `//` lines before the first `fn`; the language ignores them, but you need them, since you cannot go back and change what you wrote.
- `// rules:` one line for each rule of the task, saying what changes and what stays unchanged, copying exact words such as "more than", "at least", "in a row".
- `// state:` each variable, its start value and the only events that change or reset it.
- `// edges:` empty input, ties, the last item, exact limits.
- `// trace:` one example followed step by step to its answer.

If the trace disagrees with a rule, write the corrected rule on the next `//` line before the code.
