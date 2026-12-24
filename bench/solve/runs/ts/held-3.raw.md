### vending
```typescript
function solve(input: any): any {
  const { stock, events } = input;
  let credit = 0;
  const sold: string[] = [];
  let refused = 0;
  let paid = 0;

  for (const event of events) {
    if (event[0] === "coin") {
      const v = event[1];
      if ([1, 2, 5, 10].includes(v)) {
        credit += v;
      } else {
        refused++;
      }
    } else if (event[0] === "pick") {
      const item = event[1];
      if (!stock[item] || stock[item][0] === 0 || stock[item][1] > credit) {
        refused++;
      } else {
        stock[item][0]--;
        credit -= stock[item][1];
        sold.push(item);
      }
    } else if (event[0] === "back") {
      paid += credit;
      credit = 0;
    }
  }

  return { sold, refused, paid, credit };
}
```

### library
```typescript
function solve(input: any): any {
  const records = input;
  const refused: number[] = [];
  const fines: Record<string, number> = {};
  const borrowed: Record<string, Record<string, number>> = {};
  const out: Record<string, boolean> = {};

  for (let i = 0; i < records.length; i++) {
    const [day, kind, who, title] = records[i];

    if (kind === "borrow") {
      if (out[title] || !borrowed[who]) {
        borrowed[who] = {};
      }
      if (Object.keys(borrowed[who]).length >= 2 || out[title]) {
        refused.push(i);
        continue;
      }
      let tooOld = false;
      for (const t in borrowed[who]) {
        if (day - borrowed[who][t] > 14) {
          tooOld = true;
          break;
        }
      }
      if (tooOld) {
        refused.push(i);
      } else {
        borrowed[who][title] = day;
        out[title] = true;
      }
    } else if (kind === "return") {
      if (!borrowed[who] || !borrowed[who][title]) {
        refused.push(i);
      } else {
        const daysOut = day - borrowed[who][title];
        if (daysOut > 14) {
          const fine = Math.min(daysOut - 14, 10);
          fines[who] = (fines[who] || 0) + fine;
        }
        delete borrowed[who][title];
        delete out[title];
      }
    }
  }

  const outTitles = Object.keys(out).sort();
  const finesList = Object.entries(fines)
    .map(([who, total]) => [who, total])
    .sort((a, b) => (a[0] < b[0] ? -1 : 1));

  return { refused, fines: finesList, out: outTitles };
}
```

### limiter
```typescript
function solve(input: any): any {
  const { limit, window, calls } = input;
  const let_through: boolean[] = [];
  const userRefused: Record<string, number> = {};
  const userCalls: Record<string, number[]> = {};

  for (const [second, user] of calls) {
    if (!userCalls[user]) userCalls[user] = [];

    const recentCalls = userCalls[user].filter((s) => second - window < s);

    if (recentCalls.length < limit) {
      let_through.push(true);
      userCalls[user].push(second);
    } else {
      let_through.push(false);
      userRefused[user] = (userRefused[user] || 0) + 1;
    }
  }

  let worst: string | null = null;
  let maxRefused = 0;
  for (const user in userRefused) {
    if (
      userRefused[user] > maxRefused ||
      (userRefused[user] === maxRefused && (worst === null || user < worst))
    ) {
      worst = user;
      maxRefused = userRefused[user];
    }
  }

  return { let: let_through, worst };
}
```

### robot
```typescript
function solve(input: any): any {
  const { rows, program } = input;
  let row = 0,
    col = 0;
  let facing = 0;
  const dirs = [
    [-1, 0],
    [0, 1],
    [1, 0],
    [0, -1],
  ];
  let bumps = 0;
  const seen = new Set<string>();
  seen.add(`${row},${col}`);

  let i = 0;
  while (i < program.length) {
    if (program[i] === "F") {
      const [dr, dc] = dirs[facing];
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= 0 && nr < rows.length && nc >= 0 && nc < rows[0].length && rows[nr][nc] !== "#") {
        row = nr;
        col = nc;
        seen.add(`${row},${col}`);
      } else {
        bumps++;
      }
      i++;
    } else if (program[i] === "L") {
      facing = (facing + 3) % 4;
      i++;
    } else if (program[i] === "R") {
      facing = (facing + 1) % 4;
      i++;
    } else {
      let num = "";
      while (i < program.length && program[i] >= "0" && program[i] <= "9") {
        num += program[i];
        i++;
      }
      const count = Number(num);
      if (i < program.length) {
        const cmd = program[i];
        for (let j = 0; j < count; j++) {
          if (cmd === "F") {
            const [dr, dc] = dirs[facing];
            const nr = row + dr;
            const nc = col + dc;
            if (
              nr >= 0 &&
              nr < rows.length &&
              nc >= 0 &&
              nc < rows[0].length &&
              rows[nr][nc] !== "#"
            ) {
              row = nr;
              col = nc;
              seen.add(`${row},${col}`);
            } else {
              bumps++;
            }
          } else if (cmd === "L") {
            facing = (facing + 3) % 4;
          } else if (cmd === "R") {
            facing = (facing + 1) % 4;
          }
        }
        i++;
      }
    }
  }

  const facingStr = ["up", "right", "down", "left"][facing];
  return { at: [row, col], facing: facingStr, bumps, seen: seen.size };
}
```

