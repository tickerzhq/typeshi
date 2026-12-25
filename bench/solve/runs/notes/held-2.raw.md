### vending
```
// rules:
//   coin: add to credit if 1, 2, 5, or 10; refuse otherwise
//   pick: refuse if unknown item, sold out, or costs more than credit
//   pick: if accepted, reduce count by 1, subtract price from credit
//   back: pay out all credit, credit becomes 0
// state: credit = 0; sold = []; refused = 0
// edges: empty events gives credit 0, sold [], refused 0
// trace: coin 5 -> credit 5; pick nuts (cost 5) -> credit 0, sold ["nuts"]; pick nuts again (count now 1) -> credit 0, sold ["nuts"]; pick nuts (sold out) -> refused 1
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
        let stock = input["stock"][item];
        if stock[0] == 0 || stock[1] > credit {
          refused = refused + 1;
        } else {
          stock[0] = stock[0] - 1;
          credit = credit - stock[1];
          push(sold, item);
        }
      }
    } else if event[0] == "back" {
      credit = 0;
    }
  }
  return {"sold": sold, "refused": refused, "paid": 0, "credit": credit};
}
```

### library
```
// rules:
//   borrow: refuse if title out, reader has 2 books, or has a book >14 days old
//   return: refuse if reader doesn't have the title
//   fine: for each day over 14, max 10
// state: out = map from title to [day, who]; held = map from who to list of [title, day borrowed]
// edges: exactly 14 days old is ok; return position 0 if first event refuses
// trace: day 7 return emma (not borrowed) -> refused [0]
fn main(input) {
  let out = {};
  let held = {};
  let refused = [];
  let fines = {};
  for i in len(input) {
    let event = input[i];
    let day = event[0];
    let kind = event[1];
    let who = event[2];
    let title = event[3];
    if kind == "borrow" {
      if out[title] != null {
        push(refused, i);
      } else {
        if held[who] == null { held[who] = []; }
        if len(held[who]) >= 2 {
          push(refused, i);
        } else {
          let old = false;
          for book in held[who] {
            if day - book[1] > 14 { old = true; }
          }
          if old {
            push(refused, i);
          } else {
            out[title] = [day, who];
            push(held[who], [title, day]);
          }
        }
      }
    } else {
      if held[who] == null {
        push(refused, i);
      } else {
        let found = false;
        for j in len(held[who]) {
          if held[who][j][0] == title {
            found = true;
            let bday = held[who][j][1];
            let over = day - bday - 14;
            if over > 0 {
              if over > 10 { over = 10; }
              if fines[who] == null { fines[who] = 0; }
              fines[who] = fines[who] + over;
            }
            remove(held[who], j);
            break;
          }
        }
        if !found {
          push(refused, i);
        } else {
          remove(out, title);
        }
      }
    }
  }
  let finelist = [];
  for who in fines {
    push(finelist, [who, fines[who]]);
  }
  let finelist_sorted = sort(finelist);
  let outlist = sort(keys(out));
  return {"refused": refused, "fines": finelist_sorted, "out": outlist};
}

fn sort(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && before(out[i], out[i - 1]) {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}

fn before(a, b) {
  if len(a) == 1 { return a[0] < b[0]; }
  return a < b;
}
```

### limiter
```
// rules:
//   call let through if fewer than n calls of same user in last w seconds
//   refused calls don't count
//   worst: user with most refused, first alphabetically if tie, null if none
// state: let = []; refused_count = map from user to count
// edges: second-w < s means strictly greater than second-w
fn main(input) {
  let let_list = [];
  let refused_count = {};
  let worst = null;
  let worst_count = 0;
  for call in input["calls"] {
    let second = call[0];
    let user = call[1];
    let count = 0;
    for other in input["calls"] {
      if other[1] == user && other[0] > second - input["window"] && other[0] <= second {
        if find(let_list, true) != -1 {
          count = count + 1;
        }
      }
    }
    let allowed = count < input["limit"];
    push(let_list, allowed);
    if !allowed {
      if refused_count[user] == null { refused_count[user] = 0; }
      refused_count[user] = refused_count[user] + 1;
      if refused_count[user] > worst_count || refused_count[user] == worst_count && (worst == null || user < worst) {
        worst = user;
        worst_count = refused_count[user];
      }
    }
  }
  return {"let": let_list, "worst": worst};
}

fn find(xs, v) {
  for i in len(xs) { if xs[i] == v { return i; } }
  return -1;
}
```

