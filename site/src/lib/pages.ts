import type { GlyphName } from "@/components/ui/Glyph";
import web from "@/generated/web.json";

// Shared by the desktop bar, phone menu, reading pages and footer. See web/navigation.shi.
const icons: Record<string, GlyphName> = {
  BookOpen: "tour", ChartColumn: "chart", Code: "code", FileCheck2: "proof", Route: "vision", SquareTerminal: "terminal",
};
export type Page = { href: string; label: string; line: string; icon: GlyphName };
export const PAGES: Page[] = web.nav.main.map(({ icon, ...page }) => ({ ...page, icon: icons[icon] }));
export const MORE: [string, string][] = web.nav.more.map(({ href, label }) => [href, label]);
export const GROUPS: { label: string; links: [string, string][] }[] = web.nav.groups.map(({ label, links }) => ({
  label, links: links.map(({ href, label }) => [href, label]),
}));