### rooms
```typescript
function solve(input: any): any {
  const bookings = input;
  const plan: Array<[string, number, number]> = [];
  const rejected: string[] = [];
  const thrown: string[] = [];

  for (const [name, start, end, rank] of bookings) {
    if (end <= start) {
      rejected.push(name);
      continue;
    }

    const overlaps: number[] = [];
    for (let i = 0; i < plan.length; i++) {
      const [, s, e] = plan[i];
      if (start < e && end > s) {
        overlaps.push(i);
      }
    }

    if (overlaps.length === 0) {
      plan.push([name, start, end]);
    } else {
      const maxOverlapRank = Math.max(...overlaps.map((i) => bookings.find((b) => b[0] === plan[i][0])?.[3] || 0));
      if (rank > maxOverlapRank) {
        const toThrow = overlaps
          .map((i) => plan[i])
          .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
        for (const t of toThrow) {
          thrown.push(t[0]);
        }
        for (let i = overlaps.length - 1; i >= 0; i--) {
          plan.splice(overlaps[i], 1);
        }
        plan.push([name, start, end]);
        plan.sort((a, b) => a[1] - b[1]);
      } else {
        rejected.push(name);
      }
    }
  }

  return { plan, rejected, thrown };
}
```

### monthly
```typescript
function solve(input: any): any {
  const { start, times, every } = input;
  const result: Array<[number, number, number]> = [];

  const isLeap = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const daysInMonth = (year: number, month: number) => {
    const days = [31, isLeap(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return days[month - 1];
  };

  const dayOfWeek = (year: number, month: number, day: number) => {
    let d = 0;
    for (let y = 2000; y < year; y++) d += isLeap(y) ? 366 : 365;
    for (let m = 1; m < month; m++) d += daysInMonth(year, m);
    d += day - 1;
    return (d + 6) % 7;
  };

  let [year, month, day] = start;

  for (let i = 0; i < times; i++) {
    let targetDay = day;
    const maxDay = daysInMonth(year, month);
    if (targetDay > maxDay) targetDay = maxDay;

    let dow = dayOfWeek(year, month, targetDay);
    if (dow === 5 || dow === 6) {
      const nextMonday = new Date(year, month - 1, targetDay + (1 - dow + 7) % 7);
      if (nextMonday.getMonth() === month - 1) {
        targetDay = nextMonday.getDate();
      } else {
        targetDay -= (dow - 4);
        if (targetDay < 1) {
          month--;
          if (month < 1) {
            month = 12;
            year--;
          }
          targetDay += daysInMonth(year, month);
        }
      }
    }

    result.push([year, month, targetDay]);

    month += every;
    while (month > 12) {
      month -= 12;
      year++;
    }
  }

  return result;
}
```

### template
```typescript
function solve(input: any): any {
  const { text, values } = input;
  let result = "";
  let i = 0;

  while (i < text.length) {
    if (text[i] === "{") {
      if (text[i + 1] === "{") {
        result += "{";
        i += 2;
      } else {
        let j = i + 1;
        let depth = 1;
        while (j < text.length && depth > 0) {
          if (text[j] === "{") depth++;
          else if (text[j] === "}") depth--;
          j++;
        }
        if (depth > 0) return null;

        const tagContent = text.substring(i + 1, j - 1);
        const pipeIdx = tagContent.indexOf("|");
        let name, fallback;
        if (pipeIdx === -1) {
          name = tagContent;
          fallback = "?";
        } else {
          name = tagContent.substring(0, pipeIdx);
          fallback = tagContent.substring(pipeIdx + 1);
        }

        const value = values[name];
        if (value === undefined || value === "") {
          result += fallback;
        } else {
          result += value;
        }
        i = j;
      }
    } else if (text[i] === "}") {
      if (text[i + 1] === "}") {
        result += "}";
        i += 2;
      } else {
        return null;
      }
    } else {
      result += text[i];
      i++;
    }
  }

  return result;
}
```