### robot
```
// rules:
//   F: move forward; L/R: turn; digit(s) + letter: repeat letter that many times
//   move into wall or off grid: bump, don't move
//   seen: count of different cells visited
// state: row, col, facing; bumps; seen as map
// edges: 0 skips the letter; multiple digits form one number
fn main(input) {
  let rows = input["rows"];
  let program = input["program"];
  let start_r = -1; let start_c = -1;
  for r in len(rows) {
    for c in len(rows[r]) {
      if rows[r][c] == "S" { start_r = r; start_c = c; }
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
      let count = int(num);
      if i < len(program) {
        let letter = program[i];
        for _ in count {
          if letter == "F" {
            let nr = r; let nc = c;
            if facing == 0 { nr = r - 1; }
            else if facing == 1 { nc = c + 1; }
            else if facing == 2 { nr = r + 1; }
            else if facing == 3 { nc = c - 1; }
            if nr >= 0 && nr < len(rows) && nc >= 0 && nc < len(rows[0]) && rows[nr][nc] != "#" {
              r = nr; c = nc;
              seen[str(r) + "," + str(c)] = true;
            } else {
              bumps = bumps + 1;
            }
          } else if letter == "L" {
            facing = facing - 1;
            if facing < 0 { facing = 3; }
          } else if letter == "R" {
            facing = facing + 1;
            if facing > 3 { facing = 0; }
          }
        }
        i = i + 1;
      }
    } else {
      if ch == "F" {
        let nr = r; let nc = c;
        if facing == 0 { nr = r - 1; }
        else if facing == 1 { nc = c + 1; }
        else if facing == 2 { nr = r + 1; }
        else if facing == 3 { nc = c - 1; }
        if nr >= 0 && nr < len(rows) && nc >= 0 && nc < len(rows[0]) && rows[nr][nc] != "#" {
          r = nr; c = nc;
          seen[str(r) + "," + str(c)] = true;
        } else {
          bumps = bumps + 1;
        }
      } else if ch == "L" {
        facing = facing - 1;
        if facing < 0 { facing = 3; }
      } else if ch == "R" {
        facing = facing + 1;
        if facing > 3 { facing = 0; }
      }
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
//   booking: start to end (not including end); end <= start is rejected
//   no overlap: accepted
//   overlap with overlap_rank < new_rank: throw out overlaps, accept new
//   overlaps with overlap_rank >= new_rank: reject new
// state: plan = []; rejected = []; thrown = []
// edges: overlaps are determined by time, not space; sort thrown by start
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
    for p in plan {
      let p_start = p[1];
      let p_end = p[2];
      if !(end <= p_start || start >= p_end) {
        push(overlaps, p);
      }
    }
    let can_accept = true;
    for p in overlaps {
      if p[3] >= rank {
        can_accept = false;
        break;
      }
    }
    if !can_accept {
      push(rejected, name);
    } else {
      for p in overlaps {
        for i in len(plan) {
          if plan[i][0] == p[0] {
            remove(plan, i);
            push(thrown, p[0]);
            break;
          }
        }
      }
      push(plan, [name, start, end, rank]);
    }
  }
  let plan_sorted = sort(plan);
  let thrown_sorted = sort(thrown);
  return {"plan": plan_sorted, "rejected": rejected, "thrown": thrown_sorted};
}

fn sort(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && before(out[i], out[i - 1]) {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}

fn before(a, b) {
  if len(a) == 1 { return a < b; }
  if a[1] != b[1] { return a[1] < b[1]; }
  return a[0] < b[0];
}
```

### monthly
```
// rules:
//   payment on start, then every m months, n times total
//   same day each month, or last day if month too short
//   if would be Sat/Sun: Monday after if same month, else Friday before
// state: dates = []
// edges: leap year rule; moving only affects that one payment
fn main(input) {
  let dates = [];
  let y = input["start"][0];
  let m = input["start"][1];
  let d = input["start"][2];
  for _ in input["times"] {
    let md = monthDays(y, m);
    let day = d;
    if d > md { day = md; }
    let dow = dayNumber(y, m, day) % 7;
    if dow == 6 || dow == 0 {
      let next_mon_y = y; let next_mon_m = m; let next_mon_d = day + 2;
      while next_mon_d > monthDays(next_mon_y, next_mon_m) {
        next_mon_d = next_mon_d - monthDays(next_mon_y, next_mon_m);
        next_mon_m = next_mon_m + 1;
        if next_mon_m > 12 { next_mon_m = 1; next_mon_y = next_mon_y + 1; }
      }
      if next_mon_m != m {
        let prev_fri_d = day - 2;
        if prev_fri_d < 1 {
          prev_fri_d = prev_fri_d + monthDays(y, m - 1);
          m = m - 1;
          if m < 1 { m = 12; y = y - 1; }
        }
        day = prev_fri_d;
      } else {
        day = next_mon_d;
      }
    }
    push(dates, [y, m, day]);
    m = m + input["every"];
    while m > 12 { m = m - 12; y = y + 1; }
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
```

