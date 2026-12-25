### vending
```typescript
function solve(input: any): any {
  const { stock, events } = input;
  const sold: string[] = [];
  let refused = 0;
  let credit = 0;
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
  const out: Set<string> = new Set();

  for (let i = 0; i < records.length; i++) {
    const [day, kind, who, title] = records[i];

    if (kind === "borrow") {
      if (!borrowed[who]) borrowed[who] = {};
      const bookCount = Object.keys(borrowed[who]).length;
      let canBorrow = true;

      if (out.has(title)) canBorrow = false;
      if (bookCount >= 2) canBorrow = false;

      for (const t in borrowed[who]) {
        if (day - borrowed[who][t] > 14) {
          canBorrow = false;
          break;
        }
      }

      if (canBorrow) {
        borrowed[who][title] = day;
        out.add(title);
      } else {
        refused.push(i);
      }
    } else {
      if (!borrowed[who] || !borrowed[who][title]) {
        refused.push(i);
      } else {
        const borrowed_day = borrowed[who][title];
        const overdue = day - borrowed_day - 14;
        if (overdue > 0) {
          const fine = Math.min(overdue, 10);
          fines[who] = (fines[who] || 0) + fine;
        }
        delete borrowed[who][title];
        out.delete(title);
      }
    }
  }

  const finesList = Object.entries(fines)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([who, total]) => [who, total]);

  return {
    refused,
    fines: finesList,
    out: Array.from(out).sort(),
  };
}
```

