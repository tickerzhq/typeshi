/** Every public link uses the same origin, including builds served on Vercel's deploy aliases. */
export const SITE = "https://typeshi.tickerz.com";
export const siteUrl = () => SITE;

export const TEXT_GUIDES = [
  { url: "/llms.txt", title: "Language reference" },
  { url: "/agents.txt", title: "Recount a Tickerz index" },
  { url: "/machines.txt", title: "Directory of public links (TSV)" },
];
