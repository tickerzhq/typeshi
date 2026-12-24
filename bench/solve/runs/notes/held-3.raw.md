### vending
```
// rules:
//   coin: add to credit if 1, 2, 5 or 10; refuse otherwise
//   pick: refuse if unknown item, sold out, or costs more than credit
//   pick accepted: count down, subtract price from credit, stay for another pick
//   back: pay out whole credit, credit becomes 0
// state: credit = 0; sold = []; refused = 0
// edges: empty events gives all zeros; multiple picks from same item
// trace: coin 5, pick nuts (count 2->1, credit 5->0), back (pay 0)
fn main(input) {
  let credit = 0;
  let sold = [];
  let refused = 0;
  for event in input["events"] {
    if event[0] == "coin" {
      let v = event[1];
      if v == 1 || v == 2 || v == 5 || v == 10 {
        credit = credit + v;
      } else {
        refused = refused + 1;
      }
    } else if event[0] == "pick" {
      let item = event[1];
      if input["stock"][item] == null {
        refused = refused + 1;
      } else {
        let count = input["stock"][item][0];
        let price = input["stock"][item][1];
        if count == 0 || price > credit {
          refused = refused + 1;
        } else {
          input["stock"][item][0] = count - 1;
          credit = credit - price;
          push(sold, item);
        }
      }
    } else if event[0] == "back" {
      let paid = credit;
      credit = 0;
    }
  }
  let paid = 0;
  return {"sold": sold, "refused": refused, "paid": paid, "credit": credit};
}
```

### library
```
// rules:
//   borrow refused: title out, reader has 2 books, reader has book > 14 days old
//   return refused: reader doesn't have title
//   fine: days over 14, capped at 10
// state: out = map from title to [day borrowed, who]; readers = map from who to list of titles
// edges: borrowed and returned on same day; exactly 14 days no fine
// trace: day 7 return emma by ann (not borrowed) -> refused; day 17 borrow ulysses by bo
fn main(input) {
  let out = {};
  let readers = {};
  let refused = [];
  let fines = {};
  for i in len(input) {
    let row = input[i];
    let day = row[0];
    let kind = row[1];
    let who = row[2];
    let title = row[3];
    if kind == "borrow" {
      if out[title] != null {
        push(refused, i);
      } else if readers[who] == null {
        readers[who] = [title];
        out[title] = [day, who];
      } else if len(readers[who]) >= 2 {
        push(refused, i);
      } else {
        let ok = true;
        for t in readers[who] {
          if day - out[t][0] > 14 {
            ok = false;
          }
        }
        if ok {
          push(readers[who], title);
          out[title] = [day, who];
        } else {
          push(refused, i);
        }
      }
    } else {
      if readers[who] == null || find(readers[who], title) == -1 {
        push(refused, i);
      } else {
        let borrowed = out[title][0];
        let days_over = day - borrowed - 14;
        if days_over > 0 {
          let fine = days_over;
          if fine > 10 { fine = 10; }
          if fines[who] == null { fines[who] = 0; }
          fines[who] = fines[who] + fine;
        }
        remove(out, title);
        remove(readers[who], find(readers[who], title));
      }
    }
  }
  let fines_list = [];
  for who in fines {
    push(fines_list, [who, fines[who]]);
  }
  let sorted_fines = sort(fines_list);
  let out_titles = sort(keys(out));
  return {"refused": refused, "fines": sorted_fines, "out": out_titles};
}
fn sort(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && before(x, out[i - 1]) {
      out[i] = out[i - 1];
      i = i - 1;
    }
    out[i] = x;
  }
  return out;
}
fn before(a, b) {
  if len(a) == 2 && len(b) == 2 {
    return a[0] < b[0];
  }
  return a < b;
}
fn find(xs, v) {
  for i in len(xs) {
    if xs[i] == v { return i; }
  }
  return -1;
}
```

### limiter
```
// rules:
//   let through if fewer than n calls of same user in last w seconds (second - w < s)
//   refused calls don't count
//   worst: user with most refused, first alphabetically if tie
// state: let = []; refused_count = map from user to count; let_through = map from user to list of [second]
// edges: empty calls gives empty let, null worst
// trace: limit 2, window 7: bo at 0,3 let (count 1,2); cy at 10 refused (5 in window 3-7)
fn main(input) {
  let limit = input["limit"];
  let window = input["window"];
  let calls = input["calls"];
  let result = [];
  let let_times = {};
  let refused_count = {};
  for call in calls {
    let second = call[0];
    let user = call[1];
    if let_times[user] == null { let_times[user] = []; }
    if refused_count[user] == null { refused_count[user] = 0; }
    let count = 0;
    for t in let_times[user] {
      if second - window < t {
        count = count + 1;
      }
    }
    if count < limit {
      push(result, true);
      push(let_times[user], second);
    } else {
      push(result, false);
      refused_count[user] = refused_count[user] + 1;
    }
  }
  let worst = null;
  let max_refused = 0;
  for user in refused_count {
    if refused_count[user] > max_refused {
      max_refused = refused_count[user];
      worst = user;
    } else if refused_count[user] == max_refused && (worst == null || user < worst) {
      worst = user;
    }
  }
  return {"let": result, "worst": worst};
}
```