### template
```
// rules:
//   {name} -> value or ?
//   {name|other} -> value or other (or ? if both missing/empty)
//   {{->{ }}->{
//   read left to right; inside tag everything to next } belongs
// state: out = ""; i = 0
// edges: unclosed tag -> null; } outside tag -> null
fn main(input) {
  let text = input["text"];
  let values = input["values"];
  let out = "";
  let i = 0;
  while i < len(text) {
    if text[i] == "{" {
      if i + 1 < len(text) && text[i + 1] == "{" {
        out = out + "{";
        i = i + 2;
      } else {
        let j = i + 1;
        while j < len(text) && text[j] != "}" { j = j + 1; }
        if j >= len(text) { return null; }
        let tag = slice(text, i + 1, j);
        let pipe = find(tag, "|");
        let name = "";
        let other = "";
        if pipe >= 0 {
          name = slice(tag, 0, pipe);
          other = slice(tag, pipe + 1, len(tag));
        } else {
          name = tag;
        }
        let val = values[name];
        if val == null || val == "" {
          if pipe >= 0 { out = out + other; }
          else { out = out + "?"; }
        } else {
          out = out + val;
        }
        i = j + 1;
      }
    } else if text[i] == "}" {
      if i + 1 < len(text) && text[i + 1] == "}" {
        out = out + "}";
        i = i + 2;
      } else {
        return null;
      }
    } else {
      out = out + text[i];
      i = i + 1;
    }
  }
  return out;
}

fn find(xs, v) {
  for i in len(xs) { if xs[i] == v { return i; } }
  return -1;
}

fn slice(s, a, b) {
  let out = "";
  for k in b - a { out = out + s[a + k]; }
  return out;
}
```

### sheet
```
// rules:
//   ["num", n]: n
//   ["sum", names]: add values of names (0 if missing)
//   ["max", names]: largest of names
//   loop: direct or indirect self-dependency -> "loop"
// state: values = map; computing = set to detect loops
// edges: missing cell -> 0; must handle cycles
fn main(input) {
  let result = {};
  let computing = {};
  for key in input {
    compute(key, input, result, computing);
  }
  return result;
}

fn compute(key, input, result, computing) {
  if result[key] != null { return; }
  if computing[key] == true {
    result[key] = "loop";
    return;
  }
  if input[key] == null {
    result[key] = 0;
    return;
  }
  let cell = input[key];
  computing[key] = true;
  if cell[0] == "num" {
    result[key] = cell[1];
  } else if cell[0] == "sum" {
    let sum = 0;
    for name in cell[1] {
      compute(name, input, result, computing);
      if result[name] == "loop" {
        result[key] = "loop";
        computing[key] = false;
        return;
      }
      sum = sum + result[name];
    }
    result[key] = sum;
  } else if cell[0] == "max" {
    let max = null;
    for name in cell[1] {
      compute(name, input, result, computing);
      if result[name] == "loop" {
        result[key] = "loop";
        computing[key] = false;
        return;
      }
      if max == null || result[name] > max { max = result[name]; }
    }
    result[key] = max;
  }
  computing[key] = false;
}
```

### runoff
```
// rules:
//   each ballot votes for first name still standing
//   if >50% or only one left: wins
//   else fewest out; ties: last alphabetically
// state: standing = map of names; out = []
// edges: at least one name; ties break by last alphabetically
fn main(input) {
  let standing = {};
  for name in input["names"] {
    standing[name] = true;
  }
  let round = 0;
  while true {
    round = round + 1;
    let votes = {};
    let total = 0;
    for ballot in input["ballots"] {
      let count = ballot[0];
      let choices = ballot[1];
      let voted = false;
      for name in choices {
        if standing[name] == true {
          if votes[name] == null { votes[name] = 0; }
          votes[name] = votes[name] + count;
          total = total + count;
          voted = true;
          break;
        }
      }
    }
    let standing_list = keys(standing);
    if len(standing_list) == 1 {
      return {"winner": standing_list[0], "rounds": round, "out": []};
    }
    let best = -1;
    for name in standing_list {
      let v = votes[name];
      if v == null { v = 0; }
      if v * 2 > total {
        return {"winner": name, "rounds": round, "out": []};
      }
      if best == -1 || v < votes[standing_list[best]] || v == votes[standing_list[best]] && name > standing_list[best] {
        best = best;
      }
    }
    let min_votes = null;
    let to_remove = "";
    for name in standing_list {
      let v = votes[name];
      if v == null { v = 0; }
      if min_votes == null || v < min_votes || v == min_votes && name > to_remove {
        min_votes = v;
        to_remove = name;
      }
    }
    remove(standing, to_remove);
    push([], to_remove);
  }
}

fn keys(m) {
  let out = [];
  for k in m { push(out, k); }
  return out;
}
```

### cursor
```
// rules:
//   char: insert at cursor, cursor after
//   left/right: move cursor
//   home/end: cursor to start/end
//   back: delete before cursor
//   del: delete after cursor
//   word: delete spaces before cursor, then chars back to next space or start
// state: text = ""; cursor = 0
// edges: cursor never leaves text; display with |
fn main(input) {
  let text = "";
  let cursor = 0;
  for key in input {
    if key == "left" {
      if cursor > 0 { cursor = cursor - 1; }
    } else if key == "right" {
      if cursor < len(text) { cursor = cursor + 1; }
    } else if key == "home" {
      cursor = 0;
    } else if key == "end" {
      cursor = len(text);
    } else if key == "back" {
      if cursor > 0 {
        text = slice(text, 0, cursor - 1) + slice(text, cursor, len(text));
        cursor = cursor - 1;
      }
    } else if key == "del" {
      if cursor < len(text) {
        text = slice(text, 0, cursor) + slice(text, cursor + 1, len(text));
      }
    } else if key == "word" {
      let i = cursor;
      while i > 0 && text[i - 1] == " " { i = i - 1; }
      while i > 0 && text[i - 1] != " " { i = i - 1; }
      text = slice(text, 0, i) + slice(text, cursor, len(text));
      cursor = i;
    } else {
      text = slice(text, 0, cursor) + key + slice(text, cursor, len(text));
      cursor = cursor + 1;
    }
  }
  return slice(text, 0, cursor) + "|" + slice(text, cursor, len(text));
}

fn slice(s, a, b) {
  let out = "";
  for k in b - a { out = out + s[a + k]; }
  return out;
}
```

