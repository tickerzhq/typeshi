// A page's words as data, so the HTML page and its Markdown twin read one source.
// Inline links are written [text](url). Relative urls stay relative on the page and
// become absolute in Markdown.
export type Block =
  | {h2: string; id?: string}
  | {h3: string; id?: string}
  | {p: string}
  | {command: string}
  | {links: [label: string, url: string][]}
  | {table: {label: string; head: string[]; rows: string[][]}};

export const lab = "https://labs.tickerz.com";
export const link = /\[([^\]]+)\]\(([^)]+)\)/g;
export const absolute = (url: string) => (url.startsWith("/") ? lab + url : url);

export function markdown(blocks: Block[]): string {
  const inline = (s: string) => s.replace(link, (_, text, url) => `[${text}](${absolute(url)})`);
  return blocks
    .map((b) => {
      if ("h2" in b) return "## " + b.h2;
      if ("h3" in b) return "### " + b.h3;
      if ("p" in b) return inline(b.p);
      if ("command" in b) return "```sh\n" + b.command + "\n```";
      if ("links" in b) return b.links.map(([label, url]) => `- [${label}](${absolute(url)})`).join("\n");
      const {head, rows} = b.table;
      return [head, head.map(() => "---"), ...rows].map((r) => "| " + r.join(" | ") + " |").join("\n");
    })
    .join("\n\n");
}