### limiter
```typescript
function solve(input: any): any {
  const { limit, window, calls } = input;
  const let_through: boolean[] = [];
  const userCalls: Record<string, number[]> = {};
  const refused: Record<string, number> = {};

  for (const [second, user] of calls) {
    if (!userCalls[user]) userCalls[user] = [];

    const recentCalls = userCalls[user].filter((t) => second - window < t);

    if (recentCalls.length < limit) {
      userCalls[user].push(second);
      let_through.push(true);
    } else {
      refused[user] = (refused[user] || 0) + 1;
      let_through.push(false);
    }
  }

  let worst: string | null = null;
  let maxRefused = 0;
  for (const user in refused) {
    if (refused[user] > maxRefused || (refused[user] === maxRefused && (!worst || user < worst))) {
      worst = user;
      maxRefused = refused[user];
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
  const directions = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  let bumps = 0;
  const seen = new Set<string>();
  seen.add(`${row},${col}`);

  let i = 0;
  while (i < program.length) {
    if (program[i] === "F") {
      const [dr, dc] = directions[facing];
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
      const count = parseInt(num);
      if (i < program.length) {
        const cmd = program[i];
        for (let j = 0; j < count; j++) {
          if (cmd === "F") {
            const [dr, dc] = directions[facing];
            const nr = row + dr;
            const nc = col + dc;
            if (nr >= 0 && nr < rows.length && nc >= 0 && nc < rows[0].length && rows[nr][nc] !== "#") {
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

    const overlapping: number[] = [];
    for (let i = 0; i < plan.length; i++) {
      const [, s, e] = plan[i];
      if (!(end <= s || start >= e)) {
        overlapping.push(i);
      }
    }

    if (overlapping.length === 0) {
      plan.push([name, start, end]);
    } else {
      const maxRank = Math.max(...overlapping.map((i) => {
        const booking = bookings.find((b) => b[0] === plan[i][0]);
        return booking[3];
      }));

      if (rank > maxRank) {
        const toRemove = overlapping
          .map((i) => plan[i])
          .sort((a, b) => a[1] - b[1] || bookings.findIndex((bo) => bo[0] === a[0]) - bookings.findIndex((bo) => bo[0] === b[0]));

        for (const removed of toRemove) {
          thrown.push(removed[0]);
        }

        for (let i = overlapping.length - 1; i >= 0; i--) {
          plan.splice(overlapping[i], 1);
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

  const daysInMonth = (year: number, month: number) => {
    if (month === 2) {
      return year % 400 === 0 || (year % 4 === 0 && year % 100 !== 0) ? 29 : 28;
    }
    return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  };

  const dayOfWeek = (year: number, month: number, day: number) => {
    let d = day;
    let m = month;
    let y = year;
    if (m < 3) {
      m += 12;
      y--;
    }
    return (d + ((13 * (m + 1)) / 5) + y + y / 4 - y / 100 + y / 400 + 5) % 7;
  };

  let year = start[0],
    month = start[1],
    day = start[2];

  for (let i = 0; i < times; i++) {
    let actualDay = day;
    if (actualDay > daysInMonth(year, month)) {
      actualDay = daysInMonth(year, month);
    }

    let dow = dayOfWeek(year, month, actualDay);
    if (dow === 6 || dow === 0) {
      if (dow === 6) {
        actualDay += 2;
      } else {
        actualDay += 1;
      }

      if (actualDay > daysInMonth(year, month)) {
        actualDay -= 3;
        if (actualDay < 1) actualDay = 1;
      }
    }

    result.push([year, month, actualDay]);

    if (i < times - 1) {
      month += every;
      while (month > 12) {
        month -= 12;
        year++;
      }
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
        continue;
      }

      let j = i + 1;
      let depth = 1;
      while (j < text.length && depth > 0) {
        if (text[j] === "{") depth++;
        else if (text[j] === "}") depth--;
        j++;
      }

      if (depth !== 0) return null;

      const tag = text.slice(i + 1, j - 1);
      const pipeIdx = tag.indexOf("|");
      let name: string, fallback: string;

      if (pipeIdx === -1) {
        name = tag;
        fallback = "?";
      } else {
        name = tag.slice(0, pipeIdx);
        fallback = tag.slice(pipeIdx + 1);
      }

      const value = values[name];
      result += value === undefined || value === "" ? fallback : value;
      i = j;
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
  const values: Record<string, any> = {};
  const computing = new Set<string>();

  function compute(name: string): any {
    if (name in values) return values[name];
    if (computing.has(name)) return "loop";

    if (!(name in record)) {
      values[name] = 0;
      return 0;
    }

    computing.add(name);
    const [type, data] = record[name];

    if (type === "num") {
      values[name] = data;
      computing.delete(name);
      return data;
    } else if (type === "sum") {
      let sum = 0;
      for (const ref of data) {
        const val = compute(ref);
        if (val === "loop") {
          values[name] = "loop";
          computing.delete(name);
          return "loop";
        }
        sum += val;
      }
      values[name] = sum;
      computing.delete(name);
      return sum;
    } else if (type === "max") {
      let max = -Infinity;
      for (const ref of data) {
        const val = compute(ref);
        if (val === "loop") {
          values[name] = "loop";
          computing.delete(name);
          return "loop";
        }
        max = Math.max(max, val);
      }
      values[name] = max;
      computing.delete(name);
      return max;
    }
  }

  for (const name in record) {
    compute(name);
  }

  return values;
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

    for (const name of standing) {
      votes[name] = 0;
    }

    for (const [count, choices] of ballots) {
      for (const choice of choices) {
        if (standing.has(choice)) {
          votes[choice] += count;
          break;
        }
      }
    }

    const totalVotes = Object.values(votes).reduce((a, b) => a + b, 0);
    const halfVotes = totalVotes / 2;
    let winner: string | null = null;

    for (const name of standing) {
      if (votes[name] > halfVotes) {
        winner = name;
        break;
      }
    }

    if (winner) {
      return { winner, rounds: round, out };
    }

    const minVotes = Math.min(...Array.from(standing).map((n) => votes[n]));
    const toRemove: string[] = Array.from(standing)
      .filter((n) => votes[n] === minVotes)
      .sort()
      .reverse();

    const removed = toRemove[0];
    standing.delete(removed);
    out.push(removed);
  }

  return { winner: Array.from(standing)[0], rounds: round, out };
}
```

### cursor
```typescript
function solve(input: any): any {
  const keys = input;
  let text = "";
  let cursor = 0;

  for (const key of keys) {
    if (key === "left" && cursor > 0) cursor--;
    else if (key === "right" && cursor < text.length) cursor++;
    else if (key === "home") cursor = 0;
    else if (key === "end") cursor = text.length;
    else if (key === "back" && cursor > 0) {
      text = text.slice(0, cursor - 1) + text.slice(cursor);
      cursor--;
    } else if (key === "del" && cursor < text.length) {
      text = text.slice(0, cursor) + text.slice(cursor + 1);
    } else if (key === "word") {
      let end = cursor;
      while (end > 0 && text[end - 1] === " ") end--;
      let start = end;
      while (start > 0 && text[start - 1] !== " ") start--;
      text = text.slice(0, start) + text.slice(cursor);
      cursor = start;
    } else if (key.length === 1) {
      text = text.slice(0, cursor) + key + text.slice(cursor);
      cursor++;
    }
  }

  return text.slice(0, cursor) + "|" + text.slice(cursor);
}
```

