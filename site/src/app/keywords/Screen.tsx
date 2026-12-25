import { Drawer, Drawers, PageEnd, Plate, Scene } from "@/components/Plate";
import Keywords from "@/components/Keywords";
import content from "@/generated/content.json";
import s from "./keywords.module.css";

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Plate page="/keywords" title="Every word it knows." field action={{ href: "#words", label: "Find one" }}>
        {content.keywords.length} words, and the Rust each one becomes.
      </Plate>
      {children}
      <PageEnd from="/keywords" />
    </>
  );
}

export function Words() {
  return <Scene id="words" label="Every keyword"><Keywords rows={content.keywords} /></Scene>;
}

export function How() {
  return (
    <Drawers><Drawer id="how-h" title="How it works">
      <ol className={s.steps}>
        <li>
          <b>tokens, not regex.</b>
          <span>
            tock reads <code>.shi</code> as Rust tokens with real line and column numbers, then rewrites the
            slang into plain Anchor.
          </span>
        </li>
        <li>
          <b>printed like a human wrote it.</b>
          <span>
            the result is parsed with <code>syn</code> and printed with <code>prettyplease</code>.{" "}
            <code>tock build</code> then runs <code>anchor build</code>.
          </span>
        </li>
        <li>
          <b>errors find their way home.</b>
          <span>
            every token remembers where it came from, so when rustc complains about the generated{" "}
            <code>.rs</code>, tock points at the line you wrote.
          </span>
        </li>
      </ol>
      <p className={s.prose}>
        For code that holds money on a public chain, that last part matters: the code that runs is the code you
        can see. Read the generated Rust before you deploy anything. The confession macros really do what they
        say.
      </p>
    </Drawer></Drawers>
  );
}
