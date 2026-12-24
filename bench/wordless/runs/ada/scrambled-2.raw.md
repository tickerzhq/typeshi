I couldn't find a consistent rule for how the symbols combine, so all 12 are null.

- **Single symbols:**
  - ⡊ keeps positives.
  - ⠸ sums the even elements.
  - ⠝ maps x to 2x+1.
  - ⡠ sorts descending.
  - ⡐ sorts ascending and drops the first element.
  - ⢾ negates each element.
  - ⠯ doubles each element.
- **Two-symbol programs:**
  - ⡊⠘ reverses and negates.
  - ⠸⡊ sums.
  - ⣩⠝ keeps evens.
  - ⢾⣩ sums all but the first element.
  - ⡠⢈ maps x to (x+1)².
  - ⣌⠯ counts positives.
  - ⢾⣌ sorts ascending.
  - ⡐⠯ adds 1.
- **Why the pairs aren't compositions:** a pair does not behave like its two symbols applied one after the other, in either order. For example, ⡊ alone throws away the non-positive elements, yet ⡊⠘ keeps every element. Likewise ⡐ alone drops an element, yet ⡐⠯ keeps them all. I also tried reading the braille dots as bits or as pairs of columns, and none of those readings fit all the examples.
- **What the targets do:** I could see what most of them compute. For example, (1) is the sum of squares, (4) counts evens, (7) counts negatives, and (12) sums (x+1)² over the positive elements after the first. I just couldn't write any of them in this notation with confidence.

```json
[null,null,null,null,null,null,null,null,null,null,null,null]
```