### tennis
```typescript
function solve(input: any): any {
  const points = input;
  let gameA = 0,
    gameB = 0;
  let pointA = 0,
    pointB = 0;
  let winner: string | null = null;
  let i = 0;
  let isTiebreak = false;

  while (i < points.length && !winner) {
    const point = points[i] === "A" ? 1 : 0;
    if (point) pointA++;
    else pointB++;

    if (isTiebreak) {
      if ((pointA >= 7 || pointB >= 7) && Math.abs(pointA - pointB) >= 2) {
        if (pointA > pointB) gameA++;
        else gameB++;
        winner = pointA > pointB ? "A" : "B";
        pointA = 0;
        pointB = 0;
      }
    } else {
      if ((pointA >= 4 || pointB >= 4) && Math.abs(pointA - pointB) >= 2) {
        if (pointA > pointB) gameA++;
        else gameB++;

        if ((gameA >= 6 || gameB >= 6) && Math.abs(gameA - gameB) >= 2) {
          winner = gameA > gameB ? "A" : "B";
        } else if (gameA === 6 && gameB === 6) {
          isTiebreak = true;
        }

        pointA = 0;
        pointB = 0;
      }
    }

    i++;
  }

  let pointStr = "";
  if (winner) {
    pointStr = "";
  } else if (isTiebreak) {
    pointStr = `${pointA}-${pointB}`;
  } else {
    const scoreMap = ["0", "15", "30", "40"];
    if (pointA < 3 || pointB < 3) {
      pointStr = `${scoreMap[pointA]}-${scoreMap[pointB]}`;
    } else if (pointA === pointB) {
      pointStr = "deuce";
    } else if (pointA > pointB) {
      pointStr = "ad A";
    } else {
      pointStr = "ad B";
    }
  }

  return { games: [gameA, gameB], points: pointStr, winner };
}
```

### dice
```typescript
function solve(input: any): any {
  const throws = input;
  const scores: number[] = [];
  let total = 0;

  for (const throwDice of throws) {
    const counts: Record<number, number> = {};
    for (const die of throwDice) {
      counts[die] = (counts[die] || 0) + 1;
    }

    let score = 0;
    const hasAll = Object.keys(counts).length === 6 && Object.values(counts).every((c) => c === 1);

    if (hasAll) {
      score = 1500;
    } else {
      for (const [num, count] of Object.entries(counts)) {
        const n = parseInt(num);
        if (count >= 3) {
          const base = n === 1 ? 1000 : n * 100;
          score += base * Math.pow(2, count - 3);
        } else {
          if (n === 1) score += count * 100;
          if (n === 5) score += count * 50;
        }
      }
    }

    scores.push(score);
    if (score === 0) {
      total = Math.floor(total / 2);
    } else {
      total += score;
      if (total >= 2000) break;
    }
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
  let time = 0;
  let position = at;
  const served = new Set<number>();
  let empty = 0;

  while (served.size < stops.length) {
    let best = -1;
    let bestDist = Infinity;

    for (let i = 0; i < stops.length; i++) {
      if (served.has(i)) continue;
      const dist = Math.abs(stops[i][0] - position);
      if (
        dist < bestDist ||
        (dist === bestDist && (best === -1 || stops[i][0] < stops[best][0])) ||
        (dist === bestDist && stops[i][0] === stops[best][0] && i < best)
      ) {
        best = i;
        bestDist = dist;
      }
    }

    if (best === -1) break;

    const [from, to] = stops[best];
    if (position === from) {
      time += 2;
      position = to;
      time += Math.abs(to - from);
      time += 2;
    } else {
      empty += Math.abs(from - position);
      position = from;
      time += Math.abs(from - position);
      time += 2;
      position = to;
      time += Math.abs(to - from);
      time += 2;
    }

    times[best] = time;
    order.push(best);
    served.add(best);
  }

  return { order, times, empty };
}
```

