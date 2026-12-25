I couldn't work out this notation, so these 16 programs are guesses and most are probably wrong.

The same symbol seems to mean different things depending on where it sits. For example, ⠑ alone keeps the values above 5 and reverses them, but inside ⢸⠑⣯ it acts like "is odd". I couldn't find one consistent reading.

The rest rests on a guessed system:
- **⢸ f g:** apply g, then f, to each element. If the result is a test, it filters instead. From ⢸⢝⣯, I read ⢝ as "square" and ⣯ as "+1".
- **Nesting ⢸:** (4) is ((x+1)²+1)², so I wrote it as ⢸⢝⣯ applied twice. That is my most plausible answer.
- **⡷ and ⣴:** I treated these as "join two lists" and "if-then-else on each element". Several examples contradict this.

What each target list does, which I'm more confident about than the programs:
1. Square even numbers; add 1 to odd ones.
2. Positive x becomes −x; otherwise 2x+2.
3. Drop the first 3 elements.
4. ((x+1)²+1)².
5. The sorted list, then the negated list.
6. The positive elements, then the reversed list without its first element.
7. Replace each value below 1 with 1.
8. Sort, drop the 2 smallest, negate.
9. x above 5 becomes 4x; otherwise −x.
10. Even x becomes 2x+2; odd x becomes 2x+1.
11. Positive x doubled, others negated; then the sorted list.
12. With S = (−x−1 for each element) followed by the original list, the output is (1−y for each y in S) followed by S.
13. Even x becomes max(x, 6); odd x becomes −x.
14. Each element plus 3; then odd elements plus 1, even ones unchanged.
15. Positive even x doubled, positive odd x negated; non-positive x squared.
16. The even elements times 4, then the even elements reversed.

```json
["⣴⢸⠑⣯⢝⠡","⣴⣍⣍⢘⢟⡷⣯⢘⠊⠸","⢸⢟⠊⠡⣯","⢸⢸⢝⣯⢸⢝⣯","⡷⢘⢟⡷⣯⢘⠊","⡷⣍⣍⢘⢸⣯⡷⠊⡷⢘⢸⢝⣯","⢸⠡⣯","⢸⢟⡷⣯⢘⠊⢸⢟⠊⠡⢘","⣴⡑⠊⢟⡷⣯⢘⠊","⣴⢸⠑⣯⠸⢸⠡⡷⠡⠴","⡷⣴⣍⣍⢘⡷⠡⠴⢟⡷⣯⢘⠊⢘","⡷⢸⢟⡷⣯⢘⠊⠡⡷⢸⢟⡷⣯⢘⠊⣯⢘","⣴⢸⠑⣯⠡⢟⡷⣯⢘⠊","⡷⣍⣍⡷⣯⢘⡷⣴⠑⢘⠸⠡","⣴⣍⣍⢘⢟⠴⠑⢝","⡷⢸⠊⢸⠑⣯⢸⡷⠊⡷⢘⢸⢝⣯⢸⠑⣯"]
```