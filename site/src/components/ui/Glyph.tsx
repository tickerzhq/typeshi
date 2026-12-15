import { PauseIcon } from "@phosphor-icons/react/dist/ssr/Pause";
// Import only the Phosphor glyphs used here. The SSR variants also work in server components.
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowCounterClockwise";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { BookOpenTextIcon } from "@phosphor-icons/react/dist/ssr/BookOpenText";
import { ArrowsLeftRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowsLeftRight";
import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/ssr/CaretLeft";
import { CaretRightIcon } from "@phosphor-icons/react/dist/ssr/CaretRight";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { ChartBarIcon } from "@phosphor-icons/react/dist/ssr/ChartBar";
import { CircleHalfIcon } from "@phosphor-icons/react/dist/ssr/CircleHalf";
import { CodeIcon } from "@phosphor-icons/react/dist/ssr/Code";
import { CompassIcon } from "@phosphor-icons/react/dist/ssr/Compass";
import { FileArrowUpIcon } from "@phosphor-icons/react/dist/ssr/FileArrowUp";
import { GithubLogoIcon } from "@phosphor-icons/react/dist/ssr/GithubLogo";
import { LinkIcon } from "@phosphor-icons/react/dist/ssr/Link";
import { ListIcon } from "@phosphor-icons/react/dist/ssr/List";
import { MinusCircleIcon } from "@phosphor-icons/react/dist/ssr/MinusCircle";
import { PlayIcon } from "@phosphor-icons/react/dist/ssr/Play";
import { SealCheckIcon } from "@phosphor-icons/react/dist/ssr/SealCheck";
import { ShuffleIcon } from "@phosphor-icons/react/dist/ssr/Shuffle";
import { TerminalWindowIcon } from "@phosphor-icons/react/dist/ssr/TerminalWindow";
import { WarningIcon } from "@phosphor-icons/react/dist/ssr/Warning";
import { XIcon } from "@phosphor-icons/react/dist/ssr/X";

// The same glyph as tickerz.com for every name both sites use (back, next, out, expand, link, done, play, pause, close,
// menu: tickerz src/components/ui/Glyph.tsx), so an icon means one thing across Tickerz, Labs and typeshi.
const glyphs = {
  menu: ListIcon,
  close: XIcon,
  github: GithubLogoIcon,
  link: LinkIcon,
  theme: CircleHalfIcon,
  vision: CompassIcon,
  chart: ChartBarIcon,
  tour: BookOpenTextIcon,
  terminal: TerminalWindowIcon,
  proof: SealCheckIcon,
  code: CodeIcon,
  back: CaretLeftIcon,
  next: CaretRightIcon,
  /** Becomes, is sent to: a flow from one value to another (a signal to its output, one rate to the next). */
  to: ArrowRightIcon,
  out: ArrowUpRightIcon,
  expand: CaretDownIcon,
  play: PlayIcon,
  pause: PauseIcon,
  upload: FileArrowUpIcon,
  reset: ArrowCounterClockwiseIcon,
  remove: MinusCircleIcon,
  shuffle: ShuffleIcon,
  done: CheckIcon,
  /** Swap the two sides. */
  swap: ArrowsLeftRightIcon,
  warning: WarningIcon,
};

export type GlyphName = keyof typeof glyphs;

// Tickerz sizes beside text, in standalone controls and at the start of phone menu rows.
const sizes = { sm: 16, md: 20, lg: 24 };

export default function Glyph({ name, size = "sm", fill = false, className = "" }: {
  name: GlyphName;
  size?: keyof typeof sizes;
  fill?: boolean;
  className?: string;
}) {
  const Icon = glyphs[name];
  return (
    <Icon size={sizes[size]} weight={fill ? "fill" : "regular"} aria-hidden="true" focusable="false"
      className={`inline-block shrink-0 align-middle ${className}`} />
  );
}
