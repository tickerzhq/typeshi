// One carved object per page (brand/objects draws them). The order is the order a visitor walks them in.
export type Thing = { href: string; name: string; object: string; about: string };
export const THINGS: Thing[] = [
  { href: "/", name: "Tock", object: "bulla", about: "A bone ball covered in marks" },
  { href: "/origin", name: "Origin", object: "inlay", about: "One mark laid in copper on black stone" },
  { href: "/genesis", name: "Genesis", object: "seal", about: "A carved cylinder rolling its rule out in clay" },
  { href: "/world", name: "First contact", object: "contact", about: "Dark stones and pale stones meeting along a line" },
  { href: "/live", name: "Live", object: "tally", about: "One marked bone split in two" },
  { href: "/lab", name: "Signal lab", object: "tools", about: "Four pointed tools for pressing marks" },
  { href: "/scoreboard", name: "Scoreboard", object: "pillars", about: "Four stone pillars, one of them almost flat" },
  { href: "/roadmap", name: "Roadmap", object: "horizon", about: "Marked standing stones going back into the dark" },
  { href: "/play/lean", name: "Proof", object: "joint", about: "Two pieces of bone cut to fit each other" },
  { href: "/built", name: "How it’s built", object: "arch", about: "An arch that stands because of its middle stone" },
  { href: "/history", name: "History", object: "coin", about: "An old copper coin ringed with marks" },
  { href: "/tour", name: "Tour", object: "tiles", about: "Marked tablets" },
  { href: "/play", name: "Playground", object: "circle", about: "A ring of marked stones" },
  { href: "/exploits", name: "Exploits", object: "broken", about: "A clay tablet broken in two" },
  { href: "/opinions", name: "Opinions", object: "stamp_seal", about: "A heavy black stone stamp" },
  { href: "/keywords", name: "Keywords", object: "tray", about: "A tray of small marked tablets" },
];
export const thing = (href: string) => THINGS.find((t) => t.href === href)!;
export const after = (href: string) => THINGS[(THINGS.findIndex((t) => t.href === href) + 1) % THINGS.length];