### robot
```
// rules:
//   F: move forward; L/R: turn; digit+letter: repeat letter that many times
//   move into wall or off grid: bump, don't move
//   track: at, facing, bumps, seen cells
// state: row, col, facing (0=up,1=right,2=down,3=left); bumps=0; seen=set of positions
// edges: 0 repetitions skip letter; multiple bumps
// trace: grid 3x5, start row 1 col 4 up; FF (bump at row -1); 3R (turn right,right,right)
fn main(input) {
  let rows = input["rows"];
  let program = input["program"];
  let start_r = -1; let start_c = -1;
  for r in len(rows) {
    for c in len(rows[r]) {
      if rows[r][c] == "S" {
        start_r = r;
        start_c = c;
      }
    }
  }
  let r = start_r; let c = start_c;
  let facing = 0;
  let bumps = 0;
  let seen = {};
  seen[str(r) + "," + str(c)] = true;
  let i = 0;
  while i < len(program) {
    let ch = program[i];
    if ch >= "0" && ch <= "9" {
      let num = "";
      while i < len(program) && program[i] >= "0" && program[i] <= "9" {
        num = num + program[i];
        i = i + 1;
      }
      if i < len(program) {
        let letter = program[i];
        let count = int(num);
        for k in count {
          if letter == "F" {
            let nr = r; let nc = c;
            if facing == 0 { nr = nr - 1; }
            else if facing == 1 { nc = nc + 1; }
            else if facing == 2 { nr = nr + 1; }
            else if facing == 3 { nc = nc - 1; }
            if nr >= 0 && nr < len(rows) && nc >= 0 && nc < len(rows[nr]) && rows[nr][nc] != "#" {
              r = nr; c = nc;
              seen[str(r) + "," + str(c)] = true;
            } else {
              bumps = bumps + 1;
            }
          }
        }
        i = i + 1;
      }
    } else if ch == "L" {
      facing = facing - 1;
      if facing < 0 { facing = 3; }
      i = i + 1;
    } else if ch == "R" {
      facing = facing + 1;
      if facing > 3 { facing = 0; }
      i = i + 1;
    } else {
      i = i + 1;
    }
  }
  let facing_name = "up";
  if facing == 1 { facing_name = "right"; }
  else if facing == 2 { facing_name = "down"; }
  else if facing == 3 { facing_name = "left"; }
  return {"at": [r, c], "facing": facing_name, "bumps": bumps, "seen": len(seen)};
}
```

### rooms
```
// rules:
//   booking: start to end (not including end)
//   end <= start: rejected
//   no overlap: accepted, go to plan
//   overlap: accepted only if rank > all overlapping; throw out overlapped
// state: plan = []; rejected = []; thrown = []
// edges: same rank doesn't throw out; sort thrown by start time
// trace: a 6-14 rank 5; b 6-9 rank 1 overlaps a, rank 1 < 5 rejected
fn main(input) {
  let plan = [];
  let rejected = [];
  let thrown = [];
  for booking in input {
    let name = booking[0];
    let start = booking[1];
    let end = booking[2];
    let rank = booking[3];
    if end <= start {
      push(rejected, name);
      continue;
    }
    let overlaps = [];
    for i in len(plan) {
      let p = plan[i];
      if !(end <= p[1] || start >= p[2]) {
        push(overlaps, i);
      }
    }
    if len(overlaps) == 0 {
      push(plan, [name, start, end]);
    } else {
      let can_add = true;
      for idx in overlaps {
        if plan[idx][0] != "" && rank <= plan[idx][3] {
          can_add = false;
        }
      }
      if can_add {
        for idx in overlaps {
          if len(plan[idx]) > 2 {
            push(thrown, plan[idx]);
            plan[idx] = ["", 0, 0];
          }
        }
        push(plan, [name, start, end, rank]);
      } else {
        push(rejected, name);
      }
    }
  }
  let final_plan = [];
  for p in plan {
    if p[0] != "" {
      push(final_plan, [p[0], p[1], p[2]]);
    }
  }
  let sort_plan = [];
  for p in final_plan {
    push(sort_plan, p);
    let i = len(sort_plan) - 1;
    while i > 0 && sort_plan[i][1] < sort_plan[i - 1][1] {
      let t = sort_plan[i];
      sort_plan[i] = sort_plan[i - 1];
      sort_plan[i - 1] = t;
      i = i - 1;
    }
  }
  let sort_thrown = [];
  for t in thrown {
    push(sort_thrown, t);
    let i = len(sort_thrown) - 1;
    while i > 0 && sort_thrown[i][1] < sort_thrown[i - 1][1] {
      let x = sort_thrown[i];
      sort_thrown[i] = sort_thrown[i - 1];
      sort_thrown[i - 1] = x;
      i = i - 1;
    }
  }
  let thrown_names = [];
  for t in sort_thrown {
    push(thrown_names, t[0]);
  }
  return {"plan": sort_plan, "rejected": rejected, "thrown": thrown_names};
}
```

### monthly
```
// rules:
//   payments on start day, every m months, n times total
//   short month: use last day, next payment back to original day
//   weekend (Sat/Sun): move to Monday after, or Friday before if Monday is next month
//   2000-01-01 was Saturday
// state: dates = []
// edges: leap year check; end of month handling
// trace: start 1999-04-31 (Apr has 30) -> 1999-04-30; +1mo -> 1999-05-31; +1mo -> 1999-06-30
fn main(input) {
  let start = input["start"];
  let times = input["times"];
  let every = input["every"];
  let dates = [];
  let y = start[0];
  let m = start[1];
  let d = start[2];
  let orig_d = d;
  for i in times {
    let max_d = monthDays(y, m);
    if d > max_d { d = max_d; }
    let day_num = dayNumber(y, m, d);
    let dow = day_num % 7;
    if dow == 6 || dow == 0 {
      let monday_num = day_num + (8 - dow) % 7;
      if monday_num % 7 == 1 {
        let md = dateOf(monday_num);
        if md[1] != m {
          monday_num = day_num - (dow + 1) % 7;
        }
      }
      day_num = monday_num;
    }
    let res = dateOf(day_num);
    push(dates, [res[0], res[1], res[2]]);
    y = res[0]; m = res[1]; d = res[2];
    for j in every {
      m = m + 1;
      if m > 12 { m = 1; y = y + 1; }
    }
    d = orig_d;
  }
  return dates;
}
fn leap(y) { return y % 4 == 0 && y % 100 != 0 || y % 400 == 0; }
fn monthDays(y, m) {
  if m == 2 && leap(y) { return 29; }
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}
fn dayNumber(y, m, d) {
  let p = y - 1;
  let n = p * 365 + p / 4 - p / 100 + p / 400 + d;
  for k in m - 1 { n = n + monthDays(y, k + 1); }
  return n;
}
fn dateOf(n) {
  let y = n / 366 + 1;
  while dayNumber(y + 1, 1, 1) <= n { y = y + 1; }
  n = n - dayNumber(y, 1, 1) + 1;
  let m = 1;
  while n > monthDays(y, m) { n = n - monthDays(y, m); m = m + 1; }
  return [y, m, n];
}
```

