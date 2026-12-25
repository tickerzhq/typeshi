### vending
```typescript
function solve(input: any): any {
  const stock = input.stock;
  const events = input.events;
  let credit = 0;
  const sold = [];
  let refused = 0;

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
      credit = 0;
    }
  }

  return { sold, refused, paid: 0, credit };
}
```

### library
```typescript
function solve(input: any): any {
  const records = input;
  const borrowed = {};
  const fines = {};
  const refused = [];
  const out = {};

  for (let i = 0; i < records.length; i++) {
    const [day, kind, who, title] = records[i];
    
    if (kind === "borrow") {
      if (out[title]) {
        refused.push(i);
      } else if (!borrowed[who]) {
        borrowed[who] = [];
      } else if (borrowed[who].length >= 2) {
        refused.push(i);
      } else {
        let overdue = false;
        for (const b of borrowed[who]) {
          if (day - b.day > 14) {
            overdue = true;
            break;
          }
        }
        if (overdue) {
          refused.push(i);
        } else {
          borrowed[who].push({ title, day });
          out[title] = { who, day };
        }
        continue;
      }
      if (!refused.includes(i)) {
        borrowed[who].push({ title, day });
        out[title] = { who, day };
      }
    } else if (kind === "return") {
      if (!out[title] || out[title].who !== who) {
        refused.push(i);
      } else {
        const fine = Math.max(0, Math.min(10, day - out[title].day - 14));
        if (fine > 0) {
          fines[who] = (fines[who] || 0) + fine;
        }
        delete out[title];
        borrowed[who] = borrowed[who].filter(b => b.title !== title);
      }
    }
  }

  const finesList = Object.entries(fines).map(([who, total]) => [who, total]).sort();
  const outList = Object.keys(out).sort();

  return { refused, fines: finesList, out: outList };
}
```

### limiter
```typescript
function solve(input: any): any {
  const limit = input.limit;
  const window = input.window;
  const calls = input.calls;
  const result = [];
  const userCalls = {};
  const userRefused = {};

  for (const [second, user] of calls) {
    if (!userCalls[user]) {
      userCalls[user] = [];
      userRefused[user] = 0;
    }

    userCalls[user] = userCalls[user].filter(s => second - s < window);

    if (userCalls[user].length < limit) {
      result.push(true);
      userCalls[user].push(second);
    } else {
      result.push(false);
      userRefused[user]++;
    }
  }

  let worst = null;
  let maxRefused = 0;
  for (const [user, count] of Object.entries(userRefused)) {
    if (count > maxRefused || (count === maxRefused && (!worst || user < worst))) {
      worst = user;
      maxRefused = count;
    }
  }

  return { let: result, worst: maxRefused > 0 ? worst : null };
}
```

### robot
```typescript
function solve(input: any): any {
  const rows = input.rows;
  const program = input.program;

  let row = 0, col = 0, facing = 0;
  const dirs = [[−1, 0], [0, 1], [1, 0], [0, −1]];
  const faceNames = ["up", "right", "down", "left"];
  let bumps = 0;
  const seen = new Set();
  seen.add(`${row},${col}`);

  let i = 0;
  while (i < program.length) {
    if (program[i] === "F") {
      const [dr, dc] = dirs[facing];
      const nr = row + dr, nc = col + dc;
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
            const [dr, dc] = dirs[facing];
            const nr = row + dr, nc = col + dc;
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

  return { at: [row, col], facing: faceNames[facing], bumps, seen: seen.size };
}
```

### rooms
```typescript
function solve(input: any): any {
  const bookings = input;
  const plan = [];
  const rejected = [];
  const thrown = [];

  for (const [name, start, end, rank] of bookings) {
    if (end <= start) {
      rejected.push(name);
      continue;
    }

    const overlapping = plan.filter(b => !(b[2] <= start || b[1] >= end));

    if (overlapping.length === 0) {
      plan.push([name, start, end, rank]);
    } else if (overlapping.every(b => rank > b[3])) {
      const toThrow = overlapping.sort((a, b) => a[1] - b[1]);
      for (const b of toThrow) {
        thrown.push(b[0]);
      }
      plan.splice(0, plan.length, ...plan.filter(b => !toThrow.includes(b[0])));
      plan.push([name, start, end, rank]);
    } else {
      rejected.push(name);
    }
  }

  plan.sort((a, b) => a[1] - b[1]);
  return { plan: plan.map(b => [b[0], b[1], b[2]]), rejected, thrown };
}
```

