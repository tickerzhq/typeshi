Every leaf is written with its full path before it. `⣐` means the first child and `⡶` means the second. Leaves that share the same path are composed in order. The last item of a node's head decides what the node does:
- A predicate head with two children means if/else, applied to each element.
- A predicate head with one child means "apply the child until the predicate holds".
- A head of n copies of `⣛` means "repeat the child n times".
- `⣾` is the identity, and a node with two children concatenates their results.

The primitives are:
- `⣄` adds 1.
- `⡷` doubles.
- `⣗` negates.
- `⡯` squares.
- `⣫` reverses the list.
- `⢬` sorts it.
- `⠌` drops the first element.
- `⠖` keeps even numbers.
- `⢄` keeps numbers above 0.
- `⢿` keeps numbers above 5.

```json
["⠖⣐⡯⡶⣄","⢄⣐⣗⡶⣄⡶⡷","⣛⣛⣛⣐⠌","⣄⡯⣄⡯","⣾⣐⢬⡶⣗","⣾⣐⢄⡶⣫⡶⠌","⢄⣐⣄","⢬⠌⠌⣗","⢿⣐⡷⣐⡷⡶⣗","⠖⣐⣄⣐⡷⡶⡷⡶⣄","⣾⣐⢄⣐⣐⡷⣐⡶⣗⡶⢬","⣾⣐⣾⣐⣐⣄⣐⣐⣄⣐⡶⣗⣐⡶⣄⡶⣾⡶⣐⣄⡶⣐⣗⡶⡶⣾","⠖⣐⢿⣐⣐⣄⡶⣗","⣾⣐⣄⣐⣄⣐⣄⡶⠖⡶⣐⣾⡶⡶⣄","⢄⣐⠖⣐⣐⡷⣐⡶⣗⡶⡯","⣾⣐⠖⣐⡷⣐⡷⡶⠖⡶⣫"]
```