### template
```
// rules:
//   {name} -> value or "?"
//   {name|other} -> value or other (if name missing or empty)
//   {{ -> one {; }} -> one }
//   unclosed tag or lone } outside tag: null
// state: i = position; inside_tag = false
// edges: empty input; multiple tags; nested braces
// trace: "{e|z}{e|z}{a}" with e="", a="ann" -> z + z + ann
fn main(input) {
  let text = input["text"];
  let values = input["values"];
  let out = "";
  let i = 0;
  while i < len(text) {
    let ch = text[i];
    if ch == "{" {
      if i + 1 < len(text) && text[i + 1] == "{" {
        out = out + "{";
        i = i + 2;
      } else {
        let j = i + 1;
        while j < len(text) && text[j] != "}" {
          j = j + 1;
        }
        if j >= len(text) { return null; }
        let tag = "";
        for k in j - i - 1 {
          tag = tag + text[i + 1 + k];
        }
        let name = "";
        let other = "";
        let pipe = find(tag, "|");
        if pipe == -1 {
          name = tag;
          other = "?";
        } else {
          for k in pipe {
            name = name + tag[k];
          }
          for k in len(tag) - pipe - 1 {
            other = other + tag[pipe + 1 + k];
          }
        }
        let val = values[name];
        if val == null || val == "" {
          out = out + other;
        } else {
          out = out + val;
        }
        i = j + 1;
      }
    } else if ch == "}" {
      if i + 1 < len(text) && text[i + 1] == "}" {
        out = out + "}";
        i = i + 2;
      } else {
        return null;
      }
    } else {
      out = out + ch;
      i = i + 1;
    }
  }
  return out;
}
fn find(s, ch) {
  for i in len(s) {
    if s[i] == ch { return i; }
  }
  return -1;
}
```

### sheet
```
// rules:
//   ["num", n]: n
//   ["sum", names]: add values of named cells
//   missing cell: 0
//   loop (direct or indirect): "loop" for cell and all depending on it
// state: values = map from cell to computed value or "loop"
// edges: self-reference; circular dependency through multiple cells
// trace: b=sum[a], c=sum[z], a=num[-2] -> a:-2, b:-2, c:0
fn main(input) {
  let result = {};
  let computing = {};
  for cell in input {
    result[cell] = getValue(cell, input, computing, result);
  }
  return result;
}
fn getValue(cell, input, computing, result) {
  if computing[cell] == true {
    return "loop";
  }
  if result[cell] != null {
    return result[cell];
  }
  let def = input[cell];
  if def == null { return 0; }
  computing[cell] = true;
  let val = null;
  if def[0] == "num" {
    val = def[1];
  } else if def[0] == "sum" {
    val = 0;
    for name in def[1] {
      let v = getValue(name, input, computing, result);
      if v == "loop" {
        val = "loop";
        break;
      }
      val = val + v;
    }
  } else if def[0] == "max" {
    val = null;
    for name in def[1] {
      let v = getValue(name, input, computing, result);
      if v == "loop" {
        val = "loop";
        break;
      }
      if val == null || v > val { val = v; }
    }
  }
  computing[cell] = false;
  return val;
}
```

### runoff
```
// rules:
//   each ballot gives count to first remaining name
//   > 50% votes or one left: wins
//   tied low votes: last alphabetically out
// state: standing = all names; votes = map from name to vote count
// edges: exact 50% doesn't win; order of elimination
// trace: 2 ballots for ann; 1 for cy -> ann 2, cy 1 -> ann wins round 1
fn main(input) {
  let names = input["names"];
  let ballots = input["ballots"];
  let standing = {};
  for name in names {
    standing[name] = true;
  }
  let out = [];
  let round = 0;
  while true {
    round = round + 1;
    let votes = {};
    let total = 0;
    for name in standing {
      votes[name] = 0;
    }
    for ballot in ballots {
      let count = ballot[0];
      let choices = ballot[1];
      for choice in choices {
        if standing[choice] == true {
          votes[choice] = votes[choice] + count;
          total = total + count;
          break;
        }
      }
    }
    let max_votes = 0;
    let winner = null;
    for name in standing {
      if votes[name] * 2 > total {
        winner = name;
        break;
      }
      if votes[name] > max_votes {
        max_votes = votes[name];
        winner = name;
      }
    }
    if winner != null && votes[winner] * 2 > total {
      return {"winner": winner, "rounds": round, "out": out};
    }
    if len(standing) == 1 {
      return {"winner": winner, "rounds": round, "out": out};
    }
    let min_votes = total;
    let losers = [];
    for name in standing {
      if votes[name] < min_votes {
        min_votes = votes[name];
        losers = [name];
      } else if votes[name] == min_votes {
        push(losers, name);
      }
    }
    let sorted_losers = [];
    for name in losers {
      push(sorted_losers, name);
      let i = len(sorted_losers) - 1;
      while i > 0 && sorted_losers[i] > sorted_losers[i - 1] {
        let t = sorted_losers[i];
        sorted_losers[i] = sorted_losers[i - 1];
        sorted_losers[i - 1] = t;
        i = i - 1;
      }
    }
    let last_loser = sorted_losers[len(sorted_losers) - 1];
    remove(standing, last_loser);
    push(out, last_loser);
  }
}
```