### versions
```typescript
function solve(input: any): any {
  const { have, min } = input;

  const parseVersion = (v: string) => {
    const dash = v.indexOf("-");
    const tag = dash === -1 ? "" : v.slice(dash + 1);
    const nums = (dash === -1 ? v : v.slice(0, dash)).split(".").map(Number);
    return { nums, tag };
  };

  const compareVersions = (a: string, b: string) => {
    const pA = parseVersion(a);
    const pB = parseVersion(b);

    const maxLen = Math.max(pA.nums.length, pB.nums.length);
    for (let i = 0; i < maxLen; i++) {
      const nA = pA.nums[i] || 0;
      const nB = pB.nums[i] || 0;
      if (nA !== nB) return nA - nB;
    }

    if (pA.tag && !pB.tag) return -1;
    if (!pA.tag && pB.tag) return 1;
    return pA.tag.localeCompare(pB.tag);
  };

  const sorted = [...have].sort((a, b) => compareVersions(a, b));

  let best: string | null = null;
  for (const v of sorted) {
    if (compareVersions(v, min) >= 0 && !parseVersion(v).tag) {
      best = v;
      break;
    }
  }

  return { sorted, best };
}
```

### stack
```typescript
function solve(input: any): any {
  const { width, boxes } = input;
  const heights: number[] = new Array(width).fill(0);
  let skipped = 0;
  let bad = 0;
  const stack: Array<{ col: number; wide: number; high: number }> = [];

  for (const [column, wide, high] of boxes) {
    if (column + wide > width) {
      skipped++;
      continue;
    }

    const baseHeight = Math.max(...heights.slice(column, column + wide));
    const allSame = heights.slice(column, column + wide).every((h) => h === baseHeight);

    if (allSame) {
      for (let i = column; i < column + wide; i++) {
        heights[i] = baseHeight + high;
      }
      stack.push({ col: column, wide, high });
    } else {
      bad++;
      if (stack.length > 0) {
        const removed = stack.pop();
        for (let i = removed!.col; i < removed!.col + removed!.wide; i++) {
          heights[i] -= removed!.high;
        }
        bad++;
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
      let taxableIncome = income - loss;
      loss = 0;

      if (taxableIncome < 0) {
        loss = -taxableIncome;
        taxableIncome = 0;
      }

      let tax = 0;
      let remaining = taxableIncome;
      let prevUp = 0;

      for (let i = 0; i < bands.length; i++) {
        const [upTo, percent] = bands[i];
        const limit = upTo === null ? Infinity : upTo;
        const amount = Math.min(remaining, limit - prevUp);

        tax += Math.floor((amount * percent) / 100);
        remaining -= amount;

        if (remaining <= 0) break;
        prevUp = limit;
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
  const regions: Array<{ letter: string; size: number; touches: Set<string>; firstRow: number; firstCol: number }> = [];

  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      const cell = grid[r][c];
      if (cell === "." || visited.has(`${r},${c}`)) continue;

      const size = 0;
      const queue: Array<[number, number]> = [[r, c]];
      visited.add(`${r},${c}`);
      const touches = new Set<string>();
      let regionSize = 0;
      let minR = r,
        minC = c;

      while (queue.length > 0) {
        const [cr, cc] = queue.shift()!;
        regionSize++;
        if (cr < minR || (cr === minR && cc < minC)) {
          minR = cr;
          minC = cc;
        }

        for (const [dr, dc] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ]) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr >= 0 && nr < grid.length && nc >= 0 && nc < grid[0].length) {
            const neighbor = grid[nr][nc];
            if (neighbor === cell && !visited.has(`${nr},${nc}`)) {
              visited.add(`${nr},${nc}`);
              queue.push([nr, nc]);
            } else if (neighbor !== "." && neighbor !== cell) {
              touches.add(neighbor);
            }
          }
        }
      }

      if (regionSize >= 2) {
        regions.push({ letter: cell, size: regionSize, touches, firstRow: minR, firstCol: minC });
      }
    }
  }

  regions.sort((a, b) => {
    if (a.size !== b.size) return b.size - a.size;
    if (a.letter !== b.letter) return a.letter.localeCompare(b.letter);
    if (a.firstRow !== b.firstRow) return a.firstRow - b.firstRow;
    return a.firstCol - b.firstCol;
  });

  return regions.map((r) => [r.letter, r.size, r.touches.size]);
}
```

