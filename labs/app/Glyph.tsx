/**
 * The one icon set, the same as tickerz.com's (src/components/ui/Glyph.tsx there, Dec 2 2026): Phosphor, one glyph per
 * concept, the same names, sizes and weight, so an icon means the same thing on Labs as on Tickerz. Components draw an
 * icon only through <Glyph name>; no other file imports an icon package (tests/glyph.test.mjs), and text arrows are not
 * icons.
 *
 *   <Glyph name="out" />              16px beside 13 to 16px text: a link that leaves the site
 *   <Glyph name="search" size="md" /> 20px alone: an icon button
 *
 * Sizes and weight are tickerz tokens.json `icon` (sm 16px, md 20px, lg 24px, regular). Colour is currentColor; the
 * icon is hidden from a screen reader, so the control's words or aria-label carry the meaning.
 */
import { ArrowUpRightIcon as ArrowUpRight } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { CaretDownIcon as CaretDown } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { CaretLeftIcon as CaretLeft } from "@phosphor-icons/react/dist/ssr/CaretLeft";
import { CaretRightIcon as CaretRight } from "@phosphor-icons/react/dist/ssr/CaretRight";
import { DownloadSimpleIcon as DownloadSimple } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { LinkIcon as Link } from "@phosphor-icons/react/dist/ssr/Link";
import { MagnifyingGlassIcon as MagnifyingGlass } from "@phosphor-icons/react/dist/ssr/MagnifyingGlass";
import { MinusIcon as Minus } from "@phosphor-icons/react/dist/ssr/Minus";
import { PauseIcon as Pause } from "@phosphor-icons/react/dist/ssr/Pause";
import { PlayIcon as Play } from "@phosphor-icons/react/dist/ssr/Play";
import { PlusIcon as Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { XIcon as X } from "@phosphor-icons/react/dist/ssr/X";

const GLYPHS = {
  /** Search. */
  search: MagnifyingGlass,
  /** Close. */
  close: X,
  /** Back, the previous one. */
  back: CaretLeft,
  /** On, the next one, more. */
  next: CaretRight,
  /** Open a list. */
  expand: CaretDown,
  /** Download a file. */
  download: DownloadSimple,
  /** Out to another page or site. */
  out: ArrowUpRight,
  /** Copy the link. */
  link: Link,
  /** Play. */
  play: Play,
  /** Pause. */
  pause: Pause,
  /** More, restore. */
  more: Plus,
  /** Less, minimise. */
  less: Minus,
} as const;

export type GlyphName = keyof typeof GLYPHS;
const SIZE = { sm: 16, md: 20, lg: 24 } as const;

export default function Glyph({ name, size = "sm", fill = false, className }: { name: GlyphName; size?: keyof typeof SIZE; fill?: boolean; className?: string }) {
  const Icon = GLYPHS[name];
  return <Icon size={SIZE[size]} weight={fill ? "fill" : "regular"} aria-hidden="true" focusable="false" className={className ? `tk-glyph ${className}` : "tk-glyph"} style={{ flex: "none" }} />;
}