### cursor
```
// rules:
//   char: insert at cursor, cursor after
//   left/right: move cursor, never leave text
//   home/end: cursor to start/end
//   back: remove char before; del: remove char after
//   word: remove spaces before cursor, then chars before those
// state: text = ""; cursor = 0
// edges: cursor at start/end; word at start
// trace: a, del (nothing), home -> cursor at 0; space; word (del space)
fn main(input) {
  let text = "";
  let cursor = 0;
  for key in input {
    if key == "home" {
      cursor = 0;
    } else if key == "end" {
      cursor = len(text);
    } else if key == "left" {
      if cursor > 0 { cursor = cursor - 1; }
    } else if key == "right" {
      if cursor < len(text) { cursor = cursor + 1; }
    } else if key == "back" {
      if cursor > 0 {
        let before = "";
        for i in cursor - 1 {
          before = before + text[i];
        }
        let after = "";
        for i in len(text) - cursor {
          after = after + text[cursor + i];
        }
        text = before + after;
        cursor = cursor - 1;
      }
    } else if key == "del" {
      if cursor < len(text) {
        let before = "";
        for i in cursor {
          before = before + text[i];
        }
        let after = "";
        for i in len(text) - cursor - 1 {
          after = after + text[cursor + 1 + i];
        }
        text = before + after;
      }
    } else if key == "word" {
      let j = cursor;
      while j > 0 && text[j - 1] == " " {
        j = j - 1;
      }
      while j > 0 && text[j - 1] != " " {
        j = j - 1;
      }
      let before = "";
      for i in j {
        before = before + text[i];
      }
      let after = "";
      for i in len(text) - cursor {
        after = after + text[cursor + i];
      }
      text = before + after;
      cursor = j;
    } else {
      let before = "";
      for i in cursor {
        before = before + text[i];
      }
      let after = "";
      for i in len(text) - cursor {
        after = after + text[cursor + i];
      }
      text = before + key + after;
      cursor = cursor + 1;
    }
  }
  let before = "";
  for i in cursor {
    before = before + text[i];
  }
  let after = "";
  for i in len(text) - cursor {
    after = after + text[cursor + i];
  }
  return before + "|" + after;
}
```

### tennis
```
// rules:
//   game: 4+ points, lead 2
//   set: 6+ games, lead 2, or 7-6
//   6-6: tie-break (7+ points, lead 2)
//   points: 0,15,30,40; both 3+: deuce/ad; tie-break: numbers
// state: games = [0,0]; game_points = [0,0]; set_won = false; in_tiebreak = false
// edges: points after set end ignored; deuce/advantage
// trace: "BBBAABABBBABABAABBABBABBABBBAABAABBBBABBAA" -> count B points
fn main(input) {
  let games = [0, 0];
  let game_points = [0, 0];
  let winner = null;
  let in_tiebreak = false;
  for point in input {
    if winner != null { break; }
    let p = 0;
    if point == "B" { p = 1; }
    game_points[p] = game_points[p] + 1;
    let a = game_points[0];
    let b = game_points[1];
    if in_tiebreak {
      if a >= 7 && a - b >= 2 || b >= 7 && b - a >= 2 {
        if a > b { games[0] = games[0] + 1; winner = "A"; }
        else { games[1] = games[1] + 1; winner = "B"; }
      }
    } else {
      if a >= 4 && a - b >= 2 || b >= 4 && b - a >= 2 {
        if a > b { games[0] = games[0] + 1; }
        else { games[1] = games[1] + 1; }
        game_points = [0, 0];
        if games[0] >= 6 && games[0] - games[1] >= 2 {
          winner = "A";
        } else if games[1] >= 6 && games[1] - games[0] >= 2 {
          winner = "B";
        } else if games[0] == 6 && games[1] == 6 {
          in_tiebreak = true;
        }
      }
    }
  }
  let points = "";
  if winner != null {
    points = "";
  } else if in_tiebreak {
    points = str(game_points[0]) + "-" + str(game_points[1]);
  } else {
    let scores = ["0", "15", "30", "40"];
    let a = game_points[0];
    let b = game_points[1];
    if a < 3 || b < 3 {
      points = scores[a] + "-" + scores[b];
    } else if a == b {
      points = "deuce";
    } else if a > b {
      points = "ad A";
    } else {
      points = "ad B";
    }
  }
  return {"games": games, "points": points, "winner": winner};
}
```

### dice
```
// rules:
//   3+ of number: 100*n (1000 for 1); doubled per extra
//   1s and 5s alone: 100 or 50 each
//   all 1-6: 1500 instead
//   0 score: lose half total (rounded down)
// state: total = 0; scores = []
// edges: 0 score after first throw; all 1-6 check
// trace: [5,5,6] -> 100; [2,3,2,3] -> 0 (lose half, now 50); [5,5,5,1,1] -> 700
fn main(input) {
  let total = 0;
  let scores = [];
  for throw in input {
    if total >= 2000 { break; }
    let counts = {};
    for die in throw {
      if counts[die] == null { counts[die] = 0; }
      counts[die] = counts[die] + 1;
    }
    let all_numbers = true;
    for i in 6 {
      if counts[i + 1] == null { all_numbers = false; }
    }
    let score = 0;
    if all_numbers {
      score = 1500;
    } else {
      for num in counts {
        let cnt = counts[num];
        if cnt >= 3 {
          if num == 1 {
            score = score + 1000;
          } else {
            score = score + 100 * num;
          }
          if cnt >= 4 { score = score + 100 * num; }
          if cnt >= 5 { score = score + 100 * num; }
          if cnt >= 6 { score = score + 100 * num; }
        } else if num == 1 {
          score = score + 100 * cnt;
        } else if num == 5 {
          score = score + 50 * cnt;
        }
      }
    }
    push(scores, score);
    if score == 0 {
      total = total / 2;
    } else {
      total = total + score;
    }
  }
  return {"scores": scores, "total": total};
}
```

