import { Drawer, PageEnd, Plate } from "@/components/Plate";
import Reveal from "@/components/Reveal";
import Inline from "@/components/Inline";
import content from "@/generated/content.json";
import type { Example } from "@/lib/types";
import s from "./opinions.module.css";
import { wbr } from "@/lib/wbr";

const examples = content.examples as Example[];
const showcase = ["no_disclaimer", "edit_a_print", "warnings"].map((id) => examples.find((e) => e.id === id)!);

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Reveal />
      <Plate page="/opinions" title="It says no." action={{ href: "#banned-h", label: "What it won’t compile" }}>
        {content.banned.length} moves the compiler refuses, with a reason each time.
      </Plate>
      {children}
      <PageEnd from="/opinions" />
    </>
  );
}

export function Banned() {
  return (
    <section id="banned-h" aria-label="Banned moves" className="frame scroll-mt-16 pt-14 md:pt-28">
      <div className="border-t border-line-strong">
        {content.banned.map(([name, why]) => (
          <Drawer key={name} title={<span className="text-error">{wbr(name)}!</span>}>
            <p className="m-0 text-subhead">{why}</p>
            <a className="mt-3 inline-flex min-h-11 items-center" href={`/play#code=${content.bannedTry[name as keyof typeof content.bannedTry]}`}>Try it<span className="visually-hidden">: {name}!</span></a>
          </Drawer>
        ))}
      </div>
    </section>
  );
}

function Fold({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return <div className="frame"><Drawer id={id} title={title}>{children}</Drawer></div>;
}

export function Says() {
  return (
    <Fold id="says-h" title="What it prints">
      <p className={s.sub}>Three programs from the repo, and what the compiler prints for each.</p>
      <div className={`stack ${s.terms}`}>
        {showcase.map((ex) => (
          <figure key={ex.id} className={s.term}>
            <figcaption>
              <span>{ex.title}</span>
              <span className={s.muted}>{ex.path}</span>
            </figcaption>
            <pre>
              {ex.diags.map((d, i) => (
                <span key={i} className={d.severity === "error" ? s.err : s.warn}>
                  {d.rendered}
                </span>
              ))}
              <span className={ex.ok ? s.good : s.bad}>{ex.ok ? "wagmi" : "ngmi"}</span>
            </pre>
          </figure>
        ))}
      </div>
    </Fold>
  );
}

export function Escalation() {
  return (
    <Fold id="escalate-h" title="Fail again, it gets worse">
      <ol className={s.escalate}>
        {content.escalation.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
    </Fold>
  );
}

export function Codes() {
  return (
    <Fold id="codes-h" title="Six errors, forever">
      <p className={s.sub}>
        Every program gets <code>enum Cope</code>, and these six are the same in all of them.
      </p>
      <table className={s.codes}>
        <caption className="visually-hidden">the six fixed error codes in every tock program</caption>
        <tbody>
          {content.fixedErrors.map(([name, msg], i) => (
            <tr key={name}>
              <th scope="row" className="num">
                0x{i + 1}
              </th>
              <td>
                <code>{name}</code>
              </td>
              <td>{msg}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Fold>
  );
}

export function Diagnostics() {
  return (
    <>
      <Escalation />
      <Codes />
    </>
  );
}

export function Confessions() {
  return (
    <Fold id="confess-h" title="Confessions">
      <p className={s.prose}>
        <Inline text={content.confessions} />
      </p>
    </Fold>
  );
}
