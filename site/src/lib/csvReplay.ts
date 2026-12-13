import type { LeanReplayRequest } from "./types";

// Comma-separated UTF-8, one record per line. Reject malformed records instead of losing dates.
function fields(line: string, row: number) {
  const cells: string[] = [];
  const field = /(?:"((?:[^"]|"")*)"|([^",]*))(,|$)/y;
  while (true) {
    const match = field.exec(line);
    if (!match) throw new Error(`Check the quotes on row ${row}. Each record must fit on one line.`);
    cells.push((match[1]?.replaceAll('""', '"') ?? match[2]).trim());
    if (!match[3]) return cells;
  }
}

const stamp = /^\d{4}-\d\d-\d\d(?:[T ](?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)?)?$/;

function day(cell: string) {
  if (!stamp.test(cell)) return null;
  // Preserve the calendar date written in the file, even when a timestamp has a timezone.
  const date = cell.slice(0, 10);
  const ms = Date.parse(date);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date) return null;
  return date > "0000-12-31" && date < "9999-12-31" ? date : null;
}

export function csvColumns(text: string) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r\n?|\n/);
  if (lines.at(-1) === "") lines.pop();
  if (lines.length < 2) throw new Error("Include a header and at least one data row.");
  if (lines.length > 513) throw new Error("Choose up to 512 data rows plus the header.");
  const names = fields(lines[0], 1);
  if (names.some((name) => !name) || new Set(names).size !== names.length)
    throw new Error("Give each column a unique, nonempty header.");

  const columns = names.map((name) => ({ name, dates: [] as string[], error: "" }));
  for (let i = 1; i < lines.length; i++) {
    const row = fields(lines[i], i + 1);
    if (row.length !== names.length) throw new Error(`Row ${i + 1} has a different number of columns than the header.`);
    for (const [j, column] of columns.entries()) {
      if (column.error) continue;
      const date = day(row[j]);
      if (date) column.dates.push(date);
      else column.error = `Row ${i + 1} needs a valid YYYY-MM-DD date or ISO timestamp. Check the column and file.`;
    }
  }
  return columns;
}

export const LOCAL_TERMS = "Local replay only. No permission to publish or settle is granted.";

// Only validated dates enter the new input. No original filenames, column names or other cells.
export function localReplay(dates: string[]): LeanReplayRequest {
  const ordered = [...dates].sort();
  const since = ordered[0];
  const today = new Date(Date.parse(ordered.at(-1)!) + 86_400_000).toISOString().slice(0, 10);
  const csv = "day\n" + dates.join("\n") + "\n";
  const src = `no_cap LOCAL {
    version 1 from "${since}";
    rulebook "Local daily count, v1";
    counts "Count each row once on the calendar date in the day column.";
    unit "row" "rows";
    decimals 0;
    grade display;

    source "Local date extract" {
        page "local:dates.csv";
        terms "Source rights unknown.";
    }
    rights blocked {
        terms_page "https://typeshi.tickerz.com/play/lean#local-terms";
        clause "${LOCAL_TERMS}";
        read_on "${new Date().toISOString().slice(0, 10)}";
    }
    read csv "local:dates.csv" {
        period day = day;
    }
    count rows;
    not seasonally_adjusted;
    no rounding;
    still_filling 0;

    close {
        lands about 0 days after "the local extract";
        open until the day is over;
        never lands => void;
        corrections append;
    }
}
`;
  return { src, csv, since, today };
}