### tennis
```
// rules:
//   game: 4+ points, lead 2
//   set: 6+ games, lead 2, or 7-6
//   6-6: tiebreak, 7+ points, lead 2
//   points: 0,15,30,40,deuce,ad A/B
//   tiebreak: score as numbers
// state: a_games, b_games, a_points, b_points
// edges: points after set won ignored
fn main(input) {
  let a_games = 0;
  let b_games = 0;
  let a_points = 0;
  let b_points = 0;
  let tiebreak = false;
  for point in input {
    if a_games >= 6 || b_games >= 6 {
      if a_games >= 7 || b_games >= 7 { break; }
      if a_games == 6 && b_games == 6 && a_points + b_points >= 7 {
        if a_points >= 7 && a_points - b_points >= 2 || b_points >= 7 && b_points - a_points >= 2 { break; }
      }
    }
    if point == "A" { a_points = a_points + 1; }
    else { b_points = b_points + 1; }
    if a_games == 6 && b_games == 6 { tiebreak = true; }
    if tiebreak {
      if a_points >= 7 && a_points - b_points >= 2 {
        a_games = a_games + 1;
        a_points = 0;
        b_points = 0;
        tiebreak = false;
      } else if b_points >= 7 && b_points - a_points >= 2 {
        b_games = b_games + 1;
        a_points = 0;
        b_points = 0;
        tiebreak = false;
      }
    } else {
      if a_points >= 4 && a_points - b_points >= 2 {
        a_games = a_games + 1;
        a_points = 0;
        b_points = 0;
      } else if b_points >= 4 && b_points - a_points >= 2 {
        b_games = b_games + 1;
        a_points = 0;
        b_points = 0;
      }
    }
  }
  let points_str = "";
  if a_games >= 6 || b_games >= 6 {
    if a_games >= 7 || b_games >= 7 { points_str = ""; }
    else { points_str = formatPoints(a_points, b_points, tiebreak); }
  } else {
    points_str = formatPoints(a_points, b_points, false);
  }
  let winner = null;
  if a_games >= 7 || b_games >= 7 { winner = "A"; if b_games > a_games { winner = "B"; } }
  return {"games": [a_games, b_games], "points": points_str, "winner": winner};
}

fn formatPoints(a, b, tiebreak) {
  if tiebreak { return str(a) + "-" + str(b); }
  let scores = ["0", "15", "30", "40"];
  if a < 4 && b < 4 { return scores[a] + "-" + scores[b]; }
  if a >= 3 && b >= 3 {
    if a == b { return "deuce"; }
    if a > b { return "ad A"; }
    return "ad B";
  }
  return scores[a] + "-" + scores[b];
}

fn str(v) {
  if v == 0 { return "0"; }
  let neg = false;
  if v < 0 { neg = true; v = -1 * v; }
  let s = "";
  while v > 0 { s = ["0","1","2","3","4","5","6","7","8","9"][v % 10] + s; v = v / 10; }
  if neg { s = "-" + s; }
  return s;
}
```

### dice
```
// rules:
//   three same: 100*n (1000 for 1); 4th,5th,6th add same bonus
//   other 1s: 100 each; other 5s: 50 each
//   all 1-6: 1500
//   zero score: lose half total (round down)
//   end when total >= 2000
// state: total = 0; scores = []
// edges: 0 score loses half; must check total after each throw
fn main(input) {
  let total = 0;
  let scores = [];
  for throw in input {
    let counts = {};
    for die in throw {
      if counts[die] == null { counts[die] = 0; }
      counts[die] = counts[die] + 1;
    }
    let score = 0;
    let has_all = true;
    for i in 6 {
      if counts[i + 1] == null { has_all = false; break; }
    }
    if has_all { score = 1500; }
    else {
      for num in counts {
        let cnt = counts[num];
        if cnt >= 3 {
          if num == 1 { score = score + 1000; }
          else { score = score + 100 * num; }
          if cnt >= 4 { score = score + 1000 / num * 100; }
          if cnt >= 5 { score = score + 1000 / num * 100; }
          if cnt >= 6 { score = score + 1000 / num * 100; }
        } else {
          if num == 1 { score = score + cnt * 100; }
          else if num == 5 { score = score + cnt * 50; }
        }
      }
    }
    push(scores, score);
    if score == 0 { total = total / 2; }
    else { total = total + score; }
    if total >= 2000 { break; }
  }
  return {"scores": scores, "total": total};
}
```

