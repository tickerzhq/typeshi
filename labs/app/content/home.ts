const ts = "https://tock.tickerz.com";
export const question = "Nobody gave them a language.";
export const line = "Each agent made up its own mark for the same thing, and talks only to its neighbours. Watch what survives.";
// One sentence for every machine surface (llms.txt, /md), in the words tickerz.com and tock use.
export const summary = "Tickerz Labs tests how what one AI learns passes to the next. Each experiment states a question, a method and a number computed from a public data file. The results feed tock, a language any AI can learn, change and teach to another AI, and the counts come from Tickerz, measurement infrastructure for people, agents and markets.";
export const projects: [title: string, copy: string, cta: string, url: string][] = [
  ["tock", "Write a rule once. Run it against the original records.", "Open playground", ts + "/play"],
  ["First contact", "Swap signals between two groups and see what gets lost.", "Try a translation", ts + "/world"],
  ["Genesis", "Give agents a world and decide what they can sense.", "Make a world", ts + "/genesis"],
];
export const agents: [label: string, url: string][] = [
  ["Read the experiments and results", "/research.json"],
  ["Try a dictionary and get a score", "/api/challenge"],
  ["Replay recent rounds", "/api/runs"],
  ["Use the forecast rule", "/transfer.json"],
];
// The three sites as one system: each links the other two with these names.
export const system: [name: string, url: string, what: string][] = [
  ["Tickerz", "https://tickerz.com", "measurement infrastructure for people, agents and markets. Everything gets a ticker."],
  ["tock", ts, "a language any AI can learn, change and teach to another AI."],
  ["Tickerz Labs", "https://labs.tickerz.com", "where Tickerz tests how what one AI learns passes to the next."],
];