### monthly
```typescript
function solve(input: any): any {
  const [year, month, day] = input.start;
  const times = input.times;
  const every = input.every;

  const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const daysInMonth = (m, y) => [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];

  const dayOfWeek = (y, m, d) => {
    const ref = new Date(2000, 0, 1);
    const target = new Date(y, m - 1, d);
    return Math.floor((target - ref) / (24 * 60 * 60 * 1000)) % 7;
  };

  const payments = [];
  let curYear = year, curMonth = month, curDay = day;

  for (let i = 0; i < times; i++) {
    const maxDay = daysInMonth(curMonth, curYear);
    let payDay = Math.min(curDay, maxDay);
    let dow = dayOfWeek(curYear, curMonth, payDay);

    if (dow === 5 || dow === 6) {
      if (dow === 5) {
        payDay += 3;
      } else {
        payDay -= 1;
      }
      if (payDay > daysInMonth(curMonth, curYear)) {
        payDay -= 7;
      }
      if (payDay < 1) {
        payDay += 7;
      }
    }

    payments.push([curYear, curMonth, payDay]);

    for (let j = 0; j < every; j++) {
      curMonth++;
      if (curMonth > 12) {
        curMonth = 1;
        curYear++;
      }
    }
  }

  return payments;
}
```

### template
```typescript
function solve(input: any): any {
  const text = input.text;
  const values = input.values;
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
        const tag = text.slice(i + 1, j - 1);
        const pipeLoc = tag.indexOf("|");
        const name = pipeLoc === -1 ? tag : tag.slice(0, pipeLoc);
        const other = pipeLoc === -1 ? undefined : tag.slice(pipeLoc + 1);
        const value = values[name];
        if (value === undefined || value === "") {
          result += other === undefined ? "?" : other;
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
  const values = {};
  const computing = new Set();

  const compute = (name) => {
    if (name in values) return values[name];
    if (computing.has(name)) return "loop";
    if (!(name in record)) return 0;

    computing.add(name);
    const cell = record[name];
    let result;

    if (cell[0] === "num") {
      result = cell[1];
    } else if (cell[0] === "sum") {
      result = 0;
      for (const ref of cell[1]) {
        const val = compute(ref);
        if (val === "loop") {
          result = "loop";
          break;
        }
        result += val;
      }
    } else if (cell[0] === "max") {
      result = -Infinity;
      for (const ref of cell[1]) {
        const val = compute(ref);
        if (val === "loop") {
          result = "loop";
          break;
        }
        result = Math.max(result, val);
      }
      if (result === -Infinity) result = 0;
    }

    computing.delete(name);
    values[name] = result;
    return result;
  };

  for (const name in record) {
    compute(name);
  }

  for (const name in record) {
    if (values[name] === "loop") {
      for (const other in record) {
        const deps = record[other][0] === "num" ? [] : record[other][1];
        const hasLoop = (n) => {
          if (n === name) return true;
          if (!(n in record)) return false;
          const cell = record[n];
          if (cell[0] === "num") return false;
          return cell[1].some(hasLoop);
        };
        if (hasLoop(other)) values[other] = "loop";
      }
    }
  }

  return values;
}
```

### runoff
```typescript
function solve(input: any): any {
  const names = input.names;
  const ballots = input.ballots;
  let standing = new Set(names);
  const out = [];
  let round = 0;

  while (standing.size > 1) {
    round++;
    const votes = {};
    let totalVotes = 0;

    for (const name of standing) votes[name] = 0;

    for (const [count, prefs] of ballots) {
      for (const name of prefs) {
        if (standing.has(name)) {
          votes[name] += count;
          totalVotes += count;
          break;
        }
      }
    }

    const maxVotes = Math.max(...Array.from(standing).map(n => votes[n]));
    if (maxVotes > totalVotes / 2 || standing.size === 1) {
      for (const name of standing) {
        if (votes[name] === maxVotes) {
          return { winner: name, rounds: round, out };
        }
      }
    }

    const minVotes = Math.min(...Array.from(standing).map(n => votes[n]));
    const toRemove = Array.from(standing).filter(n => votes[n] === minVotes).sort().pop();
    standing.delete(toRemove);
    out.push(toRemove);
  }

  return { winner: Array.from(standing)[0], rounds: round, out };
}
```