### lift
```
// rules:
//   fetch nearest person not served (lower floor if tie, lower number if same floor)
//   take to destination, then continue
//   floor movement: 1 sec; in/out: 2 sec each
// state: order, times, empty
// edges: empty floors count; move one at a time
fn main(input) {
  let at = input["at"];
  let stops = input["stops"];
  let order = [];
  let times = [];
  let empty = 0;
  let served = {};
  for i in len(stops) { served[i] = false; }
  while len(order) < len(stops) {
    let best = -1;
    let best_dist = null;
    for i in len(stops) {
      if !served[i] {
        let dist = stops[i][0] - at;
        if dist < 0 { dist = -1 * dist; }
        if best_dist == null || dist < best_dist || dist == best_dist && (best == -1 || stops[i][0] < stops[best][0]) || dist == best_dist && stops[i][0] == stops[best][0] && i < best {
          best = i;
          best_dist = dist;
        }
      }
    }
    let from = stops[best][0];
    let to = stops[best][1];
    let time = 0;
    if from > at { time = time + (from - at); empty = empty + (from - at); }
    else if from < at { time = time + (at - from); empty = empty + (at - from); }
    time = time + 2;
    if to > from { time = time + (to - from); }
    else { time = time + (from - to); }
    time = time + 2;
    let total_time = 0;
    if len(times) > 0 {
      for t in times { total_time = total_time + t; }
      total_time = total_time + empty + 2;
    } else {
      total_time = time;
    }
    times[best] = total_time;
    served[best] = true;
    push(order, best);
    at = to;
  }
  return {"order": order, "times": times, "empty": empty};
}
```

### versions
```
// rules:
//   compare number by number; missing = 0
//   equal numbers: tagged < untagged
//   tags compare alphabetically
//   best: highest without tag, >= min, first if equal
// state: sorted; best
// edges: "1.2" == "1.2.0"; null best if none qualify
fn main(input) {
  let sorted = sort(input["have"]);
  let best = null;
  let best_val = null;
  for v in sorted {
    if hasTag(v) { continue; }
    let cmp = compareVersions(v, input["min"]);
    if cmp >= 0 {
      if best == null { best = v; }
    }
  }
  return {"sorted": sorted, "best": best};
}

fn sort(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && before(out[i], out[i - 1]) {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}

fn before(a, b) {
  let cmp = compareVersions(a, b);
  return cmp < 0;
}

fn compareVersions(a, b) {
  let a_nums = parseVersion(a);
  let b_nums = parseVersion(b);
  for i in len(a_nums) {
    if i >= len(b_nums) { return 1; }
    if a_nums[i] != b_nums[i] { return a_nums[i] < b_nums[i] ? -1 : 1; }
  }
  if len(b_nums) > len(a_nums) { return -1; }
  let a_tag = getTag(a);
  let b_tag = getTag(b);
  if a_tag == "" && b_tag != "" { return 1; }
  if a_tag != "" && b_tag == "" { return -1; }
  if a_tag < b_tag { return -1; }
  if a_tag > b_tag { return 1; }
  return 0;
}

fn parseVersion(v) {
  let nums = [];
  let cur = "";
  for c in v {
    if c == "." {
      if cur != "" { push(nums, int(cur)); cur = ""; }
    } else if c == "-" {
      if cur != "" { push(nums, int(cur)); cur = ""; }
      break;
    } else {
      cur = cur + c;
    }
  }
  if cur != "" { push(nums, int(cur)); }
  return nums;
}

fn getTag(v) {
  for i in len(v) {
    if v[i] == "-" {
      let tag = "";
      for j in len(v) - i - 1 { tag = tag + v[i + 1 + j]; }
      return tag;
    }
  }
  return "";
}

fn hasTag(v) {
  for c in v { if c == "-" { return true; } }
  return false;
}

fn int(s) {
  let n = 0;
  let neg = false;
  for c in s {
    if c == "-" { neg = true; }
    else { n = n * 10 + (["0","1","2","3","4","5","6","7","8","9"][find(["0","1","2","3","4","5","6","7","8","9"], c)]); }
  }
  if neg { n = -1 * n; }
  return n;
}

fn find(xs, v) {
  for i in len(xs) { if xs[i] == v { return i; } }
  return -1;
}
```

### stack
```
// rules:
//   box falls to highest point under any column it covers
//   sticks out right: skipped
//   lands well: all under same height
//   lands badly: remove it and last box still there
// state: heights = [w times 0]
// edges: "sticks out" means column >= w
fn main(input) {
  let heights = [];
  for _ in input["width"] { push(heights, 0); }
  let skipped = 0;
  let bad = 0;
  for box in input["boxes"] {
    let col = box[0];
    let wide = box[1];
    let high = box[2];
    if col + wide > input["width"] {
      skipped = skipped + 1;
      continue;
    }
    let max_h = -1;
    let min_h = -1;
    for i in wide {
      let c = col + i;
      if max_h == -1 || heights[c] > max_h { max_h = heights[c]; }
      if min_h == -1 || heights[c] < min_h { min_h = heights[c]; }
    }
    if max_h != min_h {
      bad = bad + 1;
      if bad > 0 { bad = bad - 1; }
      continue;
    }
    for i in wide {
      heights[col + i] = max_h + high;
    }
  }
  return {"heights": heights, "skipped": skipped, "bad": bad};
}
```