### lift
```
// rules:
//   fetch nearest person (by distance)
//   ties: lower floor, then lowest number
//   time: 1 per floor moved, 2 per person in/out
// state: at = starting floor; order = []; times = []; empty = 0
// edges: at same floor as multiple people
// trace: at 2; people at 6,4,1; fetch 1 (dist 1), go 1->2 (1 sec), pick up (2), go 1->3 (2)
fn main(input) {
  let at = input["at"];
  let stops = input["stops"];
  let n = len(stops);
  let served = {};
  let order = [];
  let times = [];
  for i in n {
    times[i] = 0;
  }
  let empty = 0;
  while len(order) < n {
    let best = -1;
    let best_dist = -1;
    for i in n {
      if served[i] != true {
        let from = stops[i][0];
        let dist = from - at;
        if dist < 0 { dist = -dist; }
        if best == -1 || dist < best_dist || dist == best_dist && from < stops[best][0] || dist == best_dist && from == stops[best][0] && i < best {
          best = i;
          best_dist = dist;
        }
      }
    }
    if best == -1 { break; }
    let from = stops[best][0];
    let to = stops[best][1];
    let dist_to_from = from - at;
    if dist_to_from < 0 { dist_to_from = -dist_to_from; }
    if dist_to_from > 0 { empty = empty + dist_to_from; }
    at = from;
    let time = dist_to_from + 2;
    let dist_to_to = to - at;
    if dist_to_to < 0 { dist_to_to = -dist_to_to; }
    time = time + dist_to_to + 2;
    times[best] = time;
    at = to;
    served[best] = true;
    push(order, best);
  }
  return {"order": order, "times": times, "empty": empty};
}
```

### versions
```
// rules:
//   compare number by number; missing = 0
//   equal numbers: tagged < untagged; tags alphabetical
//   best: highest untagged >= min, first if equal
// state: sorted list; best version
// edges: single version; all with tags; ties in comparison
// trace: "1.2.10", "1.0", "1" -> 1.0, 1, 1.2.10
fn main(input) {
  let have = input["have"];
  let min = input["min"];
  let sorted = [];
  for v in have {
    push(sorted, v);
    let i = len(sorted) - 1;
    while i > 0 && before(sorted[i], sorted[i - 1]) {
      let t = sorted[i];
      sorted[i] = sorted[i - 1];
      sorted[i - 1] = t;
      i = i - 1;
    }
  }
  let best = null;
  for v in sorted {
    if hasTag(v) == false && atLeast(v, min) {
      best = v;
      break;
    }
  }
  return {"sorted": sorted, "best": best};
}
fn hasTag(v) {
  for i in len(v) {
    if v[i] == "-" { return true; }
  }
  return false;
}
fn atLeast(v, m) {
  let vn = parseVersion(v);
  let mn = parseVersion(m);
  for i in 4 {
    if vn[i] > mn[i] { return true; }
    if vn[i] < mn[i] { return false; }
  }
  return true;
}
fn before(a, b) {
  let an = parseVersion(a);
  let bn = parseVersion(b);
  for i in 4 {
    if an[i] < bn[i] { return true; }
    if an[i] > bn[i] { return false; }
  }
  let at = hasTag(a);
  let bt = hasTag(b);
  if at && !bt { return true; }
  if !at && bt { return false; }
  if at && bt {
    let atag = getTag(a);
    let btag = getTag(b);
    return atag < btag;
  }
  return false;
}
fn parseVersion(v) {
  let nums = [0, 0, 0, 0];
  let i = 0;
  let n = 0;
  for j in len(v) {
    let ch = v[j];
    if ch == "-" { break; }
    if ch == "." {
      nums[n] = int(i);
      i = "";
      n = n + 1;
    } else {
      i = i + ch;
    }
  }
  if i != "" {
    nums[n] = int(i);
  }
  return nums;
}
fn getTag(v) {
  let tag = "";
  let found = false;
  for ch in v {
    if found { tag = tag + ch; }
    if ch == "-" { found = true; }
  }
  return tag;
}
```

### stack
```
// rules:
//   box falls, lands on highest under any column it covers
//   sticks out right: skipped
//   lands well: same height under all; badly: remove box and last standing
// state: heights = [0, 0, ...]; skipped = 0; bad = 0
// edges: lands badly, then again; exact boundary
// trace: width 4; box 2,1,3 -> lands on col 2; box 3,2,2 -> lands on 3,4 (different heights)
fn main(input) {
  let width = input["width"];
  let boxes = input["boxes"];
  let heights = [];
  for i in width {
    heights[i] = 0;
  }
  let skipped = 0;
  let bad = 0;
  for box in boxes {
    let col = box[0];
    let wide = box[1];
    let high = box[2];
    if col + wide > width {
      skipped = skipped + 1;
      continue;
    }
    let max_h = 0;
    let min_h = 0;
    for i in wide {
      let h = heights[col + i];
      if i == 0 { max_h = h; min_h = h; }
      if h > max_h { max_h = h; }
      if h < min_h { min_h = h; }
    }
    if max_h == min_h {
      for i in wide {
        heights[col + i] = max_h + high;
      }
    } else {
      bad = bad + 1;
      if len(heights) > 0 {
        let last_col = -1;
        for i in width {
          if heights[i] > 0 { last_col = i; }
        }
        if last_col >= 0 {
          heights[last_col] = 0;
          bad = bad + 1;
        }
      }
    }
  }
  return {"heights": heights, "skipped": skipped, "bad": bad};
}
```

### tax
```
// rules:
//   income up to band: taxed at percent; last band null (no limit)
//   tax rounded down per band
//   negative: loss kept, offset next incomes
// state: loss_carried = 0; taxes = []
// edges: loss larger than income; multiple years
// trace: bands [[null,15]]; income [-545,-646,719,-817,-191]
fn main(input) {
  let bands = input["bands"];
  let incomes = input["incomes"];
  let taxes = [];
  let loss = 0;
  for income in incomes {
    if income < 0 {
      loss = loss - income;
      push(taxes, 0);
    } else {
      let taxable = income - loss;
      if taxable < 0 { taxable = 0; }
      loss = 0;
      let tax = 0;
      let prev = 0;
      for band in bands {
        let up_to = band[0];
        let percent = band[1];
        let this_tax = 0;
        if up_to == null {
          this_tax = (taxable - prev) * percent / 100;
        } else if taxable > prev {
          let amt = taxable - prev;
          if amt > up_to - prev { amt = up_to - prev; }
          this_tax = amt * percent / 100;
        }
        tax = tax + this_tax;
        prev = up_to;
      }
      push(taxes, tax);
    }
  }
  return {"taxes": taxes, "loss": loss};
}
```