### cursor
```typescript
function solve(input: any): any {
  const keys = input;
  let text = "";
  let pos = 0;

  for (const key of keys) {
    if (key === "left" && pos > 0) pos--;
    else if (key === "right" && pos < text.length) pos++;
    else if (key === "home") pos = 0;
    else if (key === "end") pos = text.length;
    else if (key === "back" && pos > 0) {
      text = text.slice(0, pos - 1) + text.slice(pos);
      pos--;
    } else if (key === "del" && pos < text.length) {
      text = text.slice(0, pos) + text.slice(pos + 1);
    } else if (key === "word") {
      let end = pos;
      while (end > 0 && text[end - 1] === " ") end--;
      while (end > 0 && text[end - 1] !== " ") end--;
      text = text.slice(0, end) + text.slice(pos);
      pos = end;
    } else if (key.length === 1) {
      text = text.slice(0, pos) + key + text.slice(pos);
      pos++;
    }
  }

  return text.slice(0, pos) + "|" + text.slice(pos);
}
```

### tennis
```typescript
function solve(input: any): any {
  const points = input;
  let gameA = 0, gameB = 0, pointA = 0, pointB = 0;
  let winner = null;
  let tiebreak = false;

  for (const point of points) {
    if (winner) break;

    if (point === "A") pointA++;
    else pointB++;

    if (tiebreak) {
      if (pointA >= 7 && pointA - pointB >= 2) {
        gameA++;
        winner = "A";
      } else if (pointB >= 7 && pointB - pointA >= 2) {
        gameB++;
        winner = "B";
      }
    } else {
      if (pointA >= 4 && pointA - pointB >= 2) {
        gameA++;
        pointA = 0;
        pointB = 0;
      } else if (pointB >= 4 && pointB - pointA >= 2) {
        gameB++;
        pointA = 0;
        pointB = 0;
      }

      if (gameA >= 6 && gameA - gameB >= 2) {
        winner = "A";
        pointA = 0;
        pointB = 0;
      } else if (gameB >= 6 && gameB - gameA >= 2) {
        winner = "B";
        pointA = 0;
        pointB = 0;
      } else if (gameA === 6 && gameB === 6) {
        tiebreak = true;
      }
    }
  }

  let pointStr = "";
  if (winner) {
    pointStr = "";
  } else if (tiebreak) {
    pointStr = `${pointA}-${pointB}`;
  } else {
    const scoreMap = ["0", "15", "30", "40"];
    if (pointA >= 3 && pointB >= 3) {
      pointStr = pointA === pointB ? "deuce" : (pointA > pointB ? "ad A" : "ad B");
    } else {
      pointStr = `${scoreMap[Math.min(pointA, 3)]}-${scoreMap[Math.min(pointB, 3)]}`;
    }
  }

  return { games: [gameA, gameB], points: pointStr, winner };
}
```

### dice
```typescript
function solve(input: any): any {
  const throws = input;
  const scores = [];
  let total = 0;

  for (const throwDice of throws) {
    const counts = {};
    for (const die of throwDice) {
      counts[die] = (counts[die] || 0) + 1;
    }

    let score = 0;
    if (Object.keys(counts).length === 6) {
      score = 1500;
    } else {
      for (const [num, count] of Object.entries(counts)) {
        const n = parseInt(num);
        if (count >= 3) {
          const base = n === 1 ? 1000 : 100 * n;
          score += base * Math.pow(2, count - 3);
        } else if (n === 1) {
          score += 100 * count;
        } else if (n === 5) {
          score += 50 * count;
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
  const at = input.at;
  const stops = input.stops;
  const order = [];
  const times = Array(stops.length).fill(0);
  const served = new Set();
  let currentFloor = at;
  let time = 0;
  let carrying = null;

  while (served.size < stops.length) {
    let best = -1, bestDist = Infinity, bestFrom = Infinity;

    for (let i = 0; i < stops.length; i++) {
      if (!served.has(i)) {
        const dist = Math.abs(stops[i][0] - currentFloor);
        if (carrying === null) {
          if (dist < bestDist || (dist === bestDist && stops[i][0] < bestFrom)) {
            best = i;
            bestDist = dist;
            bestFrom = stops[i][0];
          }
        }
      }
    }

    if (carrying === null) {
      const dist = Math.abs(stops[best][0] - currentFloor);
      time += dist + 2;
      currentFloor = stops[best][0];
      carrying = best;
      order.push(best);
    } else {
      const toFloor = stops[carrying][1];
      const dist = Math.abs(toFloor - currentFloor);
      time += dist + 2;
      times[carrying] = time;
      served.add(carrying);
      currentFloor = toFloor;
      carrying = null;
    }
  }

  let empty = 0;
  let lastFloor = at;
  carrying = null;
  for (let i = 0; i < order.length; i++) {
    const person = order[i];
    empty += Math.abs(stops[person][0] - lastFloor);
    lastFloor = stops[person][1];
  }

  return { order, times, empty };
}
```