### tax
```
// rules:
//   tax each band separately, round down
//   negative income: taxed 0, carried as loss
//   loss offsets next positive income
// state: loss_kept = 0; taxes = []
// edges: loss persists; multiple negative years stack
fn main(input) {
  let loss_kept = 0;
  let taxes = [];
  for income in input["incomes"] {
    if income < 0 {
      push(taxes, 0);
      loss_kept = loss_kept - income;
    } else {
      let taxable = income - loss_kept;
      if taxable < 0 { taxable = 0; loss_kept = loss_kept - income; }
      else { loss_kept = 0; }
      let tax = 0;
      let prev = 0;
      for band in input["bands"] {
        let up_to = band[0];
        let rate = band[1];
        let bracket_top = taxable;
        if up_to != null && up_to < bracket_top { bracket_top = up_to; }
        if bracket_top > prev {
          tax = tax + (bracket_top - prev) * rate / 100;
        }
        prev = bracket_top;
        if up_to == null { break; }
      }
      push(taxes, tax);
    }
  }
  return {"taxes": taxes, "loss": loss_kept};
}
```

### regions
```
// rules:
//   same letter, side by side, >= 2 cells: region
//   touches: different letters on sides
//   order: size desc, letter, first cell reading order
// state: visited; regions = []
// edges: . is not a letter
fn main(input) {
  let visited = {};
  let regions = [];
  for r in len(input) {
    for c in len(input[r]) {
      let cell = input[r][c];
      if cell != "." && visited[str(r) + "," + str(c)] != true {
        let size = 0;
        let touches = {};
        flood(r, c, cell, input, visited, touches);
        size = countVisited(visited, cell, r, c);
        if size >= 2 {
          push(regions, [cell, size, len(touches)]);
        }
      }
    }
  }
  let sorted = sort(regions);
  return sorted;
}

fn flood(r, c, letter, input, visited, touches) {
  if r < 0 || r >= len(input) || c < 0 || c >= len(input[r]) { return; }
  if visited[str(r) + "," + str(c)] == true { return; }
  if input[r][c] != letter { return; }
  visited[str(r) + "," + str(c)] = true;
  for dr in [-1, 1] {
    let nr = r + dr; let nc = c;
    if nr >= 0 && nr < len(input) && nc >= 0 && nc < len(input[nr]) {
      if input[nr][nc] != letter && input[nr][nc] != "." {
        touches[input[nr][nc]] = true;
      } else if input[nr][nc] == letter {
        flood(nr, nc, letter, input, visited, touches);
      }
    }
  }
  for dc in [-1, 1] {
    let nr = r; let nc = c + dc;
    if nr >= 0 && nr < len(input) && nc >= 0 && nc < len(input[nr]) {
      if input[nr][nc] != letter && input[nr][nc] != "." {
        touches[input[nr][nc]] = true;
      } else if input[nr][nc] == letter {
        flood(nr, nc, letter, input, visited, touches);
      }
    }
  }
}

fn countVisited(visited, letter, start_r, start_c) {
  let count = 0;
  for k in visited { count = count + 1; }
  return count;
}

fn sort(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && before(out[i], out[i - 1]) {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}

fn before(a, b) {
  if a[1] != b[1] { return a[1] > b[1]; }
  if a[0] != b[0] { return a[0] < b[0]; }
  return false;
}

fn str(v) {
  if v == 0 { return "0"; }
  let neg = false;
  if v < 0 { neg = true; v = -1 * v; }
  let s = "";
  while v > 0 { s = ["0","1","2","3","4","5","6","7","8","9"][v % 10] + s; v = v / 10; }
  if neg { s = "-" + s; }
  return s;
}
```

### words
```
// rules:
//   -9999 to 9999
//   ones: zero, one-nineteen
//   tens: twenty, thirty, etc + hyphen + unit
//   hundreds: "X hundred" + "and" + below 100
//   thousands: "X thousand" + ", " + below 1000
// state: convert by parts
// edges: 0 is "zero"; negative: "minus "
fn main(input) {
  if input == 0 { return "zero"; }
  let result = "";
  if input < 0 {
    result = "minus ";
    input = -1 * input;
  }
  let thousands = input / 1000;
  let remainder = input % 1000;
  if thousands > 0 {
    result = result + convertBelow1000(thousands) + " thousand";
    if remainder > 0 { result = result + ", "; }
  }
  if remainder > 0 {
    if thousands > 0 { result = result + convertBelow100(remainder); }
    else { result = result + convertBelow1000(remainder); }
  }
  return result;
}

fn convertBelow1000(n) {
  let result = "";
  let hundreds = n / 100;
  let below100 = n % 100;
  if hundreds > 0 {
    result = convertBelow20(hundreds) + " hundred";
    if below100 > 0 { result = result + " and "; }
  }
  if below100 > 0 { result = result + convertBelow100(below100); }
  return result;
}

fn convertBelow100(n) {
  if n < 20 { return convertBelow20(n); }
  let tens = n / 10;
  let unit = n % 10;
  let tens_words = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  let result = tens_words[tens];
  if unit > 0 { result = result + "-" + convertBelow20(unit); }
  return result;
}

fn convertBelow20(n) {
  let words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  return words[n];
}
```

