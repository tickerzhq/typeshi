Programs are Ruby 3. Each one defines `def solve(input)`, which gets the input as decoded JSON (Hash with String keys, Array, String, Integer, true, false, nil) and returns the answer in the same kinds of values. It can define other methods and require anything from the standard library. No printing.

### podium
```
def solve(input)
  total = Hash.new(0)
  input.each { |name, points| total[name] += points }
  total.select { |_, t| t > 0 }.map { |n, t| [n, t] }.sort_by { |n, t| [-t, n] }
end
```

### gate
```
def solve(input)
  open, inside, wasted, last = false, 0, 0, ""
  input.each do |x|
    if x == "coin"
      wasted += 1 if open
      open = true
    elsif x == "push"
      inside += 1 if open
      open = false
    elsif last == "kick"
      return { "in" => inside, "wasted" => wasted, "broken" => true }
    end
    last = x
  end
  { "in" => inside, "wasted" => wasted, "broken" => false }
end
```

### unpack
```
def solve(input)
  digits, out = "", ""
  input.each_char do |c|
    if c >= "0" && c <= "9"
      digits += c
      next
    end
    out += c * (digits.empty? ? 1 : digits.to_i)
    digits = ""
  end
  digits.empty? ? out : nil
end
```