### sheet
```typescript
function solve(input: any): any {
  const record = input;
  const computed: Record<string, any> = {};
  const computing = new Set<string>();

  function compute(name: string): any {
    if (computed[name] !== undefined) return computed[name];
    if (computing.has(name)) return "loop";
    if (!record[name]) return 0;

    computing.add(name);
    const [type, ...args] = record[name];

    if (type === "num") {
      computed[name] = args[0];
    } else if (type === "sum") {
      let sum = 0;
      for (const ref of args[0]) {
        const val = compute(ref);
        if (val === "loop") {
          computed[name] = "loop";
          computing.delete(name);
          return "loop";
        }
        sum += val;
      }
      computed[name] = sum;
    } else if (type === "max") {
      let max = -Infinity;
      for (const ref of args[0]) {
        const val = compute(ref);
        if (val === "loop") {
          computed[name] = "loop";
          computing.delete(name);
          return "loop";
        }
        max = Math.max(max, val);
      }
      computed[name] = max === -Infinity ? 0 : max;
    }

    computing.delete(name);
    return computed[name];
  }

  for (const name in record) {
    compute(name);
  }

  return computed;
}
```

### runoff
```typescript
function solve(input: any): any {
  const { names, ballots } = input;
  const standing = new Set(names);
  const out: string[] = [];
  let round = 0;

  while (standing.size > 1) {
    round++;
    const votes: Record<string, number> = {};
    for (const name of standing) votes[name] = 0;

    for (const [count, choices] of ballots) {
      for (const name of choices) {
        if (standing.has(name)) {
          votes[name] += count;
          break;
        }
      }
    }

    const totalVotes = Object.values(votes).reduce((a, b) => a + b, 0);
    const halfVotes = totalVotes / 2;

    for (const name of standing) {
      if (votes[name] > halfVotes) {
        return { winner: name, rounds: round, out };
      }
    }

    let minVotes = Infinity;
    for (const name of standing) {
      minVotes = Math.min(minVotes, votes[name]);
    }

    let toRemove = "";
    for (const name of standing) {
      if (votes[name] === minVotes) {
        toRemove = name;
      }
    }

    standing.delete(toRemove);
    out.push(toRemove);
  }

  return { winner: Array.from(standing)[0], rounds: round, out };
}
```

### cursor
```typescript
function solve(input: any): any {
  let text = "";
  let pos = 0;

  for (const key of input) {
    if (key === "left") {
      pos = Math.max(0, pos - 1);
    } else if (key === "right") {
      pos = Math.min(text.length, pos + 1);
    } else if (key === "home") {
      pos = 0;
    } else if (key === "end") {
      pos = text.length;
    } else if (key === "back") {
      if (pos > 0) {
        text = text.substring(0, pos - 1) + text.substring(pos);
        pos--;
      }
    } else if (key === "del") {
      if (pos < text.length) {
        text = text.substring(0, pos) + text.substring(pos + 1);
      }
    } else if (key === "word") {
      let end = pos;
      while (end > 0 && text[end - 1] === " ") end--;
      let start = end;
      while (start > 0 && text[start - 1] !== " ") start--;
      text = text.substring(0, start) + text.substring(end);
      pos = start;
    } else {
      text = text.substring(0, pos) + key + text.substring(pos);
      pos++;
    }
  }

  return text.substring(0, pos) + "|" + text.substring(pos);
}
```