### words
```typescript
function solve(input: any): any {
  const num = input;
  if (num === 0) return "zero";

  const ones = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  const teens = ["ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  const tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

  const convert = (n: number): string => {
    if (n === 0) return "";
    if (n < 10) return ones[n];
    if (n < 20) return teens[n - 10];
    if (n < 100) {
      const t = Math.floor(n / 10);
      const o = n % 10;
      return tens[t] + (o ? "-" + ones[o] : "");
    }
    if (n < 1000) {
      const h = Math.floor(n / 100);
      const r = n % 100;
      return ones[h] + " hundred" + (r ? " and " + convert(r) : "");
    }
    if (n < 10000) {
      const th = Math.floor(n / 1000);
      const r = n % 1000;
      return ones[th] + " thousand" + (r >= 100 ? ", " + convert(r) : r ? " and " + convert(r) : "");
    }
  };

  let result = num < 0 ? "minus " : "";
  result += convert(Math.abs(num));
  return result;
}
```

### install
```typescript
function solve(input: any): any {
  const { needs, ask } = input;
  const installed = new Set<string>();
  const failed: string[] = [];

  const install = (pkg: string, visiting: Set<string>): boolean => {
    if (installed.has(pkg)) return true;
    if (visiting.has(pkg)) return false;
    if (!(pkg in needs)) return false;

    visiting.add(pkg);

    for (const dep of needs[pkg]) {
      if (!install(dep, visiting)) return false;
    }

    visiting.delete(pkg);
    installed.add(pkg);
    return true;
  };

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
  const hands = input;
  const kinds: string[] = [];

  const rankValue = (r: string) => {
    const map: Record<string, number> = { "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, T: 10, J: 11, Q: 12, K: 13, A: 14 };
    return map[r];
  };

  const classify = (hand: string[]) => {
    const ranks = hand.map((c) => c[0]);
    const suits = hand.map((c) => c[1]);
    const rankCounts: Record<number, number> = {};

    for (const r of ranks) {
      const v = rankValue(r);
      rankCounts[v] = (rankCounts[v] || 0) + 1;
    }

    const counts = Object.values(rankCounts).sort((a, b) => b - a);
    const isFlush = new Set(suits).size === 1;
    const isStraight = (() => {
      const values = ranks.map((r) => rankValue(r)).sort((a, b) => a - b);
      if (values[0] === 2 && values[4] === 14) {
        return values[1] === 3 && values[2] === 4 && values[3] === 5;
      }
      return values[4] - values[0] === 4 && new Set(values).size === 5;
    })();

    if (isFlush && isStraight) return "straight flush";
    if (counts[0] === 4) return "four";
    if (counts[0] === 3 && counts[1] === 2) return "full house";
    if (isFlush) return "flush";
    if (isStraight) return "straight";
    if (counts[0] === 3) return "three";
    if (counts[0] === 2 && counts[1] === 2) return "two pair";
    if (counts[0] === 2) return "pair";
    return "high";
  };

  const kindRanking: Record<string, number> = {
    "straight flush": 0,
    four: 1,
    "full house": 2,
    flush: 3,
    straight: 4,
    three: 5,
    "two pair": 6,
    pair: 7,
    high: 8,
  };

  for (const hand of hands) {
    kinds.push(classify(hand));
  }

  let best: number | null = null;
  if (hands.length > 0) {
    best = 0;
    for (let i = 1; i < hands.length; i++) {
      if (kindRanking[kinds[i]] < kindRanking[kinds[best]]) {
        best = i;
      }
    }
  }

  return { kinds, best };
}
```