### regions
```
// rules:
//   same letter adjacent (side, not corner): region
//   region >= 2 cells
//   touches: other letters found side by side
// state: visited = {}; regions = []
// edges: single letters not in output; multiple regions of same letter
// trace: ["aa","ba","ab","ba"] -> a forms 3-cell region touching b
fn main(input) {
  let visited = {};
  let regions = [];
  let rows = len(input);
  let cols = len(input[0]);
  for r in rows {
    for c in cols {
      let ch = input[r][c];
      if ch != "." && visited[str(r) + "," + str(c)] != true {
        let size = 0;
        let touches = {};
        let q = [];
        let head = 0;
        push(q, [r, c]);
        visited[str(r) + "," + str(c)] = true;
        while head < len(q) {
          let pos = q[head];
          head = head + 1;
          let rr = pos[0];
          let cc = pos[1];
          size = size + 1;
          let dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
          for dir in dirs {
            let nr = rr + dir[0];
            let nc = cc + dir[1];
            if nr >= 0 && nr < rows && nc >= 0 && nc < cols {
              let neighbor = input[nr][nc];
              if neighbor == ch && visited[str(nr) + "," + str(nc)] != true {
                visited[str(nr) + "," + str(nc)] = true;
                push(q, [nr, nc]);
              } else if neighbor != "." && neighbor != ch {
                touches[neighbor] = true;
              }
            }
          }
        }
        if size >= 2 {
          push(regions, [ch, size, len(keys(touches))]);
        }
      }
    }
  }
  let sorted = [];
  for reg in regions {
    push(sorted, reg);
    let i = len(sorted) - 1;
    while i > 0 && isBefore(sorted[i], sorted[i - 1]) {
      let t = sorted[i];
      sorted[i] = sorted[i - 1];
      sorted[i - 1] = t;
      i = i - 1;
    }
  }
  return sorted;
}
fn isBefore(a, b) {
  if a[1] > b[1] { return true; }
  if a[1] < b[1] { return false; }
  if a[0] < b[0] { return true; }
  return false;
}
fn keys(m) {
  let ks = [];
  for k in m {
    push(ks, k);
  }
  return ks;
}
```

### words
```
// rules:
//   -9999 to 9999
//   0-19 words, tens, hundreds, thousands
//   < 100 after 100+: " and "
//   < 100 after 1000+: ", "
//   negative: "minus "
// state: build text step by step
// edges: exact zeros; negative
// trace: 630 -> "six hundred" + " and " + "thirty"
fn main(input) {
  if input == 0 { return "zero"; }
  let out = "";
  if input < 0 {
    out = "minus ";
    input = -input;
  }
  let thousands = input / 1000;
  let hundreds_part = input % 1000;
  let hundreds = hundreds_part / 100;
  let tens_ones = hundreds_part % 100;
  if thousands > 0 {
    out = out + numToWords(thousands) + " thousand";
    if hundreds > 0 || tens_ones > 0 {
      if hundreds == 0 { out = out + " and "; }
      else { out = out + ", "; }
    }
  }
  if hundreds > 0 {
    out = out + numToWords(hundreds) + " hundred";
    if tens_ones > 0 {
      out = out + " and ";
    }
  }
  if tens_ones > 0 {
    out = out + numToWords(tens_ones);
  }
  return out;
}
fn numToWords(n) {
  let ones = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  let teens = ["ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  let tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  if n < 10 { return ones[n]; }
  if n < 20 { return teens[n - 10]; }
  let t = n / 10;
  let o = n % 10;
  if o == 0 { return tens[t]; }
  return tens[t] + "-" + ones[o];
}
```

### install
```
// rules:
//   install needs depth-first
//   skip already installed
//   missing dependency or cycle: fail whole request
// state: installed = []; failed = []; visiting = {} for cycle detection
// edges: circular dependency; missing package
// trace: c=[], b=[a,e,d], a=[d], d=[] -> ask c: installed [c]; ask b: a needs d, d, a, e missing, b fails
fn main(input) {
  let needs = input["needs"];
  let ask = input["ask"];
  let installed = [];
  let failed = [];
  let done = {};
  for pkg in ask {
    if !canInstall(pkg, needs, done, installed) {
      push(failed, pkg);
    }
  }
  return {"installed": installed, "failed": failed};
}
fn canInstall(pkg, needs, done, installed) {
  if done[pkg] == true { return true; }
  let visiting = {};
  return doInstall(pkg, needs, visiting, done, installed);
}
fn doInstall(pkg, needs, visiting, done, installed) {
  if done[pkg] == true { return true; }
  if visiting[pkg] == true { return false; }
  if needs[pkg] == null { return false; }
  visiting[pkg] = true;
  let deps = needs[pkg];
  for dep in deps {
    if !doInstall(dep, needs, visiting, done, installed) {
      return false;
    }
  }
  visiting[pkg] = false;
  done[pkg] = true;
  push(installed, pkg);
  return true;
}
```

