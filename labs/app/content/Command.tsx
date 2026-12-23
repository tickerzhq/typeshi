"use client";
import {useState} from "react";

// A command to run, set as code, with a button that copies it.
export default function Command({text}: {text: string}) {
  const [said, setSaid] = useState("Copy");
  const copy = () => navigator.clipboard.writeText(text).then(() => setSaid("Copied"), () => setSaid("Select it to copy"));
  return <div className="command">
    <pre tabIndex={0} aria-label="Command"><code>{text}</code></pre>
    <button type="button" onClick={copy}><span aria-live="polite">{said}</span></button>
  </div>;
}