### csv
```typescript
function solve(input: any): any {
  const lines = input.split("\n").filter((line: string) => line.length > 0);
  if (lines.length === 0) return [];

  const result: string[][] = [];
  let expectedFields = -1;

  for (const line of lines) {
    const fields: string[] = [];
    let i = 0;

    while (i < line.length) {
      if (line[i] === '"') {
        let field = "";
        i++;
        while (i < line.length) {
          if (line[i] === '"') {
            if (i + 1 < line.length && line[i + 1] === '"') {
              field += '"';
              i += 2;
            } else {
              i++;
              break;
            }
          } else {
            field += line[i];
            i++;
          }
        }

        if (i > line.length || (i < line.length && line[i] !== "," && line[i] !== "\n")) return null;
        fields.push(field);
        if (i < line.length && line[i] === ",") i++;
      } else {
        let field = "";
        while (i < line.length && line[i] !== ",") {
          field += line[i];
          i++;
        }
        fields.push(field);
        if (i < line.length && line[i] === ",") i++;
      }
    }

    if (expectedFields === -1) {
      expectedFields = fields.length;
    } else if (fields.length !== expectedFields) {
      return null;
    }

    result.push(fields);
  }

  return result;
}
```

### packer
```typescript
function solve(input: any): any {
  const text = input;
  let packed = "";
  let saved = 0;
  let i = 0;

  while (i < text.length) {
    let best = "";
    let bestLen = 0;
    let bestCoverage = 0;

    for (let len = 1; len <= 3 && i + len <= text.length; len++) {
      const piece = text.slice(i, i + len);
      let count = 0;
      let j = i;

      while (j + len <= text.length && text.slice(j, j + len) === piece) {
        count++;
        j += len;
      }

      const coverage = count * len;
      if (coverage >= 4 && (coverage > bestCoverage || (coverage === bestCoverage && len < best.length))) {
        best = piece;
        bestLen = len;
        bestCoverage = coverage;
      }
    }

    if (bestCoverage > 0) {
      let count = 0;
      while (i + bestLen <= text.length && text.slice(i, i + bestLen) === best) {
        count++;
        i += bestLen;
      }
      packed += `(${best}${count})`;
      saved += (best.length + 1) * count - (best.length.toString().length + 2 + best.length);
    } else {
      packed += text[i];
      i++;
    }
  }

  return { packed, saved };
}
```

### recipe
```typescript
function solve(input: any): any {
  const { store, rules, want } = input;
  const runs: Record<string, number> = {};
  const missing: Record<string, number> = {};

  const need = (thing: string, count: number) => {
    let available = store[thing] || 0;
    let needed = count - available;

    if (needed <= 0) {
      store[thing] = available - count;
      return;
    }

    if (!(thing in rules)) {
      missing[thing] = (missing[thing] || 0) + needed;
      return;
    }

    const rule = rules[thing];
    const timesToRun = Math.ceil(needed / rule.makes);
    runs[thing] = (runs[thing] || 0) + timesToRun;

    const requirements: Record<string, number> = {};
    for (const [req, reqCount] of Object.entries(rule.from)) {
      requirements[req] = reqCount * timesToRun;
    }

    const sortedReqs = Object.keys(requirements).sort();
    for (const req of sortedReqs) {
      need(req, requirements[req]);
    }

    store[thing] = available + timesToRun * rule.makes - count;
  };

  need(want[0], want[1]);

  return { runs, missing };
}
```

### shifts
```typescript
function solve(input: any): any {
  const shifts = input;
  const pay: number[] = [];
  let totalMinutes = 0;

  const timeToMinutes = (time: string) => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  };

  for (const [start, end] of shifts) {
    const startMin = timeToMinutes(start);
    let endMin = timeToMinutes(end);

    if (endMin <= startMin) {
      endMin += 24 * 60;
    }

    const totalDuration = endMin - startMin;
    let unpaidBreak = 0;

    if (totalDuration > 6 * 60) {
      unpaidBreak = 30;
    }

    const paidMinutes = totalDuration - unpaidBreak;
    let shiftPay = 0;

    for (let m = 0; m < paidMinutes; m++) {
      const timeOfDay = (startMin + unpaidBreak + m) % (24 * 60);
      const isNight = timeOfDay >= 22 * 60 || timeOfDay < 6 * 60;
      const hourOvertime = m >= 480 ? 1 : 0;

      shiftPay += isNight ? 2 : 1;
      shiftPay += hourOvertime;
    }

    pay.push(shiftPay);
    totalMinutes += paidMinutes;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const totalStr = `${hours}:${minutes.toString().padStart(2, "0")}`;

  return { pay, total: totalStr };
}
```