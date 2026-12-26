I worked these out by hand and have not run them.

**Symbols**
- `⢈` adds 1, `⡖` doubles, `⣵` negates and `⣧` squares.
- `⣎` reverses, `⡯` sorts and `⠳` drops the first item.
- `⣏` (even), `⡍` (positive) and `⣹` (greater than 5) are tests:
  - alone, a test filters the list;
  - with one part, it repeats that part until the test holds;
  - with two parts, it means if/else.
- `⡦` applies two parts to the list and joins the results.
- `⡸` runs one part and then the other.

**Nesting:** when a part has several symbols, the head symbol is repeated for each step. `⣽` fills the empty slots of the shorter part.

**Least certain:** 10, 12, 14 and 16 rely on this nesting rule where both parts have several symbols, or on `⡸` to keep steps separate. The examples only show one long part at a time.

```json
[
  "⣏⣧⢈",
  "⡍⣽⢈⡍⣵⡖",
  "⠳⠳⠳",
  "⢈⣧⢈⣧",
  "⡦⡯⣵",
  "⡦⣽⣎⡦⡍⠳",
  "⡍⢈",
  "⡯⠳⠳⣵",
  "⣹⡖⣽⣹⡖⣵",
  "⣏⢈⡖⣏⡖⢈",
  "⡦⡍⣽⡦⡖⣽⡦⣵⡯",
  "⡸⡦⡦⡸⢈⢈⡸⣵⣵",
  "⣏⣹⣽⣏⢈⣵",
  "⡦⢈⣽⡦⢈⣏⡦⢈⢈",
  "⡍⣏⣽⡍⡖⣽⡍⣵⣧",
  "⡸⣏⣎⡦⣎⣽⡦⡖⣵⡦⡖⣵"
]
```