### versions
```typescript
function solve(input: any): any {
  const have = input.have;
  const min = input.min;

  const parseVersion = (v) => {
    const [num, tag] = v.includes("-") ? v.split("-") : [v, ""];
    const parts = num.split(".").map(Number);
    while (parts.length < 4) parts.push(0);
    return { parts, tag };
  };

  const compareVersion = (a, b) => {
    const av = parseVersion(a);
    const bv = parseVersion(b);
    for (let i = 0; i < 4; i++) {
      if (av.parts[i] !== bv.parts[i]) return av.parts[i] - bv.parts[i];
    }
    if (av.tag && !bv.tag) return -1;
    if (!av.tag && bv.tag) return 1;
    return av.tag.localeCompare(bv.tag);
  };

  const sorted = have.slice().sort((a, b) => {
    const cmp = compareVersion(a, b);
    return cmp !== 0 ? cmp : have.indexOf(a) - have.indexOf(b);
  });

  const minParsed = parseVersion(min);
  let best = null;
  for (const v of sorted) {
    const vp = parseVersion(v);
    if (!vp.tag) {
      if (compareVersion(v, min) >= 0) {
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
  const width = input.width;
  const boxes = input.boxes;
  const heights = Array(width).fill(0);
  let skipped = 0, bad = 0;
  const stack = [];

  for (const [col, wide, high] of boxes) {
    if (col + wide > width) {
      skipped++;
      continue;
    }

    const maxHeight = Math.max(...heights.slice(col, col + wide));
    const allSame = heights.slice(col, col + wide).every(h => h === maxHeight);

    if (!allSame) {
      bad++;
      if (stack.length > 0) {
        stack.pop();
        for (let i = 0; i < width; i++) heights[i] = 0;
        for (const [c, w, h] of stack) {
          const h2 = Math.max(...heights.slice(c, c + w));
          for (let i = c; i < c + w; i++) heights[i] = h2 + h;
        }
      }
    } else {
      for (let i = col; i < col + wide; i++) heights[i] = maxHeight + high;
      stack.push([col, wide, high]);
    }
  }

  return { heights, skipped, bad };
}
```

### tax
```typescript
function solve(input: any): any {
  const bands = input.bands;
  const incomes = input.incomes;
  const taxes = [];
  let loss = 0;

  for (const income of incomes) {
    if (income < 0) {
      loss += -income;
      taxes.push(0);
    } else {
      let tax = 0;
      let remaining = income;
      let offset = 0;

      if (loss > 0) {
        const used = Math.min(loss, remaining);
        remaining -= used;
        loss -= used;
      }

      for (let i = 0; i < bands.length; i++) {
        const upTo = bands[i][0];
        const percent = bands[i][1];
        const limit = upTo === null ? remaining : Math.min(upTo - offset, remaining);
        tax += Math.floor(limit * percent / 100);
        remaining -= limit;
        offset += limit;
        if (remaining <= 0) break;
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
  const visited = new Set();
  const regions = [];

  const flood = (r, c, letter) => {
    const stack = [[r, c]];
    const cells = new Set();
    const neighbors = new Set();

    while (stack.length > 0) {
      const [cr, cc] = stack.pop();
      if (visited.has(`${cr},${cc}`)) continue;
      visited.add(`${cr},${cc}`);
      cells.add(`${cr},${cc}`);

      for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const nr = cr + dr, nc = cc + dc;
        if (nr >= 0 && nr < grid.length && nc >= 0 && nc < grid[0].length) {
          const cell = grid[nr][nc];
          if (cell === letter && !visited.has(`${nr},${nc}`)) {
            stack.push([nr, nc]);
          } else if (cell !== letter && cell !== ".") {
            neighbors.add(cell);
          }
        }
      }
    }

    return { cells: Array.from(cells), neighbors: neighbors.size };
  };

  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      if (!visited.has(`${r},${c}`) && grid[r][c] !== ".") {
        const letter = grid[r][c];
        const { cells, neighbors } = flood(r, c, letter);
        if (cells.length >= 2) {
          regions.push({ letter, size: cells.length, neighbors, firstCell: cells[0] });
        }
      }
    }
  }

  regions.sort((a, b) => b.size - a.size || a.letter.localeCompare(b.letter));

  return regions.map(r => [r.letter, r.size, r.neighbors]);
}
```