### tennis
```typescript
function solve(input: any): any {
  let gamesA = 0,
    gamesB = 0;
  let pointsA = 0,
    pointsB = 0;
  let gameWon = false;
  let winner: string | null = null;
  let isBreak = false;

  for (const point of input) {
    if (gameWon) break;

    if (point === "A") pointsA++;
    else pointsB++;

    let minGames = Math.min(gamesA, gamesB);
    if (minGames >= 5) {
      if (gamesA === 6 && gamesB === 6) isBreak = true;
      else if (gamesA === 7 || gamesB === 7) {
        winner = gamesA > gamesB ? "A" : "B";
        gameWon = true;
        break;
      }
    }

    let gameOver = false;
    if (isBreak) {
      if ((pointsA >= 7 || pointsB >= 7) && Math.abs(pointsA - pointsB) >= 2) {
        gameOver = true;
      }
    } else {
      if ((pointsA >= 4 || pointsB >= 4) && Math.abs(pointsA - pointsB) >= 2) {
        gameOver = true;
      }
    }

    if (gameOver) {
      if (pointsA > pointsB) gamesA++;
      else gamesB++;
      pointsA = 0;
      pointsB = 0;

      if ((gamesA >= 6 || gamesB >= 6) && Math.abs(gamesA - gamesB) >= 2) {
        winner = gamesA > gamesB ? "A" : "B";
        gameWon = true;
      } else if (gamesA === 6 && gamesB === 6) {
        isBreak = true;
      }
    }
  }

  let pointsStr = "";
  if (gameWon) {
    pointsStr = "";
  } else if (isBreak) {
    pointsStr = `${pointsA}-${pointsB}`;
  } else {
    const pointMap = ["0", "15", "30", "40"];
    if (pointsA < 3 && pointsB < 3) {
      pointsStr = `${pointMap[pointsA]}-${pointMap[pointsB]}`;
    } else if (pointsA === pointsB) {
      pointsStr = "deuce";
    } else if (pointsA > pointsB) {
      pointsStr = "ad A";
    } else {
      pointsStr = "ad B";
    }
  }

  return { games: [gamesA, gamesB], points: pointsStr, winner };
}
```

### dice
```typescript
function solve(input: any): any {
  const scores: number[] = [];
  let total = 0;

  for (const throw_ of input) {
    const counts: Record<number, number> = {};
    for (const die of throw_) {
      counts[die] = (counts[die] || 0) + 1;
    }

    let score = 0;
    const hasAll = Object.keys(counts).length === 6;

    if (hasAll) {
      score = 1500;
    } else {
      for (const num in counts) {
        const count = counts[num];
        if (count >= 3) {
          const base = num === "1" ? 1000 : Number(num) * 100;
          score += base * Math.pow(2, count - 3);
        } else {
          if (num === "1") score += count * 100;
          if (num === "5") score += count * 50;
        }
      }
    }

    scores.push(score);
    if (score === 0) {
      total = Math.floor(total / 2);
    } else {
      total += score;
    }

    if (total >= 2000) break;
  }

  return { scores, total };
}
```

### lift
```typescript
function solve(input: any): any {
  const { at, stops } = input;
  const order: number[] = [];
  const times: number[] = new Array(stops.length);
  let pos = at;
  let time = 0;
  const served = new Set<number>();
  let empty = 0;

  while (served.size < stops.length) {
    let nearest = -1;
    let minDist = Infinity;

    for (let i = 0; i < stops.length; i++) {
      if (served.has(i)) continue;
      const dist = Math.abs(stops[i][0] - pos);
      if (
        dist < minDist ||
        (dist === minDist && (nearest === -1 || stops[i][0] < stops[nearest][0])) ||
        (dist === minDist && stops[i][0] === stops[nearest][0] && i < nearest)
      ) {
        nearest = i;
        minDist = dist;
      }
    }

    if (nearest === -1) break;

    const moveTime = Math.abs(stops[nearest][0] - pos);
    if (served.size > 0) {
      empty += moveTime;
    } else {
      empty += moveTime;
    }
    time += moveTime + 2;
    pos = stops[nearest][0];

    const toFloor = stops[nearest][1];
    time += Math.abs(toFloor - pos) + 2;
    pos = toFloor;

    times[nearest] = time;
    order.push(nearest);
    served.add(nearest);
  }

  return { order, times, empty };
}
```