### poker
```
// rules:
//   straight flush, four, full house, flush, straight, three, two pair, pair, high
//   within kind: highest card, then first position
// state: kinds = []; best = position
// edges: ace-low straight; ties within same kind
// trace: KH6DQC6H6C -> three 6s; 4SJH JC8S8H -> two pair 8s and Js
fn main(input) {
  let kinds = [];
  for hand in input {
    push(kinds, getKind(hand));
  }
  let best = null;
  let best_rank = 10;
  for i in len(input) {
    let rank = getRank(kinds[i]);
    let hand = input[i];
    if rank < best_rank || rank == best_rank && isBetter(hand, input[best]) {
      best = i;
      best_rank = rank;
    }
  }
  return {"kinds": kinds, "best": best};
}
fn getKind(hand) {
  let ranks = "23456789TJQKA";
  let suits = "";
  let rank_counts = {};
  for card in hand {
    let r = card[0];
    let s = card[1];
    suits = suits + s;
    if rank_counts[r] == null { rank_counts[r] = 0; }
    rank_counts[r] = rank_counts[r] + 1;
  }
  let counts = [];
  for r in rank_counts {
    push(counts, rank_counts[r]);
  }
  let sorted_counts = [];
  for c in counts {
    push(sorted_counts, c);
    let i = len(sorted_counts) - 1;
    while i > 0 && sorted_counts[i] > sorted_counts[i - 1] {
      let t = sorted_counts[i];
      sorted_counts[i] = sorted_counts[i - 1];
      sorted_counts[i - 1] = t;
      i = i - 1;
    }
  }
  let is_flush = true;
  for s in suits {
    if s != suits[0] { is_flush = false; }
  }
  let is_straight = isStraight(hand);
  if is_straight && is_flush { return "straight flush"; }
  if sorted_counts[0] == 4 { return "four"; }
  if sorted_counts[0] == 3 && sorted_counts[1] == 2 { return "full house"; }
  if is_flush { return "flush"; }
  if is_straight { return "straight"; }
  if sorted_counts[0] == 3 { return "three"; }
  if sorted_counts[0] == 2 && sorted_counts[1] == 2 { return "two pair"; }
  if sorted_counts[0] == 2 { return "pair"; }
  return "high";
}
fn isStraight(hand) {
  let ranks = "23456789TJQKA";
  let rank_vals = [];
  for card in hand {
    let r = card[0];
    push(rank_vals, find(ranks, r));
  }
  let sorted = [];
  for v in rank_vals {
    push(sorted, v);
    let i = len(sorted) - 1;
    while i > 0 && sorted[i] < sorted[i - 1] {
      let t = sorted[i];
      sorted[i] = sorted[i - 1];
      sorted[i - 1] = t;
      i = i - 1;
    }
  }
  let is_seq = true;
  for i in 4 {
    if sorted[i + 1] != sorted[i] + 1 { is_seq = false; }
  }
  if is_seq { return true; }
  if sorted[0] == 0 && sorted[4] == 12 {
    return sorted[1] == 1 && sorted[2] == 2 && sorted[3] == 3;
  }
  return false;
}
fn find(s, ch) {
  for i in len(s) {
    if s[i] == ch { return i; }
  }
  return -1;
}
fn isBetter(a, b) {
  let ranks = "23456789TJQKA";
  for i in 5 {
    let ra = find(ranks, a[i]);
    let rb = find(ranks, b[i]);
    if ra > rb { return true; }
    if ra < rb { return false; }
  }
  return false;
}
fn getRank(k) {
  if k == "straight flush" { return 1; }
  if k == "four" { return 2; }
  if k == "full house" { return 3; }
  if k == "flush" { return 4; }
  if k == "straight" { return 5; }
  if k == "three" { return 6; }
  if k == "two pair" { return 7; }
  if k == "pair" { return 8; }
  return 9;
}
```

### csv
```
// rules:
//   fields separated by comma; lines by newline
//   quoted field: starts " runs to closing ", can hold commas/newlines
//   "" inside quotes: one "
//   other quotes: ordinary char
//   wrong field count or unclosed quote or non-delimiter after quote: null
// state: lines = []; field_count = count from first line
// edges: empty quoted field; quote at line end
// trace: ' 2\n 2\n""\n"q"' -> [[2],[2],[],[q]]
fn main(input) {
  let lines = [];
  let i = 0;
  let field_count = -1;
  while i < len(input) {
    let line = [];
    while i < len(input) && input[i] != "\n" {
      let ch = input[i];
      if ch == "\"" {
        let field = "";
        i = i + 1;
        while i < len(input) {
          if input[i] == "\"" {
            if i + 1 < len(input) && input[i + 1] == "\"" {
              field = field + "\"";
              i = i + 2;
            } else {
              i = i + 1;
              break;
            }
          } else {
            field = field + input[i];
            i = i + 1;
          }
        }
        if i <= len(input) {
          if i < len(input) && input[i] != "," && input[i] != "\n" { return null; }
        }
        push(line, field);
        if i < len(input) && input[i] == "," { i = i + 1; }
      } else {
        let field = "";
        while i < len(input) && input[i] != "," && input[i] != "\n" {
          if input[i] == "\"" { return null; }
          field = field + input[i];
          i = i + 1;
        }
        let trimmed = "";
        for c in field {
          if c != " " { trimmed = trimmed + c; }
        }
        push(line, trimmed);
        if i < len(input) && input[i] == "," { i = i + 1; }
      }
    }
    if field_count == -1 {
      field_count = len(line);
    } else if len(line) != field_count {
      return null;
    }
    if len(line) > 0 || i > 0 {
      push(lines, line);
    }
    if i < len(input) && input[i] == "\n" { i = i + 1; }
  }
  return lines;
}
```

