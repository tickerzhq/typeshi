I read the notation as follows; the ordering rule in nested programs is my least certain inference.

- **Order:** programs apply right to left.
- **Basic symbols:**
  - ⢈ adds 1
  - ⡖ doubles
  - ⣵ negates
  - ⣧ squares
  - ⣎ reverses
  - ⡯ sorts
  - ⠳ drops the first element
  - ⣽ does nothing and serves as padding
- **Tests:** ⣏ is even, ⡍ is above 0, and ⣹ is above 5. A test alone filters the list. After one part it means "repeat until", and with two parts it means "if/else".
- **Joining:** ⡦ concatenates two results, and ⡸ composes two parts explicitly.
- **Larger parts:** both parts are padded with ⣽ to equal length, and the joining symbol is repeated that many times.

The examples interleave the pieces of nested programs in varying orders. I wrote each part contiguously, which is a best guess at an accepted layout. This matters most for 2, 6, 9–14, 15 and 16.

```json
[
"⣧⣏⢈",
"⣵⣽⡖⢈⡍⡍",
"⠳⠳⠳",
"⣧⢈⣧⢈",
"⡯⡦⣵",
"⡍⣽⠳⣎⡦⡦",
"⢈⡍",
"⣵⠳⠳⡯",
"⡖⡖⣵⣽⣹⣹",
"⡖⢈⢈⡖⣏⣏",
"⡖⡍⣵⡯⣽⣽⡦⡦⡦",
"⢈⡦⣵⢈⡦⣵⡸⡸⡸",
"⢈⣹⣵⣽⣏⣏",
"⢈⢈⢈⢈⣏⣽⡦⡦⡦",
"⡖⣏⣵⣧⣽⣽⡍⡍⡍",
"⡖⡖⣎⣽⡦⡦⣏⣽⣽⣽⣽⣽⡸⡸⡸⡸⡸⡸"
]
```