import Glyph from "../Glyph";
import {Fragment} from "react";
// A link that opens a paragraph is a call to action and gets the arrow, as before.
import {link, type Block} from "./blocks.ts";
import Command from "./Command";

function Text({s}: {s: string}) {
  const out: React.ReactNode[] = [];
  let at = 0;
  for (const m of s.matchAll(link)) {
    out.push(s.slice(at, m.index));
    out.push(<a key={m.index} href={m[2]}>{m[1]}{m.index === 0 ? <> <Glyph name="out"/></> : null}</a>);
    at = m.index! + m[0].length;
  }
  out.push(s.slice(at));
  return <>{out}</>;
}

export default function Blocks({blocks}: {blocks: Block[]}) {
  return blocks.map((b, i) => (
    <Fragment key={i}>
      {"h2" in b ? <h2 id={b.id}>{b.h2}</h2>
        : "h3" in b ? <h3 id={b.id}>{b.h3}</h3>
        : "p" in b ? <p><Text s={b.p}/></p>
        : "command" in b ? <Command text={b.command}/>
        : "links" in b ? b.links.map(([label, url]) => <a key={url} href={url}>{label} <Glyph name="out"/></a>)
        : <table aria-label={b.table.label}><thead><tr>{b.table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{b.table.rows.map(([first, ...rest]) => <tr key={first}><th>{first}</th>{rest.map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody></table>}
    </Fragment>
  ));
}
