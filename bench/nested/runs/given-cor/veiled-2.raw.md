Each symbol below is my reading of the examples.

- **Single steps (applied to every element or the whole list):**
  - ⢖ adds 1, ⠷ doubles, ⣠ negates, ⡝ squares.
  - ⢐ reverses, ⠅ sorts, ⣶ drops the first element.
  - ⠉ keeps even numbers, ⡠ keeps positive numbers, ⠄ keeps numbers greater than 5.
- **Sequencing:** steps written side by side run left to right.
- **Conditional:** ⡍ test ⠹ A ⢵ means "if the test holds, apply A, otherwise apply the part after ⠹". An empty A means "leave unchanged".
- **Concatenation:** ⡏ A ⠹ B ⡒ means "output of A followed by output of B".
- **Repeat until:** ⡂ test f ⣉ means "apply f until the test holds".

How each answer works:

1. Even numbers are squared, odd numbers get 1 added.
2. Positive numbers are negated, others become (x+1)×2.
3. Drop the first three elements.
4. The output is ((x+1)²+1)².
5. Sorted list, then the negated original.
6. Positive elements, then the reversed list without its first element.
7. Non-positive numbers get 1 added until they are positive, which always lands on exactly 1.
8. Negate, sort, reverse to get descending order, then drop two.
9. Numbers greater than 5 are multiplied by 4, others are negated.
10. Even numbers become (x+1)×2, odd numbers become 2x+1.
11. Positive numbers doubled and others negated, then the sorted list.
12. The step "list with 1 added, then the negated list" is applied twice. This gives [L+2, 1−L, −1−L, L].
13. Odd numbers are negated; even numbers get 1 added until they exceed 5.
14. The list with 3 added, then the list with even numbers unchanged and odd numbers plus 1.
15. Among positives, even numbers are doubled and odd numbers negated; non-positives are squared.
16. The even numbers times 4, then the even numbers reversed.

```json
["⡍⠉⡝⠹⢖⢵","⡍⡠⣠⠹⢖⠷⢵","⣶⣶⣶","⢖⡝⢖⡝","⡏⠅⠹⣠⡒","⡏⡠⠹⢐⣶⡒","⡂⡠⢖⣉","⣠⠅⢐⣶⣶","⡍⠄⠷⠷⠹⣠⢵","⡍⠉⢖⠷⠹⠷⢖⢵","⡏⡍⡠⠷⠹⣠⢵⠹⠅⡒","⡏⢖⠹⣠⡒⡏⢖⠹⣠⡒","⡍⠉⡂⠄⢖⣉⠹⣠⢵","⡏⢖⢖⢖⠹⡍⠉⠹⢖⢵⡒","⡍⡠⡍⠉⠷⠹⣠⢵⠹⡝⢵","⡏⠉⠷⠷⠹⠉⢐⡒"]
```