### packer
```
// rules:
//   try lengths 1,2,3; pick one with most repeats covering >= 4 letters
//   ties: shorter piece wins
//   format: (piece count) for multiples; write single letters otherwise
// state: packed = ""; i = position in input
// edges: exact 4 letters; piece vs single letter
// trace: "cacabbbb" -> "ca" repeats 2x (4 letters) or "c" repeats 2x (2 letters, skip); "b" repeats 4x
fn main(input) {
  let packed = "";
  let i = 0;
  while i < len(input) {
    let best_len = 1;
    let best_count = 1;
    let best_cover = 1;
    for len in 3 {
      let piece_len = len + 1;
      if i + piece_len <= len(input) {
        let piece = "";
        for j in piece_len {
          piece = piece + input[i + j];
        }
        let count = 1;
        let pos = i + piece_len;
        while pos + piece_len <= len(input) {
          let matches = true;
          for j in piece_len {
            if input[pos + j] != piece[j] { matches = false; }
          }
          if matches {
            count = count + 1;
            pos = pos + piece_len;
          } else {
            break;
          }
        }
        let cover = count * piece_len;
        if cover >= 4 && (cover > best_cover || cover == best_cover && piece_len < best_len) {
          best_len = piece_len;
          best_count = count;
          best_cover = cover;
        }
      }
    }
    if best_cover >= 4 {
      let piece = "";
      for j in best_len {
        piece = piece + input[i + j];
      }
      packed = packed + "(" + piece + str(best_count) + ")";
      i = i + best_len * best_count;
    } else {
      packed = packed + input[i];
      i = i + 1;
    }
  }
  let saved = len(input) - len(packed);
  return {"packed": packed, "saved": saved};
}
```

### recipe
```
// rules:
//   get from store; rest: make (depth-first, alphabetical), store excess
//   missing: no rule; note count, go on
// state: store = copy; runs = {}; missing = {}
// edges: overflow in store; zero runs for root
// trace: want ash 2; ash needs dye 2 (missing 2)
fn main(input) {
  let store = {};
  for item in keys(input["store"]) {
    store[item] = input["store"][item];
  }
  let rules = input["rules"];
  let want = input["want"];
  let runs = {};
  let missing = {};
  let needed = {};
  needed[want[0]] = want[1];
  while true {
    let next_item = null;
    let sorted_items = [];
    for item in needed {
      if needed[item] > 0 { push(sorted_items, item); }
    }
    let sorted = [];
    for item in sorted_items {
      push(sorted, item);
      let i = len(sorted) - 1;
      while i > 0 && sorted[i] < sorted[i - 1] {
        let t = sorted[i];
        sorted[i] = sorted[i - 1];
        sorted[i - 1] = t;
        i = i - 1;
      }
    }
    if len(sorted) == 0 { break; }
    next_item = sorted[0];
    let n = needed[next_item];
    if store[next_item] != null && store[next_item] > 0 {
      let take = store[next_item];
      if take > n { take = n; }
      store[next_item] = store[next_item] - take;
      needed[next_item] = needed[next_item] - take;
    } else {
      if rules[next_item] == null {
        if missing[next_item] == null { missing[next_item] = 0; }
        missing[next_item] = missing[next_item] + needed[next_item];
        needed[next_item] = 0;
      } else {
        let rule = rules[next_item];
        let makes = rule["makes"];
        let from = rule["from"];
        let runs_needed = (needed[next_item] + makes - 1) / makes;
        if runs[next_item] == null { runs[next_item] = 0; }
        runs[next_item] = runs[next_item] + runs_needed;
        for dep in from {
          if needed[dep] == null { needed[dep] = 0; }
          needed[dep] = needed[dep] + from[dep] * runs_needed;
        }
        let made = makes * runs_needed;
        needed[next_item] = needed[next_item] - made;
        if store[next_item] == null { store[next_item] = 0; }
        store[next_item] = store[next_item] + made;
      }
    }
  }
  return {"runs": runs, "missing": missing};
}
fn keys(m) {
  let ks = [];
  for k in m { push(ks, k); }
  return ks;
}
```

### shifts
```
// rules:
//   22:00-06:00 is night
//   > 6 hours: first 30 min unpaid
//   paid min: 1 normally, 2 at night
//   > 8 paid hours: each min after 480 earns +1 more
// state: pay = []; total_paid = 0 (minutes)
// edges: shift crossing midnight; exactly 6 hours
// trace: 22:45-17:00 (18:15 duration, midnight cross); night 22:45-23:59 (1:15) + 00:00-06:00 (6:00) = 7:15
fn main(input) {
  let pay_list = [];
  let total_paid = 0;
  for shift in input {
    let start = shift[0];
    let end = shift[1];
    let start_min = timeToMin(start);
    let end_min = timeToMin(end);
    if end_min <= start_min { end_min = end_min + 24 * 60; }
    let duration = end_min - start_min;
    let unpaid = 0;
    if duration > 6 * 60 { unpaid = 30; }
    let paid = duration - unpaid;
    let night_paid = 0;
    let day_paid = 0;
    let pos = start_min;
    while pos < end_min {
      let hour = (pos / 60) % 24;
      let is_night = hour >= 22 || hour < 6;
      let next_hour = ((hour + 1) % 24) * 60;
      if pos % 60 != 0 { next_hour = next_hour + 60 - pos % 60; }
      else { next_hour = (hour + 1) % 24 * 60; }
      if next_hour > end_min { next_hour = end_min; }
      if pos % 60 == 0 && next_hour >= pos + 60 {
        if is_night { night_paid = night_paid + 60; }
        else { day_paid = day_paid + 60; }
        pos = pos + 60;
      } else {
        pos = next_hour;
      }
    }
    let p = day_paid + night_paid * 2;
    if paid > 8 * 60 {
      let extra = paid - 8 * 60;
      p = p + extra;
    }
    push(pay_list, p);
    total_paid = total_paid + paid;
  }
  let hours = total_paid / 60;
  let mins = total_paid % 60;
  return {"pay": pay_list, "total": str(hours) + ":" + pad(mins, 2)};
}
fn timeToMin(t) {
  let parts = split(t, ":");
  return int(parts[0]) * 60 + int(parts[1]);
}
fn split(s, sep) {
  let out = [];
  let cur = "";
  for c in s {
    if c == sep { push(out, cur); cur = ""; } else { cur = cur + c; }
  }
  push(out, cur);
  return out;
}
fn pad(n, w) {
  let s = str(n);
  while len(s) < w { s = "0" + s; }
  return s;
}
```