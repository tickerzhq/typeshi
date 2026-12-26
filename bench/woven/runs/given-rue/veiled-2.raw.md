I read the notation as follows.

**Single symbols**
- ⢓ adds 1, ⢪ doubles, ⡌ negates and ⠈ squares.
- ⠊ reverses, ⡲ sorts and ⡼ drops the first item.
- ⠯ keeps evens, ⡳ keeps positives and ⣖ keeps values above 5.
- ⢔ does nothing.

**Branching symbols**
- ⡊, ⠄ and ⢯ each start a row, with one symbol per branch. Reading down the rows gives each branch's program.
- ⡊ concatenates the branch results.
- ⠄ picks, for each item, the first branch whose test passes.
- ⢯ does the same as ⠄ but repeats until the first branch's test passes.

I checked the answers by hand against the examples, not by running them. Items 11, 13, 14 and 15 nest one branching symbol inside another, so they lean most on this reading.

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
  "⡊⢓⡌⢓⢔⡊⢓⢓⡌⢔",
  "⠄⠯⢔⠄⢯⡌⠄⣖⢔⠄⢔⢔⠄⢯⢔⠄⢔⢔⠄⢓⢔",
  "⡊⢓⠄⡊⢓⠯⡊⢓⢔⡊⢔⠄⡊⢔⢔⡊⢔⢓",
  "⠄⡳⢔⠄⠄⠈⠄⠯⢔⠄⢔⢔⠄⠄⢔⠄⢪⢔⠄⡌⢔",
  "⠯⡊⢪⠊⡊⢪⢔"
]
```