### versions
```typescript
function solve(input: any): any {
  const { have, min } = input;

  function parseVersion(v: string) {
    let tag = "";
    let nums = v;
    const hyphenIdx = v.indexOf("-");
    if (hyphenIdx !== -1) {
      nums = v.substring(0, hyphenIdx);
      tag = v.substring(hyphenIdx + 1);
    }
    const parts = nums.split(".").map(Number);
    while (parts.length < 4) parts.push(0);
    return { parts, tag };
  }

  function compareVersions(a: string, b: string): number {
    const av = parseVersion(a);
    const bv = parseVersion(b);
    for (let i = 0; i < 4; i++) {
      if (av.parts[i] !== bv.parts[i]) {
        return av.parts[i] - bv.parts[i];
      }
    }
    if (av.tag === "" && bv.tag !== "") return 1;
    if (av.tag !== "" && bv.tag === "") return -1;
    return av.tag.localeCompare(bv.tag);
  }

  const sorted = [...have].sort(compareVersions);

  const minV = parseVersion(min);
  let best: string | null = null;
  for (const v of sorted) {
    const vv = parseVersion(v);
    if (vv.tag === "") {
      let cmp = 0;
      for (let i = 0; i < 4; i++) {
        if (vv.parts[i] !== minV.parts[i]) {
          cmp = vv.parts[i] - minV.parts[i];
          break;
        }
      }
      if (cmp >= 0) {
        best = v;
        break;
      }
    }
  }

  return { sorted, best };
}
```

### stack
```typescript
function solve(input: any): any {
  const { width, boxes } = input;
  const heights = new Array(width).fill(0);
  let skipped = 0;
  let bad = 0;
  const stack: Array<{ col: number; wide: number; high: number }> = [];

  for (const [col, wide, high] of boxes) {
    if (col + wide > width) {
      skipped++;
      continue;
    }

    const baseHeight = Math.max(...heights.slice(col, col + wide));
    const level = new Set(heights.slice(col, col + wide).map((h) => h));

    if (level.size === 1) {
      for (let i = col; i < col + wide; i++) {
        heights[i] += high;
      }
      stack.push({ col, wide, high });
    } else {
      bad++;
      if (stack.length > 0) {
        const last = stack.pop();
        for (let i = last!.col; i < last!.col + last!.wide; i++) {
          heights[i] -= last!.high;
        }
      }
    }
  }

  return { heights, skipped, bad };
}
```

### tax
```typescript
function solve(input: any): any {
  const { bands, incomes } = input;
  const taxes: number[] = [];
  let loss = 0;

  for (const income of incomes) {
    if (income < 0) {
      loss += -income;
      taxes.push(0);
    } else {
      let taxable = income;
      if (loss > 0) {
        const used = Math.min(loss, taxable);
        taxable -= used;
        loss -= used;
      }

      let tax = 0;
      let prev = 0;
      for (const [upTo, percent] of bands) {
        const limit = upTo === null ? taxable : upTo;
        const amount = Math.min(taxable, limit) - prev;
        if (amount > 0) {
          tax += Math.floor(amount * (percent / 100));
        }
        prev = limit;
        if (upTo !== null && taxable <= upTo) break;
      }

      taxes.push(tax);
    }
  }

  return { taxes, loss };
}
```

### regions
```typescript
function solve(input: any): any {
  const grid = input;
  const visited = new Set<string>();
  const regions: Array<[string, number, Set<string>]> = [];

  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      const cell = grid[r][c];
      if (cell === "." || visited.has(`${r},${c}`)) continue;

      const size = new Set<string>();
      const touches = new Set<string>();
      const queue = [[r, c]];
      visited.add(`${r},${c}`);
      size.add(`${r},${c}`);

      while (queue.length > 0) {
        const [cr, cc] = queue.shift();
        const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
        for (const [dr, dc] of dirs) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr >= 0 && nr < grid.length && nc >= 0 && nc < grid[0].length) {
            const neighbor = grid[nr][nc];
            if (neighbor === cell && !visited.has(`${nr},${nc}`)) {
              visited.add(`${nr},${nc}`);
              size.add(`${nr},${nc}`);
              queue.push([nr, nc]);
            } else if (neighbor !== "." && neighbor !== cell) {
              touches.add(neighbor);
            }
          }
        }
      }

      if (size.size >= 2) {
        regions.push([cell, size.size, touches]);
      }
    }
  }

  regions.sort((a, b) => {
    if (a[1] !== b[1]) return b[1] - a[1];
    if (a[0] !== b[0]) return a[0].localeCompare(b[0]);
    const aMin = Array.from(a[2]).sort().join(",");
    const bMin = Array.from(b[2]).sort().join(",");
    return aMin.localeCompare(bMin);
  });

  return regions.map(([letter, size, touches]) => [letter, size, touches.size]);
}
```

