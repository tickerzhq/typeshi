I read the notation as follows; I checked it by hand against the examples and ran nothing.

**Single symbols, applied left to right:**
- `⢓` adds 1, `⢪` doubles, `⡌` negates and `⠈` squares.
- `⠊` reverses, `⡲` sorts and `⡼` drops the first item.
- `⠯` keeps evens, `⡳` keeps positives and `⣖` keeps items above 5.

**Blocks:** these are written row by row. Each row starts with the block's marker, and each column is its own program, padded with `⢔` (blank).
- `⡊` joins the outputs of its columns.
- `⠄` is a per-item choice: the first row holds the conditions, and a blank condition means "otherwise".
- `⢯` is the same kind of choice, repeated until the chosen action is blank.

**Nesting:** a block inside a column is spread down that column, one symbol per row. Programs 11, 13, 14 and 15 use this.

```json
[
  "⠄⠯⢔⠄⠈⢓",
  "⠄⡳⢔⠄⡌⢓⠄⢔⢪",
  "⡼⡼⡼",
  "⢓⠈⢓⠈",
  "⡊⡲⡌",
  "⡊⡳⠊⡊⢔⡼",
  "⢯⡳⢔⢯⢔⢓",
  "⡲⡼⡼⡌",
  "⠄⣖⢔⠄⢪⡌⠄⢪⢔",
  "⠄⠯⢔⠄⢓⢪⠄⢪⢓",
  "⡊⠄⡲⡊⡳⢔⡊⢔⢔⡊⠄⢔⡊⢪⢔⡊⡌⢔",
  "⡊⢓⡌⢓⡌⡊⢓⢓⡌⡌",
  "⠄⠯⢔⠄⢯⡌⠄⣖⢔⠄⢔⢔⠄⢯⢔⠄⢔⢔⠄⢓⢔",
  "⡊⢓⠄⡊⢓⠯⡊⢓⢔⡊⢔⠄⡊⢔⢔⡊⢔⢓",
  "⠄⡳⢔⠄⠄⠈⠄⠯⢔⠄⢔⢔⠄⠄⢔⠄⢪⢔⠄⡌⢔",
  "⠯⡊⢪⠊⡊⢪⢔"
]
```