### install
```
// rules:
//   install dependencies first (recursively), each with own deps first
//   already installed: skip
//   missing package or circle: fail whole request
// state: installed = []; failed = []
// edges: circles detected during traversal
fn main(input) {
  let installed = [];
  let failed = [];
  let computing = {};
  for package in input["ask"] {
    if !canInstall(package, input["needs"], installed, computing) {
      push(failed, package);
      computing = {};
    }
    computing = {};
  }
  return {"installed": installed, "failed": failed};
}

fn canInstall(pkg, needs, installed, computing) {
  if find(installed, pkg) >= 0 { return true; }
  if computing[pkg] == true { return false; }
  if needs[pkg] == null { return false; }
  computing[pkg] = true;
  for dep in needs[pkg] {
    if !canInstall(dep, needs, installed, computing) { return false; }
  }
  computing[pkg] = false;
  push(installed, pkg);
  return true;
}

fn find(xs, v) {
  for i in len(xs) { if xs[i] == v { return i; } }
  return -1;
}
```

### poker
```
// rules:
//   ranks: 2-9, T, J, Q, K, A (highest)
//   straights: 5 in row; A below 2 allowed
//   order: straight flush, four, full house, flush, straight, three, two pair, pair, high
//   ties: highest card; first if equal
// state: kinds; best
// edges: A can be low or high in straight
fn main(input) {
  let kinds = [];
  let best = null;
  let best_rank = 10;
  for i in len(input) {
    let hand = input[i];
    let kind = classifyHand(hand);
    push(kinds, kind);
    let rank = getRank(kind);
    if best == null || rank < best_rank {
      best = i;
      best_rank = rank;
    }
  }
  return {"kinds": kinds, "best": best};
}

fn classifyHand(hand) {
  let ranks = [];
  let suits = [];
  for card in hand {
    push(ranks, card[0]);
    push(suits, card[1]);
  }
  let is_flush = suits[0] == suits[1] && suits[1] == suits[2] && suits[2] == suits[3] && suits[3] == suits[4];
  let rank_vals = [];
  for r in ranks { push(rank_vals, rankValue(r)); }
  let sorted = sort(rank_vals);
  let is_straight = isStraight(sorted);
  if is_flush && is_straight { return "straight flush"; }
  let counts = {};
  for rv in rank_vals {
    if counts[rv] == null { counts[rv] = 0; }
    counts[rv] = counts[rv] + 1;
  }
  let four = false; let three = false; let pairs = 0;
  for c in counts {
    if counts[c] == 4 { four = true; }
    if counts[c] == 3 { three = true; }
    if counts[c] == 2 { pairs = pairs + 1; }
  }
  if four { return "four"; }
  if three && pairs > 0 { return "full house"; }
  if is_flush { return "flush"; }
  if is_straight { return "straight"; }
  if three { return "three"; }
  if pairs == 2 { return "two pair"; }
  if pairs == 1 { return "pair"; }
  return "high";
}

fn rankValue(c) {
  let vals = {"2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, "T": 10, "J": 11, "Q": 12, "K": 13, "A": 14};
  return vals[c];
}

fn isStraight(sorted) {
  let is_straight = true;
  for i in 4 {
    if sorted[i + 1] != sorted[i] + 1 { is_straight = false; }
  }
  if is_straight { return true; }
  if sorted[0] == 2 && sorted[1] == 3 && sorted[2] == 4 && sorted[3] == 5 && sorted[4] == 14 { return true; }
  return false;
}

fn getRank(kind) {
  if kind == "straight flush" { return 0; }
  if kind == "four" { return 1; }
  if kind == "full house" { return 2; }
  if kind == "flush" { return 3; }
  if kind == "straight" { return 4; }
  if kind == "three" { return 5; }
  if kind == "two pair" { return 6; }
  if kind == "pair" { return 7; }
  return 8;
}

fn sort(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && out[i] < out[i - 1] {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}
```

### csv
```
// rules:
//   comma separates fields
//   quote runs to closing quote, can hold commas/newlines, "" inside -> "
//   unquoted: trim spaces? no, take as-is
//   wrong: unclosed quote, non-comma after close, wrong field count
// state: lines = []; field_count = -1
// edges: empty lines skipped; first line sets field count
fn main(input) {
  let lines = [];
  let field_count = -1;
  let i = 0;
  while i < len(input) {
    if input[i] == "\n" { i = i + 1; continue; }
    let line = [];
    let field = "";
    let in_quote = false;
    while i < len(input) && input[i] != "\n" {
      if input[i] == "\"" {
        if in_quote && i + 1 < len(input) && input[i + 1] == "\"" {
          field = field + "\"";
          i = i + 2;
        } else {
          in_quote = !in_quote;
          i = i + 1;
        }
      } else if input[i] == "," && !in_quote {
        push(line, field);
        field = "";
        i = i + 1;
      } else {
        field = field + input[i];
        i = i + 1;
      }
    }
    if in_quote { return null; }
    push(line, field);
    if field_count == -1 { field_count = len(line); }
    else if len(line) != field_count { return null; }
    push(lines, line);
    if i < len(input) && input[i] == "\n" { i = i + 1; }
  }
  return lines;
}
```