### words
```typescript
function solve(input: any): any {
  if (input === 0) return "zero";

  const ones = [
    "",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
  ];
  const teens = [
    "ten",
    "eleven",
    "twelve",
    "thirteen",
    "fourteen",
    "fifteen",
    "sixteen",
    "seventeen",
    "eighteen",
    "nineteen",
  ];
  const tens = [
    "",
    "",
    "twenty",
    "thirty",
    "forty",
    "fifty",
    "sixty",
    "seventy",
    "eighty",
    "ninety",
  ];

  let negative = input < 0;
  let n = Math.abs(input);

  let result = "";
  if (n >= 1000) {
    result += ones[Math.floor(n / 1000)] + " thousand";
    n %= 1000;
    if (n > 0) result += ", ";
  }

  if (n >= 100) {
    result += ones[Math.floor(n / 100)] + " hundred";
    n %= 100;
    if (n > 0) result += " and ";
  }

  if (n >= 20) {
    result += tens[Math.floor(n / 10)];
    n %= 10;
    if (n > 0) result += "-" + ones[n];
  } else if (n >= 10) {
    result += teens[n - 10];
  } else if (n > 0) {
    result += ones[n];
  }

  if (negative) result = "minus " + result;
  return result;
}
```

### install
```typescript
function solve(input: any): any {
  const { needs, ask } = input;
  const installed = new Set<string>();
  const failed: string[] = [];

  function canInstall(pkg: string, visiting: Set<string>): boolean {
    if (!needs[pkg]) return false;
    if (visiting.has(pkg)) return false;
    for (const dep of needs[pkg]) {
      if (!needs[dep]) return false;
      visiting.add(pkg);
      if (!canInstall(dep, visiting)) return false;
      visiting.delete(pkg);
    }
    return true;
  }

  function install(pkg: string, visiting: Set<string>): boolean {
    if (installed.has(pkg)) return true;
    if (visiting.has(pkg)) return false;
    if (!needs[pkg]) return false;

    visiting.add(pkg);
    for (const dep of needs[pkg]) {
      if (!install(dep, visiting)) {
        visiting.delete(pkg);
        return false;
      }
    }
    visiting.delete(pkg);

    installed.add(pkg);
    return true;
  }

  for (const pkg of ask) {
    if (!install(pkg, new Set())) {
      failed.push(pkg);
    }
  }

  return { installed: Array.from(installed), failed };
}
```

### poker
```typescript
function solve(input: any): any {
  const kinds: string[] = [];
  let best: number | null = null;
  let bestRank = -1;

  for (let i = 0; i < input.length; i++) {
    const hand = input[i];
    const ranks = "23456789TJQKA";
    const suits = new Set(hand.map((c: string) => c[1]));
    const rankCounts: Record<string, number> = {};

    for (const card of hand) {
      const rank = card[0];
      rankCounts[rank] = (rankCounts[rank] || 0) + 1;
    }

    const counts = Object.values(rankCounts).sort((a, b) => b - a);
    const isStraight = (() => {
      const rankNums = hand
        .map((c: string) => ranks.indexOf(c[0]))
        .sort((a, b) => a - b);
      if (rankNums[4] - rankNums[0] === 4 && new Set(rankNums).size === 5)
        return true;
      if (
        rankNums[0] === 0 &&
        rankNums[1] === 1 &&
        rankNums[2] === 2 &&
        rankNums[3] === 3 &&
        rankNums[4] === 12
      )
        return true;
      return false;
    })();
    const isFlush = suits.size === 1;

    let kind = "high";
    let rank = 0;

    if (isStraight && isFlush) {
      kind = "straight flush";
      rank = 8;
    } else if (counts[0] === 4) {
      kind = "four";
      rank = 7;
    } else if (counts[0] === 3 && counts[1] === 2) {
      kind = "full house";
      rank = 6;
    } else if (isFlush) {
      kind = "flush";
      rank = 5;
    } else if (isStraight) {
      kind = "straight";
      rank = 4;
    } else if (counts[0] === 3) {
      kind = "three";
      rank = 3;
    } else if (counts[0] === 2 && counts[1] === 2) {
      kind = "two pair";
      rank = 2;
    } else if (counts[0] === 2) {
      kind = "pair";
      rank = 1;
    }

    kinds.push(kind);

    if (best === null || rank > bestRank) {
      best = i;
      bestRank = rank;
    }
  }

  return { kinds, best };
}
```