### words
```typescript
function solve(input: any): any {
  const num = input;
  const ones = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  const tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

  const convert = (n) => {
    if (n === 0) return "zero";
    const parts = [];

    if (n < 0) {
      parts.push("minus");
      n = -n;
    }

    if (n >= 1000) {
      const thousands = Math.floor(n / 1000);
      parts.push(convert(thousands) + " thousand");
      n %= 1000;
      if (n > 0) {
        if (n < 100) {
          parts.push("and " + convert(n));
        } else {
          parts.push(convert(n));
        }
      }
    } else if (n >= 100) {
      const hundreds = Math.floor(n / 100);
      parts.push(ones[hundreds] + " hundred");
      n %= 100;
      if (n > 0) parts.push("and " + convert(n));
    } else if (n >= 20) {
      const tenDigit = Math.floor(n / 10);
      const oneDigit = n % 10;
      if (oneDigit === 0) {
        parts.push(tens[tenDigit]);
      } else {
        parts.push(tens[tenDigit] + "-" + ones[oneDigit]);
      }
    } else {
      parts.push(ones[n]);
    }

    return parts.join(" ");
  };

  return convert(num);
}
```

### install
```typescript
function solve(input: any): any {
  const needs = input.needs;
  const ask = input.ask;
  const installed = [];
  const failed = [];
  const visiting = new Set();
  const done = new Set();

  const dfs = (pkg) => {
    if (done.has(pkg)) return true;
    if (visiting.has(pkg)) return false;
    if (!(pkg in needs)) return false;

    visiting.add(pkg);
    for (const dep of needs[pkg]) {
      if (!dfs(dep)) {
        visiting.delete(pkg);
        return false;
      }
    }
    visiting.delete(pkg);
    done.add(pkg);
    installed.push(pkg);
    return true;
  };

  for (const pkg of ask) {
    if (!dfs(pkg)) {
      failed.push(pkg);
    }
  }

  return { installed, failed };
}
```

### poker
```typescript
function solve(input: any): any {
  const hands = input;
  const kinds = [];
  let best = null;
  const rank_order = { "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, "T": 10, "J": 11, "Q": 12, "K": 13, "A": 14 };

  const classify = (hand) => {
    const ranks = hand.map(c => rank_order[c[0]]);
    const suits = hand.map(c => c[1]);
    const counts = {};
    for (const r of ranks) counts[r] = (counts[r] || 0) + 1;

    const isStraight = () => {
      const sorted = ranks.slice().sort((a, b) => a - b);
      if (sorted[4] - sorted[0] === 4 && new Set(sorted).size === 5) return true;
      if (sorted.join(",") === "2,3,4,5,14") return true;
      return false;
    };

    const isFlush = () => new Set(suits).size === 1;
    const countArr = Object.values(counts).sort((a, b) => b - a);

    if (isStraight() && isFlush()) return 8;
    if (countArr[0] === 4) return 7;
    if (countArr[0] === 3 && countArr[1] === 2) return 6;
    if (isFlush()) return 5;
    if (isStraight()) return 4;
    if (countArr[0] === 3) return 3;
    if (countArr[0] === 2 && countArr[1] === 2) return 2;
    if (countArr[0] === 2) return 1;
    return 0;
  };

  for (const hand of hands) {
    kinds.push(["straight flush", "four", "full house", "flush", "straight", "three", "two pair", "pair", "high"][classify(hand)]);
  }

  let bestKind = -1;
  for (let i = 0; i < hands.length; i++) {
    const kind = classify(hands[i]);
    if (kind > bestKind) {
      bestKind = kind;
      best = i;
    }
  }

  return { kinds, best: hands.length === 0 ? null : best };
}
```