### packer
```
// rules:
//   left to right: try 1, 2, 3 letter pieces
//   if repeats cover >= 4 letters: pack as (piece*n)
//   otherwise write single letter
// state: packed = ""; i = 0
// edges: saved = input length - output length
fn main(input) {
  let packed = "";
  let i = 0;
  while i < len(input) {
    let best_len = 1;
    let best_count = 1;
    for piece_len in 3 {
      if i + piece_len > len(input) { continue; }
      let piece = slice(input, i, i + piece_len);
      let count = 0;
      let j = i;
      while j + piece_len <= len(input) && slice(input, j, j + piece_len) == piece {
        count = count + 1;
        j = j + piece_len;
      }
      let total_len = count * piece_len;
      if total_len >= 4 {
        if piece_len > best_len || piece_len == best_len && count * piece_len > best_count * best_len {
          best_len = piece_len;
          best_count = count;
        }
      }
    }
    if best_count >= 4 / best_len {
      let piece = slice(input, i, i + best_len);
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

fn slice(s, a, b) {
  let out = "";
  for k in b - a { out = out + s[a + k]; }
  return out;
}

fn str(v) {
  if v == 0 { return "0"; }
  let s = "";
  while v > 0 { s = ["0","1","2","3","4","5","6","7","8","9"][v % 10] + s; v = v / 10; }
  return s;
}
```

### recipe
```
// rules:
//   take from store first
//   run rule minimum times to cover need
//   get deps in alphabetical order, recursively
//   extras go to store
// state: store; runs = {}; missing = {}
// edges: no rule -> missing; no circles
fn main(input) {
  let store = {};
  for item in input["store"] { store[item] = input["store"][item]; }
  let runs = {};
  let missing = {};
  makeItem(input["want"][0], input["want"][1], input["store"], input["rules"], store, runs, missing);
  return {"runs": runs, "missing": missing};
}

fn makeItem(item, count, orig_store, rules, store, runs, missing) {
  if store[item] == null { store[item] = 0; }
  let have = store[item];
  if have >= count { store[item] = have - count; return; }
  let need = count - have;
  store[item] = 0;
  if rules[item] == null {
    if missing[item] == null { missing[item] = 0; }
    missing[item] = missing[item] + need;
    return;
  }
  let rule = rules[item];
  let makes = rule["makes"];
  let times = (need + makes - 1) / makes;
  if runs[item] == null { runs[item] = 0; }
  runs[item] = runs[item] + times;
  let deps = rule["from"];
  let dep_list = [];
  for d in deps { push(dep_list, d); }
  let sorted_deps = sort(dep_list);
  for dep in sorted_deps {
    makeItem(dep, deps[dep] * times, orig_store, rules, store, runs, missing);
  }
  let made = times * makes;
  store[item] = store[item] + made - need;
}

fn sort(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && out[i] < out[i - 1] {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}
```

### shifts
```
// rules:
//   shift: start to end (next day if end <= start)
//   22:00-06:00: night
//   >6 hours: first 30 min unpaid
//   pay: 1 per minute normal, 2 per minute night
//   >8 paid hours: +1 per minute after first 480
// state: shifts process each independently
// edges: pay is in minutes; output format: H:MM
fn main(input) {
  let pays = [];
  let total_min = 0;
  for shift in input {
    let start_h = int(slice(shift[0], 0, 2));
    let start_m = int(slice(shift[0], 3, 5));
    let end_h = int(slice(shift[1], 0, 2));
    let end_m = int(slice(shift[1], 3, 5));
    let start_min = start_h * 60 + start_m;
    let end_min = end_h * 60 + end_m;
    if end_min <= start_min { end_min = end_min + 24 * 60; }
    let total_shift_min = end_min - start_min;
    let unpaid = 0;
    if total_shift_min > 6 * 60 { unpaid = 30; }
    let paid_min = total_shift_min - unpaid;
    let pay = 0;
    let min = start_min;
    for _ in paid_min {
      let hour = (min / 60) % 24;
      if hour >= 22 || hour < 6 { pay = pay + 2; }
      else { pay = pay + 1; }
      min = min + 1;
    }
    if paid_min > 8 * 60 {
      pay = pay + (paid_min - 8 * 60);
    }
    push(pays, pay);
    total_min = total_min + paid_min;
  }
  let hours = total_min / 60;
  let mins = total_min % 60;
  let total_str = str(hours) + ":" + pad(mins, 2);
  return {"pay": pays, "total": total_str};
}

fn slice(s, a, b) {
  let out = "";
  for k in b - a { out = out + s[a + k]; }
  return out;
}

fn int(s) {
  let n = 0;
  for c in s {
    if c >= "0" && c <= "9" { n = n * 10 + (c - "0"); }
  }
  return n;
}

fn str(v) {
  if v == 0 { return "0"; }
  let s = "";
  while v > 0 { s = ["0","1","2","3","4","5","6","7","8","9"][v % 10] + s; v = v / 10; }
  return s;
}

fn pad(n, w) {
  let s = str(n);
  while len(s) < w { s = "0" + s; }
  return s;
}
```