### csv
```typescript
function solve(input: any): any {
  const lines: string[][] = [];
  let i = 0;
  let expectedFields = -1;

  while (i < input.length) {
    const lineEnd = input.indexOf("\n", i);
    const line = lineEnd === -1 ? input.substring(i) : input.substring(i, lineEnd);
    i = lineEnd === -1 ? input.length : lineEnd + 1;

    if (line === "") continue;

    const fields: string[] = [];
    let j = 0;

    while (j < line.length) {
      if (line[j] === '"') {
        let field = "";
        j++;
        while (j < line.length) {
          if (line[j] === '"') {
            if (j + 1 < line.length && line[j + 1] === '"') {
              field += '"';
              j += 2;
            } else {
              j++;
              if (j < line.length && line[j] !== "," && line[j] !== "\n") return null;
              break;
            }
          } else {
            field += line[j];
            j++;
          }
        }
        fields.push(field);
      } else {
        let field = "";
        while (j < line.length && line[j] !== ",") {
          field += line[j];
          j++;
        }
        fields.push(field);
      }
      if (j < line.length && line[j] === ",") j++;
    }

    if (expectedFields === -1) expectedFields = fields.length;
    if (fields.length !== expectedFields) return null;

    lines.push(fields);
  }

  return lines;
}
```

### packer
```typescript
function solve(input: any): any {
  let packed = "";
  let i = 0;

  while (i < input.length) {
    let best = { piece: input[i], length: 1, count: 1, saved: -1 };

    for (let pieceLen = 1; pieceLen <= 3 && i + pieceLen <= input.length; pieceLen++) {
      const piece = input.substring(i, i + pieceLen);
      let count = 1;
      let pos = i + pieceLen;
      while (pos + pieceLen <= input.length && input.substring(pos, pos + pieceLen) === piece) {
        count++;
        pos += pieceLen;
      }

      const totalLen = count * pieceLen;
      if (totalLen >= 4) {
        const packedLen =
          pieceLen + (count.toString().length > 1 ? count.toString().length : 1) + 2;
        const saved = totalLen - packedLen;
        if (saved > best.saved || (saved === best.saved && pieceLen < best.length)) {
          best = { piece, length: pieceLen, count, saved };
        }
      }
    }

    if (best.saved >= 0) {
      packed += `(${best.piece}${best.count})`;
      i += best.piece.length * best.count;
    } else {
      packed += input[i];
      i++;
    }
  }

  return { packed, saved: input.length - packed.length };
}
```

### recipe
```typescript
function solve(input: any): any {
  const { store, rules, want } = input;
  const runs: Record<string, number> = {};
  const missing: Record<string, number> = {};

  function need(thing: string, count: number) {
    if (!store[thing]) store[thing] = 0;
    const have = store[thing];
    if (have >= count) {
      store[thing] -= count;
      return;
    }

    const need_more = count - have;
    store[thing] = 0;

    if (!rules[thing]) {
      missing[thing] = (missing[thing] || 0) + need_more;
      return;
    }

    const rule = rules[thing];
    const times = Math.ceil(need_more / rule.makes);
    runs[thing] = (runs[thing] || 0) + times;

    const deps = Object.entries(rule.from)
      .map(([t]) => t)
      .sort();
    for (const dep of deps) {
      need(dep, rule.from[dep] * times);
    }

    store[thing] += times * rule.makes - need_more;
  }

  need(want[0], want[1]);

  return { runs, missing };
}
```

### shifts
```typescript
function solve(input: any): any {
  const pay: number[] = [];
  let totalMinutes = 0;

  for (const [start, end] of input) {
    const [sh, sm] = start.split(":").map(Number);
    const [eh, em] = end.split(":").map(Number);

    let startMin = sh * 60 + sm;
    let endMin = eh * 60 + em;

    if (endMin <= startMin) endMin += 24 * 60;

    let duration = endMin - startMin;
    let unpaidBreak = 0;

    if (duration > 6 * 60) {
      unpaidBreak = 30;
    }

    let paidMinutes = duration - unpaidBreak;
    let shiftPay = 0;

    for (let m = 0; m < paidMinutes; m++) {
      let time = (startMin + unpaidBreak + m) % (24 * 60);
      let isNight = time >= 22 * 60 || time < 6 * 60;
      let rate = isNight ? 2 : 1;
      shiftPay += rate;

      if (m >= 8 * 60) {
        shiftPay += 1;
      }
    }

    pay.push(shiftPay);
    totalMinutes += paidMinutes;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return { pay, total: `${hours}:${minutes.toString().padStart(2, "0")}` };
}
```