### csv
```typescript
function solve(input: any): any {
  const text = input;
  const lines = [];
  let i = 0;
  let firstLineFields = -1;

  while (i < text.length) {
    const fields = [];
    let fieldCount = 0;

    while (i < text.length && text[i] !== "\n") {
      if (text[i] === '"') {
        let field = "";
        i++;
        while (i < text.length) {
          if (text[i] === '"') {
            if (text[i + 1] === '"') {
              field += '"';
              i += 2;
            } else {
              i++;
              break;
            }
          } else if (text[i] === "\n") {
            field += "\n";
            i++;
          } else {
            field += text[i];
            i++;
          }
        }
        if (i > text.length || (text[i - 1] !== '"' && i > 0)) return null;
        if (i < text.length && text[i] !== "," && text[i] !== "\n") return null;
        fields.push(field);
        fieldCount++;
        if (i < text.length && text[i] === ",") i++;
      } else {
        let field = "";
        while (i < text.length && text[i] !== "," && text[i] !== "\n") {
          field += text[i];
          i++;
        }
        fields.push(field.trim());
        fieldCount++;
        if (i < text.length && text[i] === ",") i++;
      }
    }

    if (fields.length > 0) {
      if (firstLineFields === -1) {
        firstLineFields = fieldCount;
      } else if (fieldCount !== firstLineFields) {
        return null;
      }
      lines.push(fields);
    }

    if (i < text.length && text[i] === "\n") i++;
  }

  return lines;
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
    let best = { piece: "", count: 1, length: 1 };

    for (let pieceLen = 1; pieceLen <= 3 && i + pieceLen <= text.length; pieceLen++) {
      const piece = text.slice(i, i + pieceLen);
      let count = 1;
      while (i + pieceLen * count < text.length && text.slice(i + pieceLen * count, i + pieceLen * (count + 1)) === piece) {
        count++;
      }

      const totalLen = pieceLen * count;
      if (totalLen >= 4 && (totalLen > best.length || (totalLen === best.length && pieceLen < best.piece.length))) {
        best = { piece, count, length: totalLen };
      }
    }

    if (best.length > 1) {
      packed += `(${best.piece}${best.count})`;
      saved += best.length - (2 + best.piece.length + best.count.toString().length);
      i += best.length;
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
  const store = input.store;
  const rules = input.rules;
  const want = input.want;
  const runs = {};
  const missing = {};

  const getMaterial = (thing, count) => {
    let available = store[thing] || 0;
    let needed = count;

    if (available >= needed) {
      store[thing] -= needed;
      return;
    }

    needed -= available;
    store[thing] = 0;

    if (!(thing in rules)) {
      missing[thing] = (missing[thing] || 0) + needed;
      return;
    }

    const rule = rules[thing];
    const timesToRun = Math.ceil(needed / rule.makes);
    runs[thing] = (runs[thing] || 0) + timesToRun;

    const requirements = Object.keys(rule.from).sort();
    for (const req of requirements) {
      getMaterial(req, rule.from[req] * timesToRun);
    }

    store[thing] = (store[thing] || 0) + timesToRun * rule.makes - needed;
  };

  getMaterial(want[0], want[1]);

  return { runs, missing };
}
```

### shifts
```typescript
function solve(input: any): any {
  const shifts = input;
  const pay = [];
  let totalMinutes = 0;

  for (const [start, end] of shifts) {
    const [sh, sm] = start.split(":").map(Number);
    const [eh, em] = end.split(":").map(Number);
    let startMins = sh * 60 + sm;
    let endMins = eh * 60 + em;

    if (endMins <= startMins) endMins += 24 * 60;

    let totalMins = endMins - startMins;
    let unpaidBreak = 0;
    if (totalMins > 6 * 60) unpaidBreak = 30;

    let paidMins = totalMins - unpaidBreak;
    let shiftPay = 0;

    for (let i = 0; i < paidMins; i++) {
      const minOfDay = (startMins + unpaidBreak + i) % (24 * 60);
      const isNight = minOfDay >= 22 * 60 || minOfDay < 6 * 60;
      let rate = 1;
      if (isNight) rate = 2;
      if (i >= 8 * 60) rate += 1;
      shiftPay += rate;
    }

    pay.push(shiftPay);
    totalMinutes += paidMins;
  }

  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const totalStr = `${hours}:${mins.toString().padStart(2, "0")}`;

  return { pay, total: totalStr };
}
```